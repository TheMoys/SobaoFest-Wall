import { createHash } from 'node:crypto';
import type {
  NormalizedPostInput,
  PostedLimitOption,
  RepostModeOption,
  SortModeOption,
} from './types.js';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value);
}

function pickString(...candidates: unknown[]): string {
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      return c.trim();
    }
  }
  return '';
}

function pickNumber(...candidates: unknown[]): number {
  for (const c of candidates) {
    if (typeof c === 'number' && Number.isFinite(c) && c >= 0) {
      return Math.round(c);
    }
    if (typeof c === 'string' && c.trim() !== '') {
      const parsed = Number(c);
      if (Number.isFinite(parsed) && parsed >= 0) {
        return Math.round(parsed);
      }
    }
  }
  return 0;
}

function extractUrlsFromEntry(entry: unknown): string[] {
  if (typeof entry === 'string') {
    const trimmed = entry.trim();
    return isHttpUrl(trimmed) ? [trimmed] : [];
  }
  const obj = asRecord(entry);
  if (!obj) return [];

  const found: string[] = [];
  for (const key of [
    'url',
    'imageUrl',
    'src',
    'thumbnail',
    'thumbnailUrl',
    'coverImage',
    'poster',
    'originalUrl',
    'highResUrl',
  ]) {
    const val = obj[key];
    if (typeof val === 'string' && isHttpUrl(val.trim())) {
      found.push(val.trim());
    }
  }
  return found;
}

export function pickImages(raw: UnknownRecord, depth = 0): string[] {
  const urls: string[] = [];
  const pushUrl = (candidate: unknown) => {
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (isHttpUrl(trimmed)) {
        urls.push(trimmed);
      }
    }
  };

  const mediaObj = asRecord(raw.media);
  const videoObj = asRecord(raw.video) ?? asRecord(raw.postVideo);
  const documentObj = asRecord(raw.document) ?? asRecord(raw.carousel);
  const contentObj = asRecord(raw.content);
  const articleObj = asRecord(raw.article);

  for (const direct of [
    raw.imageUrl,
    raw.image,
    raw.photoUrl,
    raw.thumbnail,
    raw.thumbnailUrl,
    raw.videoThumbnail,
    mediaObj?.url,
    mediaObj?.imageUrl,
    mediaObj?.thumbnail,
    mediaObj?.thumbnailUrl,
    videoObj?.thumbnail,
    videoObj?.thumbnailUrl,
    videoObj?.poster,
    videoObj?.coverImage,
    documentObj?.coverImage,
    documentObj?.thumbnail,
    documentObj?.thumbnailUrl,
    articleObj?.thumbnail,
    articleObj?.thumbnailUrl,
    articleObj?.image,
    articleObj?.imageUrl,
  ]) {
    pushUrl(direct);
  }

  const arrayContainers: unknown[] = [
    raw.postImages,
    raw.images,
    raw.media,
    raw.contentImages,
    raw.attachments,
    raw.mediaUrls,
    raw.photos,
    mediaObj?.images,
    contentObj?.images,
    documentObj?.images,
    documentObj?.slides,
    documentObj?.pages,
    articleObj?.images,
  ];

  for (const container of arrayContainers) {
    if (Array.isArray(container)) {
      for (const item of container) {
        for (const extracted of extractUrlsFromEntry(item)) {
          urls.push(extracted);
        }
      }
    }
  }

  if (depth === 0) {
    for (const nestedKey of ['repost', 'resharedPost', 'sharedPost', 'originalPost']) {
      const nestedPost = asRecord(raw[nestedKey]);
      if (nestedPost) {
        urls.push(...pickImages(nestedPost, 1));
      }
    }
  }

  return Array.from(new Set(urls));
}

function parseTimestampMs(raw: UnknownRecord): number {
  const postedAtObj = asRecord(raw.postedAt);
  const candidates = [
    raw.postedAtISO,
    raw.postedAtTimestamp,
    postedAtObj?.timestamp,
    postedAtObj?.date,
    raw.postedAt,
    raw.posted_at,
    raw.publishedAt,
    raw.createdAt,
  ];

  for (const c of candidates) {
    if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
      return c < 1e12 ? c * 1000 : c;
    }
    if (typeof c === 'string' && c.trim()) {
      const asNum = Number(c);
      if (Number.isFinite(asNum) && asNum > 0) {
        return asNum < 1e12 ? asNum * 1000 : asNum;
      }
      const parsed = Date.parse(c);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }

  return Date.now();
}

