import { Fragment } from 'react';
import {
  Camera,
  ExternalLink,
  Heart,
  Maximize2,
  MessageCircle,
  Pin,
  Repeat2,
} from 'lucide-react';
import type { WallPost } from '../types/wall';

interface PostCardProps {
  post: WallPost;
  onSelect: (post: WallPost, imageIndex?: number) => void;
}

const AVATAR_PASTELS = [
  'bg-[#C3ECF6]',
  'bg-[#FFE7A5]',
  'bg-[#CCF6C5]',
  'bg-[#F8D8D8]',
];

export function getAvatarPastel(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PASTELS[hash % AVATAR_PASTELS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatRelativeTime(ms: number | undefined): string {
  if (!ms) return 'Reciente';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Ahora mismo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  return new Date(ms).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
}

export function renderHighlightedText(text: string) {
  const parts = text.split(/(#[a-zA-Z0-9_\u00C0-\u024F]+)/g);
  return parts.map((part, idx) =>
    part.startsWith('#') ? (
      <span key={idx} className="font-bold text-[#1A73E8]">
        {part}
      </span>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  );
}

export function PostCard({ post, onSelect }: PostCardProps) {
  const publishedMs = post.publishedAt?.toMillis();
  const images = post.images;
  const avatarTone = getAvatarPastel(post.id || post.authorName);

  return (
    <article className="df-card df-card-hover animate-sf-in flex flex-col justify-between overflow-hidden">
      {post.pinned && (
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#1E1E1E] bg-[#FFE7A5] px-4 py-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#1E1E1E]">
            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            Destacado · Fijado
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {/* Author Header */}
        <div className="flex items-center gap-3">
          {post.authorAvatarUrl ? (
            <img
              src={post.authorAvatarUrl}
              alt={post.authorName}
              className="h-11 w-11 shrink-0 rounded-full border-2 border-[#1E1E1E] bg-[#F7F7F5] object-cover"
              loading="lazy"
            />
          ) : (
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#1E1E1E] font-display text-sm font-extrabold text-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E] ${avatarTone}`}
            >
              {getInitials(post.authorName)}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-base font-extrabold text-[#1E1E1E]">
              {post.authorName}
            </h2>
            {post.authorHeadline && (
              <p className="truncate text-xs font-medium text-[#4B5563]">
                {post.authorHeadline}
              </p>
            )}
          </div>
        </div>

        {post.isRepost && post.repostedByName && (
          <div className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#1E1E1E] bg-[#F7F7F5] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1E1E1E]">
            <Repeat2 className="h-3 w-3 shrink-0 text-[#1E8E3E]" aria-hidden="true" />
            <span className="truncate">Compartido por {post.repostedByName}</span>
          </div>
        )}

        {/* Photo Showcase First */}
        {images.length === 1 && (
          <button
            type="button"
            onClick={() => onSelect(post, 0)}
            aria-label={`Ampliar foto publicada por ${post.authorName}`}
            className="group relative mt-2.5 block w-full cursor-pointer overflow-hidden rounded-xl border-2 border-[#1E1E1E] bg-[#F7F7F5]"
          >
            <img
              src={images[0]}
              alt={`Foto publicada por ${post.authorName}`}
              className="aspect-[16/10] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
              loading="lazy"
            />
            <span
              aria-hidden="true"
              className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#1E1E1E] bg-white text-[#1E1E1E] opacity-0 shadow-[2px_2px_0px_#1E1E1E] transition-opacity group-hover:opacity-100"
            >
              <Maximize2 className="h-4 w-4" />
            </span>
          </button>
        )}

        {images.length === 2 && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {images.map((src, idx) => (
              <button
                key={src}
                type="button"
                onClick={() => onSelect(post, idx)}
                aria-label={`Ampliar foto ${idx + 1} de ${post.authorName}`}
                className="group relative block w-full cursor-pointer overflow-hidden rounded-xl border-2 border-[#1E1E1E] bg-[#F7F7F5]"
              >
                <img
                  src={src}
                  alt={`Foto ${idx + 1} publicada por ${post.authorName}`}
                  className="aspect-square w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}

        {images.length >= 3 && (
          <div className="mt-2.5 space-y-2">
            <button
              type="button"
              onClick={() => onSelect(post, 0)}
              aria-label={`Ampliar foto 1 de ${post.authorName}`}
              className="group relative block w-full cursor-pointer overflow-hidden rounded-xl border-2 border-[#1E1E1E] bg-[#F7F7F5]"
            >
              <img
                src={images[0]}
                alt={`Foto 1 publicada por ${post.authorName}`}
                className="aspect-[16/10] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                loading="lazy"
              />
              <span
                aria-hidden="true"
                className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#1E1E1E] bg-white text-[#1E1E1E] opacity-0 shadow-[2px_2px_0px_#1E1E1E] transition-opacity group-hover:opacity-100"
              >
                <Maximize2 className="h-4 w-4" />
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {[1, 2].map((idx) => {
                const extraCount = idx === 2 && images.length > 3 ? images.length - 3 : 0;
                return (
                  <button
                    key={images[idx]}
                    type="button"
                    onClick={() => onSelect(post, idx)}
                    aria-label={`Ampliar foto ${idx + 1} de ${post.authorName}`}
                    className="group relative block w-full cursor-pointer overflow-hidden rounded-xl border-2 border-[#1E1E1E] bg-[#F7F7F5]"
                  >
                    <img
                      src={images[idx]}
                      alt={`Foto ${idx + 1} publicada por ${post.authorName}`}
                      className="aspect-[4/3] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    {extraCount > 0 && (
                      <span className="absolute inset-0 flex items-center justify-center bg-[#1E1E1E]/70 font-mono text-lg font-bold text-white">
                        +{extraCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Post Copy */}
        <button
          type="button"
          onClick={() => onSelect(post, 0)}
          className="mt-2.5 block w-full flex-1 cursor-pointer rounded-lg text-left"
        >
          <p
            className={`whitespace-pre-line text-sm leading-relaxed text-[#1E1E1E] ${
              images.length > 0 ? 'line-clamp-3' : 'line-clamp-5'
            }`}
          >
            {renderHighlightedText(post.text)}
          </p>
        </button>
      </div>

      <footer className="flex items-center justify-between border-t-2 border-[#1E1E1E] bg-[#F7F7F5] px-3.5 py-1.5 text-xs text-[#4B5563]">
        <div className="flex items-center gap-3 font-mono font-bold">
          <span className="inline-flex items-center gap-1 text-[#1E1E1E]">
            <Heart className="h-3.5 w-3.5 fill-[#EA4335] text-[#EA4335]" aria-hidden="true" />
            {post.likesCount}
          </span>
          <span className="inline-flex items-center gap-1 text-[#1E1E1E]">
            <MessageCircle className="h-3.5 w-3.5 text-[#1A73E8]" aria-hidden="true" />
            {post.commentsCount}
          </span>
          <span className="inline-flex items-center gap-1 text-[#1E1E1E]">
            <Repeat2 className="h-3.5 w-3.5 text-[#1E8E3E]" aria-hidden="true" />
            {post.repostsCount}
          </span>
          {images.length > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#1E1E1E] bg-[#C3ECF6] px-2 py-0.5 text-[11px] font-bold text-[#1E1E1E]">
              <Camera className="h-3 w-3" aria-hidden="true" />
              {images.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] font-medium text-[#4B5563]">
            {formatRelativeTime(publishedMs)}
          </span>
          {post.postUrl && (
            <a
              href={post.postUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Ver post original de ${post.authorName} en LinkedIn`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#1E1E1E] transition-colors hover:bg-[#FFE7A5]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </footer>
    </article>
  );
}
