import { createHash, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import {
  FieldValue,
  Timestamp,
  getFirestore,
  type CollectionReference,
  type DocumentReference,
} from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  fetchLinkedInPostsViaApify,
  generateMockPosts,
  makeDeterministicPostId,
  parseSearchQueries,
} from './apify.js';
import type {
  NormalizedPostInput,
  PostedLimitOption,
  RepostModeOption,
  SortModeOption,
  WallAdminActionRequest,
  WallAdminActionType,
  WallConfigDoc,
} from './types.js';

initializeApp();

const db = getFirestore();
const WALL_CONFIG_REF: DocumentReference = db.collection('wall_config').doc('current');
const WALL_POSTS_REF: CollectionReference = db.collection('wall_posts');

function verifyPinConstantTime(providedPin: string, expectedPin: string): boolean {
  const hashA = createHash('sha256').update(providedPin).digest();
  const hashB = createHash('sha256').update(expectedPin).digest();
  return timingSafeEqual(hashA, hashB);
}

function defaultConfigPayload(): Omit<WallConfigDoc, 'updatedAt'> {
  const defaultTag = (process.env.DEFAULT_HASHTAG || '#SobaoFest2026').trim();
  return {
    hashtag: defaultTag,
    searchHashtags: [defaultTag],
    postedLimit: 'month',
    sortMode: 'date',
    repostMode: 'attribute',
    autoSyncEnabled: false,
    autoStopAt: null,
    syncIntervalMin: 5,
    maxPostsPerSync: 25,
    apifyActorId: (process.env.APIFY_ACTOR_ID || 'harvestapi~linkedin-post-search').trim(),
    lastSyncAt: null,
    lastSyncStatus: 'idle',
    lastSyncMessage: 'Pausado por defecto (listo para activar durante el evento)',
    lastSyncAddedCount: 0,
    totalSyncedRuns: 0,
  };
}