export function parseSearchQueries(primaryHashtag: string, extra?: unknown): string[] {
  const rawItems: string[] = [];

  if (Array.isArray(extra)) {
    for (const item of extra) {
      if (typeof item === 'string') {
        for (const part of item.split(/[\n,]+/)) {
          if (part.trim()) rawItems.push(part.trim());
        }
      }
    }
  } else if (typeof extra === 'string') {
    for (const part of extra.split(/[\n,]+/)) {
      if (part.trim()) rawItems.push(part.trim());
    }
  }

  if (rawItems.length === 0 && primaryHashtag.trim()) {
    for (const part of primaryHashtag.split(/[\n,]+/)) {
      if (part.trim()) rawItems.push(part.trim());
    }
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const term of rawItems) {
    const clean = term.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }

  return result.length > 0 ? result : ['#SobaoFest2026'];
}

export function makeDeterministicPostId(seed: string, prefix: 'li' | 'man' | 'mock' = 'li'): string {
  const normalized = seed.trim().toLowerCase();
  const digest = createHash('sha256').update(normalized).digest('hex').slice(0, 24);
  return `${prefix}_${digest}`;
}

export function buildActorInput(
  actorId: string,
  searchQueries: string[],
  maxPosts: number,
  postedLimit: PostedLimitOption = 'month',
  sortBy: 'date' | 'relevance' = 'date',
): UnknownRecord {
  const cleanQueries = searchQueries.length > 0 ? searchQueries : ['#SobaoFest2026'];
  const normalizedActor = actorId.trim().toLowerCase();

  if (normalizedActor.startsWith('apimaestro~')) {
    return {
      keyword: cleanQueries[0],
      sort_type: sortBy === 'relevance' ? 'relevance' : 'date_posted',
      page_number: 1,
      limit: maxPosts,
    };
  }

  const payload: UnknownRecord = {
    searchQueries: cleanQueries,
    maxPosts,
    sortBy,
    scrapeReactions: false,
    scrapeComments: false,
  };

  if (postedLimit !== 'any') {
    payload.postedLimit = postedLimit;
  }

  return payload;
}

function extractAuthorInfo(record: UnknownRecord) {
  const authorObj = asRecord(record.author);
  const avatarObj = asRecord(authorObj?.avatar);

  const name = pickString(
    authorObj?.name,
    [authorObj?.firstName, authorObj?.lastName].filter(Boolean).join(' '),
    record.authorName,
    record.authorFullName,
  );

  const headline = pickString(
    authorObj?.headline,
    authorObj?.info,
    authorObj?.occupation,
    record.authorHeadline,
    record.authorTitle,
  );

  const avatarUrl =
    pickString(
      avatarObj?.url,
      authorObj?.avatarUrl,
      authorObj?.picture,
      authorObj?.avatar,
      authorObj?.profilePicture,
      record.authorAvatar,
      record.authorAvatarUrl,
    ) || null;

  const profileUrl =
    pickString(
      authorObj?.profileUrl,
      authorObj?.linkedinUrl,
      authorObj?.url,
      record.authorProfileUrl,
    ) || null;

  return { name, headline, avatarUrl, profileUrl };
}

