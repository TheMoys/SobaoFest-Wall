import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  Maximize2,
  Minimize2,
  PauseCircle,
  Radio,
  Settings,
  Sparkles,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DevFestCodeIcon,
  DevFestCodeTag,
  DevFestHashtagSticker,
  DevFestLockup,
  GdgLogo,
  GoogleColorStrip,
} from '../components/DevFestBrand';
import { PostCard } from '../components/PostCard';
import { PostLightbox } from '../components/PostLightbox';
import { useWallData } from '../hooks/useWallData';
import type { WallPost } from '../types/wall';

export function WallPage() {
  const { config, visiblePosts, loading, error } = useWallData();
  const [selectedLightbox, setSelectedLightbox] = useState<{
    post: WallPost;
    imageIndex: number;
  } | null>(null);
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const hashtag = config.hashtag || '#SobaoFest2026';
  const linkedInShareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${hashtag} `)}`;

  const photoPostsCount = useMemo(
    () => visiblePosts.filter((p) => p.images.length > 0).length,
    [visiblePosts],
  );

  const displayedPosts = useMemo(
    () => (onlyPhotos ? visiblePosts.filter((p) => p.images.length > 0) : visiblePosts),
    [visiblePosts, onlyPhotos],
  );

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial in restricted browsers
    }
  };

  return (
    <div className="df-canvas-bg min-h-screen text-[#1E1E1E]">
      <GoogleColorStrip />

      <header className="sticky top-0 z-30 border-b-2 border-[#1E1E1E] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <GdgLogo compact />
            <DevFestLockup size="sm" />
            <DevFestCodeTag tone={config.autoSyncEnabled ? 'green' : 'butter'}>
              {config.autoSyncEnabled ? (
                <>
                  <Radio className="h-3.5 w-3.5 text-[#1E8E3E]" aria-hidden="true" />
                  EN VIVO · {visiblePosts.length}
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5 text-[#1E1E1E]" aria-hidden="true" />
                  PAUSADO · {visiblePosts.length}
                </>
              )}
            </DevFestCodeTag>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="df-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-[#1E1E1E] hover:bg-[#F7F7F5]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'Salir' : 'Proyector'}
              </span>
            </button>

            <Link
              to="/admin"
              aria-label="Abrir panel de administración"
              className="df-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FFE7A5] px-3.5 py-2 text-sm font-bold text-[#1E1E1E] hover:bg-[#F9AB00]/50"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] px-4 py-3.5 sm:px-6 sm:py-4">
        {/* Compact Full-Width Activation Strip */}
        <section
          aria-label="Participa en LinkedIn"
          className="df-card mb-4 flex flex-col items-center justify-between gap-3 bg-[#FFE7A5] px-4 py-2.5 sm:flex-row sm:px-5"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-center gap-3 sm:justify-start">
            <DevFestHashtagSticker hashtag={hashtag} />
            <h1 className="font-display text-base font-extrabold tracking-tight text-[#1E1E1E] sm:text-lg">
              Sube tu foto en LinkedIn y aparece en directo en el muro
            </h1>
            <DevFestCodeIcon className="hidden h-5 w-8 xl:block" />
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <a
              href={linkedInShareUrl}
              target="_blank"
              rel="noreferrer"
              className="df-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-2 text-sm font-bold text-white hover:bg-[#1557B0]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Publicar foto
            </a>

            <div className="flex items-center gap-2.5 rounded-xl border-2 border-[#1E1E1E] bg-[#C3ECF6] px-2.5 py-1.5 shadow-[2px_2px_0px_#1E1E1E]">
              <div className="rounded-lg border border-[#1E1E1E] bg-white p-1">
                <QRCodeSVG value={linkedInShareUrl} size={58} includeMargin={false} />
              </div>
              <span className="font-mono text-[10px] font-bold uppercase leading-tight text-[#1E1E1E]">
                Escanea
                <br />
                LinkedIn
              </span>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        {visiblePosts.length > 0 && (
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setOnlyPhotos(false)}
                className={`df-btn min-h-[44px] cursor-pointer rounded-xl px-4 py-2 font-display text-sm font-extrabold ${
                  !onlyPhotos
                    ? 'bg-[#1E1E1E] text-white'
                    : 'bg-white text-[#1E1E1E] hover:bg-[#F7F7F5]'
                }`}
              >
                Todos ({visiblePosts.length})
              </button>

              <button
                type="button"
                onClick={() => setOnlyPhotos(true)}
                className={`df-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-display text-sm font-extrabold ${
                  onlyPhotos
                    ? 'bg-[#C3ECF6] text-[#1E1E1E]'
                    : 'bg-white text-[#1E1E1E] hover:bg-[#F7F7F5]'
                }`}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Solo con fotos ({photoPostsCount})
              </button>
            </div>

            <span className="font-mono text-xs font-bold text-[#4B5563]">
              GDG · DevFest 2026
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border-2 border-[#1E1E1E] bg-[#F8D8D8] px-4 py-3 text-sm font-semibold text-[#1E1E1E] shadow-[3px_3px_0px_#1E1E1E]"
          >
            Error cargando publicaciones: {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="df-card h-72 animate-pulse bg-white/80"
              />
            ))}
          </div>
        ) : displayedPosts.length === 0 ? (
          <div className="df-card px-6 py-14 text-center">
            <p className="font-display text-xl font-extrabold text-[#1E1E1E]">
              {onlyPhotos
                ? 'Todavía no hay publicaciones con foto.'
                : 'Aún no hay publicaciones visibles en el muro.'}
            </p>
            <p className="mt-2 text-sm text-[#4B5563]">
              Publica en LinkedIn con <strong className="text-[#1A73E8]">{hashtag}</strong> o entra
              en{' '}
              <Link to="/admin" className="font-bold text-[#1A73E8] underline">
                /admin
              </Link>{' '}
              para lanzar una sincronización o añadir el primer post manual.
            </p>
          </div>
        ) : (
          <section
            aria-label="Publicaciones del evento"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
          >
            {displayedPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onSelect={(selected, imageIndex = 0) =>
                  setSelectedLightbox({ post: selected, imageIndex })
                }
              />
            ))}
          </section>
        )}
      </main>

      <PostLightbox
        post={selectedLightbox?.post ?? null}
        initialImageIndex={selectedLightbox?.imageIndex ?? 0}
        onClose={() => setSelectedLightbox(null)}
      />
    </div>
  );
}
