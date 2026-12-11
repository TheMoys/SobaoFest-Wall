import { Award, Crown, ExternalLink, Heart, Medal, MessageCircle, Repeat2 } from 'lucide-react';
import type { WallPost } from '../types/wall';
import { DevFestWindowCard } from './DevFestBrand';
import {
  formatRelativeTime,
  getAvatarPastel,
  getInitials,
  renderHighlightedText,
} from './PostCard';

interface LikesRankingProps {
  posts: WallPost[];
  excludeGdg: boolean;
  onSelect: (post: WallPost, imageIndex?: number) => void;
}

const PODIUM_STYLES = [
  {
    headerBg: 'bg-[#FFE7A5]',
    badgeBg: 'bg-[#FFE7A5]',
    label: '#1 · LÍDER EN LIKES',
    Icon: Crown,
  },
  {
    headerBg: 'bg-[#C3ECF6]',
    badgeBg: 'bg-[#C3ECF6]',
    label: '#2 · SEGUNDO PUESTO',
    Icon: Medal,
  },
  {
    headerBg: 'bg-[#CCF6C5]',
    badgeBg: 'bg-[#CCF6C5]',
    label: '#3 · TERCER PUESTO',
    Icon: Award,
  },
] as const;

export function LikesRanking({ posts, excludeGdg, onSelect }: LikesRankingProps) {
  if (posts.length === 0) {
    return (
      <div className="df-card px-6 py-14 text-center">
        <p className="font-display text-xl font-extrabold text-[#1E1E1E]">
          No hay publicaciones elegibles para el ranking.
        </p>
        <p className="mt-2 text-sm text-[#4B5563]">
          Sincroniza desde <span className="font-bold text-[#1E1E1E]">/admin</span> o revisa los
          filtros activos.
        </p>
      </div>
    );
  }

  const topThree = posts.slice(0, 3);
  const rest = posts.slice(3);

  return (
    <div className="space-y-6">
      {/* Top 3 Podium */}
      <section aria-label="Podio Top 3 por likes" className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {topThree.map((post, index) => {
          const meta = PODIUM_STYLES[index];
          const RankIcon = meta.Icon;
          const avatarTone = getAvatarPastel(post.id || post.authorName);
          const publishedMs = post.publishedAt?.toMillis();

          return (
            <article
              key={post.id}
              className="df-card df-card-hover animate-sf-in flex flex-col justify-between overflow-hidden"
            >
              <div
                className={`flex items-center justify-between gap-2 border-b-2 border-[#1E1E1E] px-4 py-2 ${meta.headerBg}`}
              >
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-[#1E1E1E]">
                  <RankIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {meta.label}
                </span>

                <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#1E1E1E] bg-white px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#1E1E1E]">
                  <Heart className="h-3.5 w-3.5 fill-[#EA4335] text-[#EA4335]" aria-hidden="true" />
                  {post.likesCount}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4">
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

                {post.images.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelect(post, 0)}
                    aria-label={`Ampliar foto de ${post.authorName}`}
                    className="group relative mt-3 block w-full cursor-pointer overflow-hidden rounded-xl border-2 border-[#1E1E1E] bg-[#F7F7F5]"
                  >
                    <img
                      src={post.images[0]}
                      alt={`Foto publicada por ${post.authorName}`}
                      className="aspect-[16/10] w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    {post.images.length > 1 && (
                      <span className="absolute right-2.5 bottom-2.5 rounded-full border-2 border-[#1E1E1E] bg-[#C3ECF6] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1E1E1E]">
                        +{post.images.length - 1}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelect(post, 0)}
                  className="mt-3 block w-full flex-1 cursor-pointer rounded-lg text-left"
                >
                  <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-[#1E1E1E]">
                    {renderHighlightedText(post.text)}
                  </p>
                </button>
              </div>

              <footer className="flex items-center justify-between border-t-2 border-[#1E1E1E] bg-[#F7F7F5] px-4 py-1.5 text-xs text-[#4B5563]">
                <div className="flex items-center gap-3 font-mono font-bold text-[#1E1E1E]">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5 fill-[#EA4335] text-[#EA4335]" aria-hidden="true" />
                    {post.likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3.5 w-3.5 text-[#1A73E8]" aria-hidden="true" />
                    {post.commentsCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Repeat2 className="h-3.5 w-3.5 text-[#1E8E3E]" aria-hidden="true" />
                    {post.repostsCount}
                  </span>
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
        })}
      </section>

      {/* Remaining Leaderboard (#4+) */}
      {rest.length > 0 && (
        <DevFestWindowCard
          title={
            excludeGdg
              ? 'CLASIFICACIÓN COMPLETA · POR LIKES (SIN GDG SANTANDER)'
              : 'CLASIFICACIÓN COMPLETA · POR LIKES'
          }
          headerTone="sky"
          rightSlot={
            <span className="font-mono text-xs font-bold text-[#1E1E1E]">
              {posts.length} PARTICIPANTES
            </span>
          }
        >
          <ul className="divide-y-2 divide-[#1E1E1E]/15">
            {rest.map((post, idx) => {
              const rank = idx + 4;
              const avatarTone = getAvatarPastel(post.id || post.authorName);

              return (
                <li
                  key={post.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#F7F7F5]"
                >
                  <button
                    type="button"
                    onClick={() => onSelect(post, 0)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                  >
                    <span className="inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#1E1E1E] bg-white font-mono text-sm font-extrabold text-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E]">
                      #{rank}
                    </span>

                    {post.images[0] && (
                      <img
                        src={post.images[0]}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-xl border-2 border-[#1E1E1E] object-cover"
                        loading="lazy"
                      />
                    )}

                    {post.authorAvatarUrl ? (
                      <img
                        src={post.authorAvatarUrl}
                        alt={post.authorName}
                        className="hidden h-10 w-10 shrink-0 rounded-full border-2 border-[#1E1E1E] object-cover sm:block"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#1E1E1E] font-display text-xs font-extrabold text-[#1E1E1E] sm:flex ${avatarTone}`}
                      >
                        {getInitials(post.authorName)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-extrabold text-[#1E1E1E]">
                        {post.authorName}
                      </p>
                      <p className="truncate text-xs text-[#4B5563]">{post.text}</p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="hidden items-center gap-1 font-mono text-xs font-bold text-[#4B5563] sm:inline-flex">
                      <MessageCircle className="h-3.5 w-3.5 text-[#1A73E8]" aria-hidden="true" />
                      {post.commentsCount}
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#1E1E1E] bg-[#F8D8D8] px-3 py-1 font-mono text-xs font-extrabold text-[#1E1E1E] shadow-[2px_2px_0px_#1E1E1E]">
                      <Heart
                        className="h-3.5 w-3.5 fill-[#EA4335] text-[#EA4335]"
                        aria-hidden="true"
                      />
                      {post.likesCount} likes
                    </span>

                    {post.postUrl && (
                      <a
                        href={post.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Ver post original de ${post.authorName} en LinkedIn`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#1E1E1E] hover:bg-[#FFE7A5]"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </DevFestWindowCard>
      )}
    </div>
  );
}
