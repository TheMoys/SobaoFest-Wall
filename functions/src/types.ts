import type { Timestamp } from 'firebase-admin/firestore';

export type SyncStatus = 'idle' | 'ok' | 'error' | 'skipped';
export type PostSource = 'apify' | 'manual' | 'mock';
export type PostedLimitOption = '24h' | 'week' | 'month' | 'any';
export type SortModeOption = 'date' | 'relevance' | 'both';
export type RepostModeOption = 'attribute' | 'ignore';

export type WallAdminActionType =
  | 'verifyPin'
  | 'updateSettings'
  | 'syncNow'
  | 'addManualPost'
  | 'togglePostVisibility'
  | 'togglePostPin'
  | 'deletePost'
  | 'clearAllPosts';

export interface WallConfigDoc {
  hashtag: string;
  searchHashtags?: string[];
  postedLimit?: PostedLimitOption;
  sortMode?: SortModeOption;
  repostMode?: RepostModeOption;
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
  updatedAt?: Timestamp;
}

export interface NormalizedPostInput {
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
  publishedAtMs: number;
}

export interface WallAdminActionRequest {
  pin?: unknown;
  action?: unknown;
  hashtag?: unknown;
  searchHashtags?: unknown;
  postedLimit?: unknown;
  sortMode?: unknown;
  repostMode?: unknown;
  autoSyncEnabled?: unknown;
  autoStopAtIso?: unknown;
  syncIntervalMin?: unknown;
  maxPostsPerSync?: unknown;
  apifyActorId?: unknown;
  postId?: unknown;
  authorName?: unknown;
  authorHeadline?: unknown;
  authorAvatarUrl?: unknown;
  text?: unknown;
  postUrl?: unknown;
  imageUrl?: unknown;
  images?: unknown;
}
