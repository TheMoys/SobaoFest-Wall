import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { WallConfig, WallPost } from '../types/wall';

const DEFAULT_CONFIG: WallConfig = {
  hashtag: '#SobaoFest2026',
  searchHashtags: ['#SobaoFest2026'],
  postedLimit: 'month',
  sortMode: 'date',
  repostMode: 'attribute',
  autoSyncEnabled: false,
  autoStopAt: null,
  syncIntervalMin: 5,
  maxPostsPerSync: 25,
  apifyActorId: 'harvestapi~linkedin-post-search',
  lastSyncAt: null,
  lastSyncStatus: 'idle',
  lastSyncMessage: 'Pausado por defecto',
  lastSyncAddedCount: 0,
  totalSyncedRuns: 0,
};

export function useWallData() {
  const [config, setConfig] = useState<WallConfig>(DEFAULT_CONFIG);
  const [posts, setPosts] = useState<WallPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubConfig = onSnapshot(
      doc(db, 'wall_config', 'current'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const primaryTag =
            typeof d.hashtag === 'string' && d.hashtag ? d.hashtag : '#SobaoFest2026';
          const searchHashtags = Array.isArray(d.searchHashtags)
            ? d.searchHashtags.filter(
                (t: unknown): t is string => typeof t === 'string' && t.trim().length > 0,
              )
            : [];
          const postedLimit =
            d.postedLimit === '24h' ||
            d.postedLimit === 'week' ||
            d.postedLimit === 'month' ||
            d.postedLimit === 'any'
              ? d.postedLimit
              : 'month';
          const sortMode =
            d.sortMode === 'date' ||
            d.sortMode === 'relevance' ||
            d.sortMode === 'both'
              ? d.sortMode
              : 'date';
          const repostMode = d.repostMode === 'ignore' ? 'ignore' : 'attribute';

          setConfig({
            hashtag: primaryTag,
            searchHashtags: searchHashtags.length > 0 ? searchHashtags : [primaryTag],
            postedLimit,
            sortMode,
            repostMode,
            autoSyncEnabled: Boolean(d.autoSyncEnabled),
            autoStopAt: d.autoStopAt ?? null,
            syncIntervalMin: typeof d.syncIntervalMin === 'number' ? d.syncIntervalMin : 5,
            maxPostsPerSync: typeof d.maxPostsPerSync === 'number' ? d.maxPostsPerSync : 25,
            apifyActorId:
              typeof d.apifyActorId === 'string' && d.apifyActorId
                ? d.apifyActorId
                : 'harvestapi~linkedin-post-search',
            lastSyncAt: d.lastSyncAt ?? null,
            lastSyncStatus: d.lastSyncStatus ?? 'idle',
            lastSyncMessage: typeof d.lastSyncMessage === 'string' ? d.lastSyncMessage : '',
            lastSyncAddedCount:
              typeof d.lastSyncAddedCount === 'number' ? d.lastSyncAddedCount : 0,
            totalSyncedRuns: typeof d.totalSyncedRuns === 'number' ? d.totalSyncedRuns : 0,
          });
        }
      },
      (err) => {
        setError(err.message);
      },
    );

    const unsubPosts = onSnapshot(
      collection(db, 'wall_posts'),
      (snap) => {
        const list: WallPost[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const legacyImageUrl = typeof d.imageUrl === 'string' && d.imageUrl.trim() ? d.imageUrl.trim() : null;
          const rawImages = Array.isArray(d.images)
            ? d.images.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
            : [];
          const images = rawImages.length > 0 ? rawImages : legacyImageUrl ? [legacyImageUrl] : [];

          return {
            id: docSnap.id,
            source: d.source ?? 'apify',
            postUrl: typeof d.postUrl === 'string' ? d.postUrl : '',
            authorName: typeof d.authorName === 'string' ? d.authorName : 'Asistente',
            authorHeadline: typeof d.authorHeadline === 'string' ? d.authorHeadline : '',
            authorAvatarUrl: typeof d.authorAvatarUrl === 'string' ? d.authorAvatarUrl : null,
            authorProfileUrl: typeof d.authorProfileUrl === 'string' ? d.authorProfileUrl : null,
            text: typeof d.text === 'string' ? d.text : '',
            imageUrl: images[0] ?? null,
            images,
            isRepost: d.isRepost === true,
            repostedByName:
              typeof d.repostedByName === 'string' && d.repostedByName.trim()
                ? d.repostedByName.trim()
                : null,
            likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
            commentsCount: typeof d.commentsCount === 'number' ? d.commentsCount : 0,
            repostsCount: typeof d.repostsCount === 'number' ? d.repostsCount : 0,
            publishedAt: d.publishedAt ?? null,
            visible: d.visible !== false,
            pinned: d.pinned === true,
          };
        });

        list.sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          const timeA = a.publishedAt?.toMillis() ?? 0;
          const timeB = b.publishedAt?.toMillis() ?? 0;
          return timeB - timeA;
        });

        setPosts(list);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => {
      unsubConfig();
      unsubPosts();
    };
  }, []);

  const visiblePosts = useMemo(() => posts.filter((p) => p.visible), [posts]);

  return { config, posts, visiblePosts, loading, error };
}