export function normalizeApifyItem(
  rawValue: unknown,
  repostMode: RepostModeOption = 'attribute',
): NormalizedPostInput | null {
  const raw = asRecord(rawValue);
  if (!raw) return null;

  const nestedOriginal =
    asRecord(raw.originalPost) ??
    asRecord(raw.repost) ??
    asRecord(raw.resharedPost) ??
    asRecord(raw.sharedPost);

  const repostedByObj = asRecord(raw.repostedBy);
  const rawType = typeof raw.type === 'string' ? raw.type : '';
  const isRepost =
    raw.isRepost === true ||
    raw.isReshare === true ||
    raw.reshared === true ||
    Boolean(repostedByObj) ||
    Boolean(nestedOriginal) ||
    /repost|reshare/i.test(rawType);

  if (isRepost && repostMode === 'ignore') {
    return null;
  }

  const outerAuthor = extractAuthorInfo(raw);
  const originalAuthor = nestedOriginal ? extractAuthorInfo(nestedOriginal) : null;

  let authorName = outerAuthor.name || 'Asistente SobaoFest';
  let authorHeadline = outerAuthor.headline;
  let authorAvatarUrl = outerAuthor.avatarUrl;
  let authorProfileUrl = outerAuthor.profileUrl;
  let repostedByName: string | null = null;

  if (isRepost) {
    const sharerName = pickString(repostedByObj?.name, outerAuthor.name);
    if (originalAuthor?.name) {
      authorName = originalAuthor.name;
      authorHeadline = originalAuthor.headline || authorHeadline;
      authorAvatarUrl = originalAuthor.avatarUrl || authorAvatarUrl;
      authorProfileUrl = originalAuthor.profileUrl || authorProfileUrl;
      if (sharerName && sharerName.toLowerCase() !== originalAuthor.name.toLowerCase()) {
        repostedByName = sharerName;
      }
    } else if (sharerName) {
      repostedByName = sharerName;
    }
  }

  const outerUrl = pickString(raw.postUrl, raw.linkedinUrl, raw.url, raw.shareUrl);
  const originalUrl = nestedOriginal
    ? pickString(
        nestedOriginal.postUrl,
        nestedOriginal.linkedinUrl,
        nestedOriginal.url,
        nestedOriginal.shareUrl,
      )
    : '';
  const postUrl = originalUrl || outerUrl;

  const rawId = pickString(
    nestedOriginal?.postId,
    nestedOriginal?.urn,
    nestedOriginal?.id,
    raw.postId,
    raw.urn,
    raw.entityId,
    raw.id,
  );

  const outerText = pickString(raw.text, raw.commentary, raw.content, raw.caption, raw.title);
  const originalText = nestedOriginal
    ? pickString(
        nestedOriginal.text,
        nestedOriginal.commentary,
        nestedOriginal.content,
        nestedOriginal.caption,
        nestedOriginal.title,
      )
    : '';
  const text = originalText.length >= outerText.length ? originalText : outerText;

  const images = pickImages(raw);

  if (!text && !postUrl && images.length === 0) {
    return null;
  }

  const engagementObj =
    asRecord(nestedOriginal?.engagement) ??
    asRecord(nestedOriginal?.stats) ??
    asRecord(raw.engagement) ??
    asRecord(raw.stats);

  const seed = postUrl || rawId || `${authorName}|${text.slice(0, 120)}`;
  const id = makeDeterministicPostId(seed, 'li');

  return {
    id,
    source: 'apify',
    postUrl,
    authorName,
    authorHeadline,
    authorAvatarUrl,
    authorProfileUrl,
    text,
    imageUrl: images[0] ?? null,
    images,
    isRepost,
    repostedByName,
    likesCount: pickNumber(
      engagementObj?.reactionsCount,
      engagementObj?.likes,
      engagementObj?.numLikes,
      raw.likesCount,
      raw.numLikes,
    ),
    commentsCount: pickNumber(
      engagementObj?.commentsCount,
      engagementObj?.comments,
      engagementObj?.numComments,
      raw.commentsCount,
      raw.numComments,
    ),
    repostsCount: pickNumber(
      engagementObj?.repostsCount,
      engagementObj?.shares,
      engagementObj?.numShares,
      raw.repostsCount,
      raw.numShares,
    ),
    publishedAtMs: parseTimestampMs(nestedOriginal ?? raw),
  };
}

function buildContentFingerprint(post: NormalizedPostInput): string | null {
  const cleanText = post.text.replace(/\s+/g, ' ').trim().toLowerCase();
  if (post.images.length > 0 && cleanText.length >= 20) {
    return `img:${post.images[0]}|txt:${cleanText.slice(0, 90)}`;
  }
  if (cleanText.length >= 45) {
    return `txt:${cleanText.slice(0, 140)}`;
  }
  return null;
}

