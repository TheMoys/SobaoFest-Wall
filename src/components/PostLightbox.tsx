import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  MessageCircle,
  Repeat2,
  X,
} from 'lucide-react';
import type { WallPost } from '../types/wall';
import {
  formatRelativeTime,
  getAvatarPastel,
  getInitials,
  renderHighlightedText,
} from './PostCard';

interface PostLightboxProps {
  post: WallPost | null;
  initialImageIndex?: number;
  onClose: () => void;
}

export function PostLightbox({ post, initialImageIndex = 0, onClose }: PostLightboxProps) {
  const images = post?.images ?? [];
  const [activeIdx, setActiveIdx] = useState(initialImageIndex);

  useEffect(() => {
    setActiveIdx(initialImageIndex);
  }, [post?.id, initialImageIndex]);

  useEffect(() => {
    if (!post) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setActiveIdx((prev) => (prev + 1) % images.length);
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setActiveIdx((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [post, images.length, onClose]);

  if (!post) return null;

  const hasPhotos = images.length > 0;
  const safeIdx = Math.min(Math.max(activeIdx, 0), Math.max(images.length - 1, 0));
  const avatarTone = getAvatarPastel(post.id || post.authorName);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Publicación de ${post.authorName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1E1E]/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border-2 border-[#1E1E1E] bg-white shadow-[8px_8px_0px_#1E1E1E] ${
          hasPhotos ? 'max-w-5xl' : 'max-w-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Chrome Bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#1E1E1E] bg-[#C3ECF6] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
              <span className="h-3 w-3 rounded-full border border-[#1E1E1E] bg-[#EA4335]" />
              <span className="h-3 w-3 rounded-full border border-[#1E1E1E] bg-[#F9AB00]" />
              <span className="h-3 w-3 rounded-full border border-[#1E1E1E] bg-[#34A853]" />
            </div>
            <span className="truncate font-mono text-xs font-bold uppercase tracking-wider text-[#1E1E1E]">
              SOBAOFEST 2026 · VISTA AMPLIADA
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista ampliada"
            className="df-btn inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white text-[#1E1E1E]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto">
          {hasPhotos ? (
            <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr]">
              {/* Left column: Photo gallery */}
              <div className="flex flex-col justify-between border-b-2 border-[#1E1E1E] bg-[#F7F7F5] p-4 lg:border-r-2 lg:border-b-0">
                <div className="relative flex min-h-[280px] flex-1 items-center justify-center overflow-hidden rounded-xl border-2 border-[#1E1E1E] bg-white">
                  <img
                    src={images[safeIdx]}
                    alt={`Foto ${safeIdx + 1} de ${post.authorName}`}
                    className="max-h-[68vh] w-full object-contain"
                  />

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIdx((prev) => (prev - 1 + images.length) % images.length)
                        }
                        aria-label="Foto anterior"
                        className="df-btn absolute top-1/2 left-3 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-[#1E1E1E]"
                      >
                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveIdx((prev) => (prev + 1) % images.length)}
                        aria-label="Foto siguiente"
                        className="df-btn absolute top-1/2 right-3 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-[#1E1E1E]"
                      >
                        <ChevronRight className="h-5 w-5" aria-hidden="true" />
                      </button>

                      <span className="absolute right-3 bottom-3 rounded-full border-2 border-[#1E1E1E] bg-[#FFE7A5] px-3 py-1 font-mono text-xs font-bold text-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E]">
                        {safeIdx + 1} / {images.length}
                      </span>
                    </>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {images.map((src, idx) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setActiveIdx(idx)}
                        aria-label={`Ver foto ${idx + 1}`}
                        className={`h-14 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-transform ${
                          idx === safeIdx
                            ? 'border-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E]'
                            : 'border-[#1E1E1E]/35 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={src} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right column: Author + Copy */}
              <div className="flex flex-col justify-between bg-white p-6">
                <div>
                  <div className="flex items-center gap-3">
                    {post.authorAvatarUrl ? (
                      <img
                        src={post.authorAvatarUrl}
                        alt={post.authorName}
                        className="h-12 w-12 shrink-0 rounded-full border-2 border-[#1E1E1E] object-cover"
                      />
                    ) : (
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#1E1E1E] font-display text-base font-extrabold text-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E] ${avatarTone}`}
                      >
                        {getInitials(post.authorName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-extrabold text-[#1E1E1E]">
                        {post.authorName}
                      </h2>
                      {post.authorHeadline && (
                        <p className="text-sm font-medium text-[#4B5563]">
                          {post.authorHeadline}
                        </p>
                      )}
                      <p className="mt-0.5 font-mono text-xs text-[#4B5563]">
                        {formatRelativeTime(post.publishedAt?.toMillis())}
                      </p>
                    </div>
                  </div>

                  <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-[#1E1E1E]">
                    {renderHighlightedText(post.text)}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#1E1E1E] pt-4 text-sm">
                  <div className="flex items-center gap-4 font-mono font-bold text-[#1E1E1E]">
                    <span className="inline-flex items-center gap-1.5">
                      <Heart className="h-4 w-4 fill-[#EA4335] text-[#EA4335]" aria-hidden="true" />
                      {post.likesCount}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                      {post.commentsCount}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Repeat2 className="h-4 w-4 text-[#1E8E3E]" aria-hidden="true" />
                      {post.repostsCount}
                    </span>
                  </div>

                  {post.postUrl && (
                    <a
                      href={post.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="df-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-2 text-sm font-bold text-white hover:bg-[#1557B0]"
                    >
                      Abrir en LinkedIn
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-6">
              <div className="flex items-center gap-3">
                {post.authorAvatarUrl ? (
                  <img
                    src={post.authorAvatarUrl}
                    alt={post.authorName}
                    className="h-14 w-14 shrink-0 rounded-full border-2 border-[#1E1E1E] object-cover"
                  />
                ) : (
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#1E1E1E] font-display text-lg font-extrabold text-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E] ${avatarTone}`}
                  >
                    {getInitials(post.authorName)}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-extrabold text-[#1E1E1E]">
                    {post.authorName}
                  </h2>
                  {post.authorHeadline && (
                    <p className="text-sm font-medium text-[#4B5563]">{post.authorHeadline}</p>
                  )}
                  <p className="mt-0.5 font-mono text-xs text-[#4B5563]">
                    {formatRelativeTime(post.publishedAt?.toMillis())}
                  </p>
                </div>
              </div>

              <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-[#1E1E1E]">
                {renderHighlightedText(post.text)}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#1E1E1E] pt-4 text-sm">
                <div className="flex items-center gap-5 font-mono font-bold text-[#1E1E1E]">
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="h-4 w-4 fill-[#EA4335] text-[#EA4335]" aria-hidden="true" />
                    {post.likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                    {post.commentsCount}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Repeat2 className="h-4 w-4 text-[#1E8E3E]" aria-hidden="true" />
                    {post.repostsCount}
                  </span>
                </div>

                {post.postUrl && (
                  <a
                    href={post.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="df-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-2 text-sm font-bold text-white hover:bg-[#1557B0]"
                  >
                    Abrir en LinkedIn
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
