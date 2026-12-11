import type { Timestamp } from 'firebase/firestore';

export type SyncStatus = 'idle' | 'ok' | 'error' | 'skipped';
export type PostSource = 'apify' | 'manual' | 'mock';
export type PostedLimitOption = '24h' | 'week' | 'month' | 'any';
export type SortModeOption = 'date' | 'relevance' | 'both';
export type RepostModeOption = 'attribute' | 'ignore';

export interface WallConfig {
  hashtag: string;
  searchHashtags: string[];
  postedLimit: PostedLimitOption;
  sortMode: SortModeOption;
  repostMode: RepostModeOption;
  autoSyncEnabled: boolean;
  autoStopAt: Timestamp | null;
  syncIntervalMin: number;
  maxPostsPerSync: number;
  apifyActorId: string;
  lastSyncAt: Timestamp | null;
  lastSyncStatus: SyncStatus;
  lastSyncMessage: string;
  lastSyncAddedCount: number;
  totalSyncedRuns: number;
}

export interface WallPost {
  id: string;
  source: PostSource;
  postUrl: string;
  authorName: string;
  authorHeadline: string;
  authorAvatarUrl: string | null;
  authorProfileUrl: string | null;
  text: string;
  imageUrl: string | null;
  images: string[];
  isRepost: boolean;
  repostedByName: string | null;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  publishedAt: Timestamp | null;
  visible: boolean;
  pinned: boolean;
}