async function runSingleApifyCall(params: {
  token: string;
  actorId: string;
  input: UnknownRecord;
}): Promise<unknown[]> {
  const { token, actorId, input } = params;
  const endpoint = `https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(90_000),
  });

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    throw new Error(`Apify HTTP ${response.status}: ${bodyText.slice(0, 220)}`);
  }

  const payload = (await response.json()) as unknown;
  if (!Array.isArray(payload)) {
    throw new Error('Respuesta inesperada de Apify (se esperaba un array JSON).');
  }

  return payload;
}

export async function fetchLinkedInPostsViaApify(params: {
  token: string;
  actorId: string;
  searchQueries: string[];
  maxPosts: number;
  postedLimit: PostedLimitOption;
  sortMode: SortModeOption;
  repostMode: RepostModeOption;
}): Promise<NormalizedPostInput[]> {
  const { token, actorId, searchQueries, maxPosts, postedLimit, sortMode, repostMode } = params;
  const normalizedActor = actorId.trim().toLowerCase();

  const sortOrders: Array<'date' | 'relevance'> =
    sortMode === 'both' ? ['date', 'relevance'] : [sortMode];

  const jobs: Array<Promise<unknown[]>> = [];

  if (normalizedActor.startsWith('apimaestro~')) {
    for (const q of searchQueries) {
      for (const order of sortOrders) {
        jobs.push(
          runSingleApifyCall({
            token,
            actorId,
            input: buildActorInput(actorId, [q], maxPosts, postedLimit, order),
          }),
        );
      }
    }
  } else {
    for (const order of sortOrders) {
      jobs.push(
        runSingleApifyCall({
          token,
          actorId,
          input: buildActorInput(actorId, searchQueries, maxPosts, postedLimit, order),
        }),
      );
    }
  }

  const batches = await Promise.all(jobs);
  const rawItems = batches.flat();

  const normalized: NormalizedPostInput[] = [];
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();

  for (const item of rawItems) {
    const post = normalizeApifyItem(item, repostMode);
    if (!post) continue;
    if (seenIds.has(post.id)) continue;

    const fp = buildContentFingerprint(post);
    if (fp && seenFingerprints.has(fp)) {
      continue;
    }

    seenIds.add(post.id);
    if (fp) seenFingerprints.add(fp);
    normalized.push(post);
  }

  return normalized;
}

export function generateMockPosts(hashtag: string): NormalizedPostInput[] {
  const now = Date.now();
  const tag = hashtag.trim() || '#SobaoFest2026';

  const img1 = 'https://picsum.photos/seed/sobaofest-1/960/720';
  const img2a = 'https://picsum.photos/seed/sobaofest-2a/960/720';
  const img2b = 'https://picsum.photos/seed/sobaofest-2b/960/720';
  const img2c = 'https://picsum.photos/seed/sobaofest-2c/960/720';
  const img3a = 'https://picsum.photos/seed/sobaofest-3a/960/720';
  const img3b = 'https://picsum.photos/seed/sobaofest-3b/960/720';

  return [
    {
      id: makeDeterministicPostId('mock-post-1', 'mock'),
      source: 'mock',
      postUrl: 'https://www.linkedin.com',
      authorName: 'Lucía Fernández',
      authorHeadline: 'Product Designer · Santander',
      authorAvatarUrl: null,
      authorProfileUrl: null,
      text: `Arrancando el día en ${tag} rodeada de talento cántabro, charlas directas y sobaos recién hechos. ¡Qué energía hay hoy en la sala!`,
      imageUrl: img1,
      images: [img1],
      isRepost: false,
      repostedByName: null,
      likesCount: 24,
      commentsCount: 5,
      repostsCount: 3,
      publishedAtMs: now - 4 * 60_000,
    },
    {
      id: makeDeterministicPostId('mock-post-2', 'mock'),
      source: 'mock',
      postUrl: 'https://www.linkedin.com',
      authorName: 'Carlos Martínez',
      authorHeadline: 'Cloud & DevOps Engineer',
      authorAvatarUrl: null,
      authorProfileUrl: null,
      text: `Brutal el ambiente de ${tag}. Os dejo tres momentos del escenario, las demos en vivo y el networking del descanso.`,
      imageUrl: img2a,
      images: [img2a, img2b, img2c],
      isRepost: false,
      repostedByName: null,
      likesCount: 18,
      commentsCount: 2,
      repostsCount: 1,
      publishedAtMs: now - 11 * 60_000,
    },
    {
      id: makeDeterministicPostId('mock-post-3', 'mock'),
      source: 'mock',
      postUrl: 'https://www.linkedin.com',
      authorName: 'Marina Gómez',
      authorHeadline: 'Tech Recruiter & Community Builder',
      authorAvatarUrl: null,
      authorProfileUrl: null,
      text: `Primera vez en ${tag} y ya es cita obligatoria en el calendario. Si andas por aquí, acércate al café del descanso y charlamos.`,
      imageUrl: img3a,
      images: [img3a, img3b],
      isRepost: false,
      repostedByName: null,
      likesCount: 31,
      commentsCount: 7,
      repostsCount: 4,
      publishedAtMs: now - 19 * 60_000,
    },
  ];
}