async function getOrInitConfig(): Promise<WallConfigDoc> {
  const snap = await WALL_CONFIG_REF.get();
  if (snap.exists) {
    return snap.data() as WallConfigDoc;
  }

  const initial = defaultConfigPayload();
  await WALL_CONFIG_REF.set({
    ...initial,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return initial;
}

async function upsertPosts(posts: NormalizedPostInput[]): Promise<{ added: number; updated: number }> {
  if (posts.length === 0) {
    return { added: 0, updated: 0 };
  }

  let added = 0;
  let updated = 0;

  for (let i = 0; i < posts.length; i += 200) {
    const chunk = posts.slice(i, i + 200);
    const refs = chunk.map((p) => WALL_POSTS_REF.doc(p.id));
    const snaps = await db.getAll(...refs);
    const batch = db.batch();

    chunk.forEach((post, idx) => {
      const existingSnap = snaps[idx];
      const existingData = existingSnap.exists ? existingSnap.data() : undefined;
      const publishedTs = Timestamp.fromMillis(post.publishedAtMs);

      if (existingSnap.exists) {
        updated += 1;
        batch.set(
          refs[idx],
          {
            id: post.id,
            source: post.source,
            postUrl: post.postUrl,
            authorName: post.authorName,
            authorHeadline: post.authorHeadline,
            authorAvatarUrl: post.authorAvatarUrl,
            authorProfileUrl: post.authorProfileUrl,
            text: post.text,
            imageUrl: post.imageUrl,
            images: post.images,
            isRepost: post.isRepost,
            repostedByName: post.repostedByName,
            likesCount: post.likesCount,
            commentsCount: post.commentsCount,
            repostsCount: post.repostsCount,
            publishedAt: publishedTs,
            visible: typeof existingData?.visible === 'boolean' ? existingData.visible : true,
            pinned: typeof existingData?.pinned === 'boolean' ? existingData.pinned : false,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      } else {
        added += 1;
        batch.set(refs[idx], {
          id: post.id,
          source: post.source,
          postUrl: post.postUrl,
          authorName: post.authorName,
          authorHeadline: post.authorHeadline,
          authorAvatarUrl: post.authorAvatarUrl,
          authorProfileUrl: post.authorProfileUrl,
          text: post.text,
          imageUrl: post.imageUrl,
          images: post.images,
          isRepost: post.isRepost,
          repostedByName: post.repostedByName,
          likesCount: post.likesCount,
          commentsCount: post.commentsCount,
          repostsCount: post.repostsCount,
          publishedAt: publishedTs,
          visible: true,
          pinned: false,
          fetchedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });

    await batch.commit();
  }

  return { added, updated };
}

async function deleteCollectionInBatches(colRef: CollectionReference): Promise<number> {
  const snapshot = await colRef.get();
  if (snapshot.empty) return 0;

  const docs = snapshot.docs;
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch();
    for (const doc of docs.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
  return docs.length;
}

async function executeSync(triggerSource: 'manual' | 'scheduled'): Promise<{
  fetched: number;
  added: number;
  updated: number;
  mode: 'mock' | 'apify';
}> {
  const config = await getOrInitConfig();
  const mockMode = process.env.MOCK_APIFY === 'true';
  const token = (process.env.APIFY_TOKEN || '').trim();
  const actorId = (config.apifyActorId || process.env.APIFY_ACTOR_ID || 'harvestapi~linkedin-post-search').trim();
  const hashtag = (config.hashtag || '#SobaoFest2026').trim();
  const searchQueries = parseSearchQueries(hashtag, config.searchHashtags);
  const postedLimit: PostedLimitOption =
    config.postedLimit === '24h' ||
    config.postedLimit === 'week' ||
    config.postedLimit === 'month' ||
    config.postedLimit === 'any'
      ? config.postedLimit
      : 'month';
  const sortMode: SortModeOption =
    config.sortMode === 'date' ||
    config.sortMode === 'relevance' ||
    config.sortMode === 'both'
      ? config.sortMode
      : 'date';
  const repostMode: RepostModeOption =
    config.repostMode === 'ignore' ? 'ignore' : 'attribute';
  const maxPosts = Math.min(Math.max(Number(config.maxPostsPerSync) || 25, 1), 100);

  if (!mockMode && !token) {
    await WALL_CONFIG_REF.set(
      {
        lastSyncAt: FieldValue.serverTimestamp(),
        lastSyncStatus: 'error',
        lastSyncMessage: 'Falta APIFY_TOKEN en functions/.env (o activa MOCK_APIFY=true para probar).',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    throw new HttpsError(
      'failed-precondition',
      'APIFY_TOKEN no está configurado en el servidor.',
    );
  }

  try {
    const fetchedPosts = mockMode
      ? generateMockPosts(hashtag)
      : await fetchLinkedInPostsViaApify({
          token,
          actorId,
          searchQueries,
          maxPosts,
          postedLimit,
          sortMode,
          repostMode,
        });

    const { added, updated } = await upsertPosts(fetchedPosts);
    const modeLabel = mockMode ? 'MOCK' : sortMode === 'both' ? 'Apify Deep' : 'Apify';
    const triggerLabel = triggerSource === 'manual' ? 'Manual' : 'Automático';

    await WALL_CONFIG_REF.set(
      {
        lastSyncAt: FieldValue.serverTimestamp(),
        lastSyncStatus: 'ok',
        lastSyncMessage: `${triggerLabel} (${modeLabel} · ${searchQueries.length} ${searchQueries.length === 1 ? 'término' : 'términos'}): ${fetchedPosts.length} leídos · ${added} nuevos · ${updated} actualizados.`,
        lastSyncAddedCount: added,
        totalSyncedRuns: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    return {
      fetched: fetchedPosts.length,
      added,
      updated,
      mode: mockMode ? 'mock' : 'apify',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido al sincronizar con Apify';
    logger.error('executeSync failed', { triggerSource, message });

    await WALL_CONFIG_REF.set(
      {
        lastSyncAt: FieldValue.serverTimestamp(),
        lastSyncStatus: 'error',
        lastSyncMessage: message.slice(0, 280),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    throw new HttpsError('internal', message);
  }
}

export const wallHealth = onRequest({ region: 'europe-west1' }, (_req, res) => {
  res.json({
    ok: true,
    service: 'sobaofest-wall',
    mockApify: process.env.MOCK_APIFY === 'true',
    hasApifyToken: Boolean((process.env.APIFY_TOKEN || '').trim()),
    defaultActorId: (process.env.APIFY_ACTOR_ID || 'harvestapi~linkedin-post-search').trim(),
  });
});

export const wallAdminAction = onCall(
  {
    region: 'europe-west1',
    timeoutSeconds: 120,
    memory: '256MiB',
  },
  async (request) => {
    const data = (request.data ?? {}) as WallAdminActionRequest;
    const providedPin = typeof data.pin === 'string' ? data.pin.trim() : '';
    const expectedPin = (process.env.WALL_ADMIN_PIN || 'sobao2026').trim();

    if (!providedPin || !verifyPinConstantTime(providedPin, expectedPin)) {
      throw new HttpsError('permission-denied', 'PIN incorrecto.');
    }

    const action = data.action as WallAdminActionType;
    await getOrInitConfig();

    switch (action) {
      case 'verifyPin': {
        return { ok: true };
      }

      case 'updateSettings': {
        const updates: Record<string, unknown> = {
          updatedAt: FieldValue.serverTimestamp(),
        };

        if (data.searchHashtags !== undefined) {
          const parsedTags = parseSearchQueries(
            typeof data.hashtag === 'string' ? data.hashtag : '#SobaoFest2026',
            data.searchHashtags,
          );
          updates.searchHashtags = parsedTags;
          updates.hashtag = parsedTags[0];
        } else if (typeof data.hashtag === 'string' && data.hashtag.trim()) {
          const rawTag = data.hashtag.trim();
          const normalized = rawTag.startsWith('#') ? rawTag : `#${rawTag}`;
          updates.hashtag = normalized;
          updates.searchHashtags = [normalized];
        }

        if (
          data.postedLimit === '24h' ||
          data.postedLimit === 'week' ||
          data.postedLimit === 'month' ||
          data.postedLimit === 'any'
        ) {
          updates.postedLimit = data.postedLimit;
        }

        if (
          data.sortMode === 'date' ||
          data.sortMode === 'relevance' ||
          data.sortMode === 'both'
        ) {
          updates.sortMode = data.sortMode;
        }

        if (data.repostMode === 'attribute' || data.repostMode === 'ignore') {
          updates.repostMode = data.repostMode;
        }

        if (typeof data.autoSyncEnabled === 'boolean') {
          updates.autoSyncEnabled = data.autoSyncEnabled;
          if (!data.autoSyncEnabled) {
            updates.lastSyncStatus = 'skipped';
            updates.lastSyncMessage = 'Auto-sync pausado manualmente desde /admin.';
          }
        }

        if (data.autoStopAtIso === null || data.autoStopAtIso === '') {
          updates.autoStopAt = null;
        } else if (typeof data.autoStopAtIso === 'string') {
          const parsedMs = Date.parse(data.autoStopAtIso);
          if (Number.isNaN(parsedMs)) {
            throw new HttpsError('invalid-argument', 'Fecha límite de auto-apagado no válida.');
          }
          updates.autoStopAt = Timestamp.fromMillis(parsedMs);
        }

        if (typeof data.syncIntervalMin === 'number' && Number.isFinite(data.syncIntervalMin)) {
          updates.syncIntervalMin = Math.min(Math.max(Math.round(data.syncIntervalMin), 3), 60);
        }

        if (typeof data.maxPostsPerSync === 'number' && Number.isFinite(data.maxPostsPerSync)) {
          updates.maxPostsPerSync = Math.min(Math.max(Math.round(data.maxPostsPerSync), 5), 100);
        }

        if (typeof data.apifyActorId === 'string' && data.apifyActorId.trim()) {
          updates.apifyActorId = data.apifyActorId.trim();
        }

        await WALL_CONFIG_REF.set(updates, { merge: true });
        return { ok: true };
      }

      case 'syncNow': {
        const summary = await executeSync('manual');
        return { ok: true, ...summary };
      }

      case 'addManualPost': {
        const authorName = typeof data.authorName === 'string' ? data.authorName.trim() : '';
        const text = typeof data.text === 'string' ? data.text.trim() : '';
        const authorHeadline = typeof data.authorHeadline === 'string' ? data.authorHeadline.trim() : '';
        const postUrl = typeof data.postUrl === 'string' ? data.postUrl.trim() : '';
        const authorAvatarUrl = typeof data.authorAvatarUrl === 'string' && data.authorAvatarUrl.trim()
          ? data.authorAvatarUrl.trim()
          : null;

        const rawImagesList: string[] = [];
        if (Array.isArray(data.images)) {
          for (const item of data.images) {
            if (typeof item === 'string' && item.trim()) {
              rawImagesList.push(item.trim());
            }
          }
        } else if (typeof data.images === 'string' && data.images.trim()) {
          for (const part of data.images.split(/[\n,]+/)) {
            if (part.trim()) rawImagesList.push(part.trim());
          }
        }

        if (typeof data.imageUrl === 'string' && data.imageUrl.trim()) {
          for (const part of data.imageUrl.split(/[\n,]+/)) {
            if (part.trim()) rawImagesList.push(part.trim());
          }
        }

        const images = Array.from(
          new Set(rawImagesList.filter((u) => /^https?:\/\/\S+$/i.test(u))),
        );

        if (!authorName || !text) {
          throw new HttpsError('invalid-argument', 'Nombre del autor y texto del post son obligatorios.');
        }

        const id = makeDeterministicPostId(`${postUrl}|${authorName}|${Date.now()}`, 'man');
        await upsertPosts([
          {
            id,
            source: 'manual',
            postUrl,
            authorName: authorName.slice(0, 80),
            authorHeadline: authorHeadline.slice(0, 120),
            authorAvatarUrl,
            authorProfileUrl: null,
            text: text.slice(0, 2000),
            imageUrl: images[0] ?? null,
            images,
            isRepost: false,
            repostedByName: null,
            likesCount: 0,
            commentsCount: 0,
            repostsCount: 0,
            publishedAtMs: Date.now(),
          },
        ]);

        return { ok: true, postId: id };
      }

      case 'togglePostVisibility': {
        const postId = typeof data.postId === 'string' ? data.postId.trim() : '';
        if (!postId) throw new HttpsError('invalid-argument', 'Falta postId.');
        const docRef = WALL_POSTS_REF.doc(postId);
        const snap = await docRef.get();
        if (!snap.exists) throw new HttpsError('not-found', 'Post no encontrado.');
        const current = snap.data()?.visible !== false;
        await docRef.update({ visible: !current, updatedAt: FieldValue.serverTimestamp() });
        return { ok: true, visible: !current };
      }

      case 'togglePostPin': {
        const postId = typeof data.postId === 'string' ? data.postId.trim() : '';
        if (!postId) throw new HttpsError('invalid-argument', 'Falta postId.');
        const docRef = WALL_POSTS_REF.doc(postId);
        const snap = await docRef.get();
        if (!snap.exists) throw new HttpsError('not-found', 'Post no encontrado.');
        const current = snap.data()?.pinned === true;
        await docRef.update({ pinned: !current, updatedAt: FieldValue.serverTimestamp() });
        return { ok: true, pinned: !current };
      }

      case 'deletePost': {
        const postId = typeof data.postId === 'string' ? data.postId.trim() : '';
        if (!postId) throw new HttpsError('invalid-argument', 'Falta postId.');
        await WALL_POSTS_REF.doc(postId).delete();
        return { ok: true };
      }

      case 'clearAllPosts': {
        const deleted = await deleteCollectionInBatches(WALL_POSTS_REF);
        return { ok: true, deleted };
      }

      default:
        throw new HttpsError('invalid-argument', 'Acción no reconocida.');
    }
  },
);

export const wallScheduledSync = onSchedule(
  {
    schedule: 'every 3 minutes',
    region: 'europe-west1',
    timeZone: 'Europe/Madrid',
    timeoutSeconds: 120,
    memory: '256MiB',
  },
  async () => {
    const config = await getOrInitConfig();

    if (!config.autoSyncEnabled) {
      logger.info('wallScheduledSync skipped: autoSyncEnabled=false');
      return;
    }

    if (config.autoStopAt && Date.now() >= config.autoStopAt.toMillis()) {
      logger.info('wallScheduledSync auto-paused: reached autoStopAt');
      await WALL_CONFIG_REF.set(
        {
          autoSyncEnabled: false,
          lastSyncStatus: 'skipped',
          lastSyncMessage: 'Auto-pausado automáticamente al alcanzar la hora límite configurada.',
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      return;
    }

    const intervalMin = Math.max(Number(config.syncIntervalMin) || 5, 3);
    if (config.lastSyncAt) {
      const elapsedMs = Date.now() - config.lastSyncAt.toMillis();
      const minGapMs = (intervalMin - 0.5) * 60_000;
      if (elapsedMs < minGapMs) {
        logger.info('wallScheduledSync skipped: interval not elapsed yet', {
          elapsedSec: Math.round(elapsedMs / 1000),
          intervalMin,
        });
        return;
      }
    }

    try {
      await executeSync('scheduled');
    } catch (err) {
      logger.error('wallScheduledSync execution error', err);
    }
  },
);
