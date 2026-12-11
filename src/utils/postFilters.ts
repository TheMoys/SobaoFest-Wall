import type { WallPost } from '../types/wall';

function normalizeText(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isGdgSantanderPost(post: WallPost): boolean {
  const author = normalizeText(post.authorName);
  const profile = normalizeText(post.authorProfileUrl);
  const url = normalizeText(post.postUrl);

  if (
    author.includes('google developer group') ||
    author.includes('gdg santander') ||
    author.includes('gdg-santander')
  ) {
    return true;
  }

  return profile.includes('gdg-santander') || url.includes('gdg-santander');
}

export function sortPostsByLikes(posts: WallPost[]): WallPost[] {
  return [...posts].sort((a, b) => {
    if (b.likesCount !== a.likesCount) {
      return b.likesCount - a.likesCount;
    }

    const engagementA = a.commentsCount + a.repostsCount;
    const engagementB = b.commentsCount + b.repostsCount;
    if (engagementB !== engagementA) {
      return engagementB - engagementA;
    }

    const timeA = a.publishedAt?.toMillis() ?? 0;
    const timeB = b.publishedAt?.toMillis() ?? 0;
    return timeB - timeA;
  });
}
