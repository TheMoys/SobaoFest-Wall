import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Pause,
  Pin,
  PinOff,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DevFestCodeTag,
  DevFestWindowCard,
  GdgLogo,
  GoogleColorStrip,
} from '../components/DevFestBrand';
import { functions } from '../lib/firebase';
import { useWallData } from '../hooks/useWallData';
import type {
  PostedLimitOption,
  RepostModeOption,
  SortModeOption,
  WallPost,
} from '../types/wall';

const PIN_STORAGE_KEY = 'sobaofest_wall_admin_pin';

function toDatetimeLocalValue(ms: number | undefined | null): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminPage() {
  const { config, posts } = useWallData();
  const callAdmin = httpsCallable<Record<string, unknown>, Record<string, unknown>>(
    functions,
    'wallAdminAction',
  );

  const [pin, setPin] = useState(() => sessionStorage.getItem(PIN_STORAGE_KEY) || '');
  const [pinInput, setPinInput] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSessionPin, setCheckingSessionPin] = useState(
    Boolean(sessionStorage.getItem(PIN_STORAGE_KEY)),
  );

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [searchHashtagsText, setSearchHashtagsText] = useState(
    config.searchHashtags.join(', '),
  );
  const [postedLimit, setPostedLimit] = useState<PostedLimitOption>(config.postedLimit);
  const [sortMode, setSortMode] = useState<SortModeOption>(config.sortMode);
  const [repostMode, setRepostMode] = useState<RepostModeOption>(config.repostMode);
  const [syncIntervalMin, setSyncIntervalMin] = useState(config.syncIntervalMin);
  const [maxPostsPerSync, setMaxPostsPerSync] = useState(config.maxPostsPerSync);
  const [apifyActorId, setApifyActorId] = useState(config.apifyActorId);
  const [autoStopLocal, setAutoStopLocal] = useState('');

  const [authorName, setAuthorName] = useState('');
  const [authorHeadline, setAuthorHeadline] = useState('');
  const [postText, setPostText] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [imagesText, setImagesText] = useState('');

  useEffect(() => {
    setSearchHashtagsText(config.searchHashtags.join(', '));
    setPostedLimit(config.postedLimit);
    setSortMode(config.sortMode);
    setRepostMode(config.repostMode);
    setSyncIntervalMin(config.syncIntervalMin);
    setMaxPostsPerSync(config.maxPostsPerSync);
    setApifyActorId(config.apifyActorId);
    setAutoStopLocal(toDatetimeLocalValue(config.autoStopAt?.toMillis() ?? null));
  }, [
    config.hashtag,
    config.searchHashtags,
    config.postedLimit,
    config.sortMode,
    config.repostMode,
    config.syncIntervalMin,
    config.maxPostsPerSync,
    config.apifyActorId,
    config.autoStopAt,
  ]);

  useEffect(() => {
    const saved = sessionStorage.getItem(PIN_STORAGE_KEY);
    if (!saved) {
      setCheckingSessionPin(false);
      return;
    }

    callAdmin({ pin: saved, action: 'verifyPin' })
      .then(() => {
        setPin(saved);
        setAuthenticated(true);
      })
      .catch(() => {
        sessionStorage.removeItem(PIN_STORAGE_KEY);
        setPin('');
        setAuthenticated(false);
      })
      .finally(() => setCheckingSessionPin(false));
  }, []);

  const runAction = async (label: string, payload: Record<string, unknown>) => {
    setBusyAction(label);
    setFeedback(null);
    try {
      const res = await callAdmin({ pin, ...payload });
      return res.data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error ejecutando acción';
      setFeedback({ type: 'error', text: msg });
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const candidate = pinInput.trim();
    if (!candidate) return;
    setBusyAction('login');
    setFeedback(null);
    try {
      await callAdmin({ pin: candidate, action: 'verifyPin' });
      sessionStorage.setItem(PIN_STORAGE_KEY, candidate);
      setPin(candidate);
      setAuthenticated(true);
      setPinInput('');
    } catch {
      setFeedback({ type: 'error', text: 'PIN incorrecto.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleAutoSync = async () => {
    const nextEnabled = !config.autoSyncEnabled;
    const data = await runAction('toggleAutoSync', {
      action: 'updateSettings',
      autoSyncEnabled: nextEnabled,
    });
    if (data) {
      setFeedback({
        type: 'ok',
        text: nextEnabled
          ? 'Auto-sync ACTIVADO. El scraper consultará Apify periódicamente.'
          : 'Auto-sync PAUSADO ($0 consumo en Apify).',
      });
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const autoStopAtIso = autoStopLocal ? new Date(autoStopLocal).toISOString() : null;
    const parsedTags = searchHashtagsText
      .split(/[\n,]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const data = await runAction('saveSettings', {
      action: 'updateSettings',
      searchHashtags: parsedTags.length > 0 ? parsedTags : ['#SobaoFest2026'],
      postedLimit,
      sortMode,
      repostMode,
      syncIntervalMin: Number(syncIntervalMin),
      maxPostsPerSync: Number(maxPostsPerSync),
      apifyActorId,
      autoStopAtIso,
    });
    if (data) {
      setFeedback({ type: 'ok', text: 'Configuración guardada en Firestore.' });
    }
  };

  const handleSyncNow = async () => {
    const data = await runAction('syncNow', { action: 'syncNow' });
    if (data) {
      setFeedback({
        type: 'ok',
        text: `Sincronización completada (${String(data.mode)}): ${String(data.fetched)} leídos, ${String(data.added)} nuevos, ${String(data.updated)} actualizados.`,
      });
    }
  };

  const handleAddManualPost = async (e: FormEvent) => {
    e.preventDefault();
    const images = imagesText
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);

    const data = await runAction('addManual', {
      action: 'addManualPost',
      authorName,
      authorHeadline,
      text: postText,
      postUrl,
      images,
    });
    if (data) {
      setAuthorName('');
      setAuthorHeadline('');
      setPostText('');
      setPostUrl('');
      setImagesText('');
      setFeedback({ type: 'ok', text: 'Post añadido al muro en tiempo real.' });
    }
  };

  const handleToggleVisibility = async (post: WallPost) => {
    await runAction(`vis-${post.id}`, {
      action: 'togglePostVisibility',
      postId: post.id,
    });
  };

  const handleTogglePin = async (post: WallPost) => {
    await runAction(`pin-${post.id}`, {
      action: 'togglePostPin',
      postId: post.id,
    });
  };

  const handleDeletePost = async (post: WallPost) => {
    if (!window.confirm(`¿Eliminar el post de ${post.authorName}?`)) return;
    await runAction(`del-${post.id}`, {
      action: 'deletePost',
      postId: post.id,
    });
  };

  const handleClearAll = async () => {
    if (!window.confirm('¿Borrar TODOS los posts del muro? Esta acción no se puede deshacer.')) {
      return;
    }
    const data = await runAction('clearAll', { action: 'clearAllPosts' });
    if (data) {
      setFeedback({ type: 'ok', text: `Se eliminaron ${String(data.deleted)} posts.` });
    }
  };

  const inputClass =
    'mt-1 min-h-[44px] w-full rounded-xl border-2 border-[#1E1E1E] bg-white px-3 text-sm font-medium text-[#1E1E1E] placeholder:text-[#6B7280]';

  if (checkingSessionPin) {
    return (
      <div className="df-canvas-bg flex min-h-screen items-center justify-center font-display text-lg font-bold text-[#1E1E1E]">
        Verificando sesión...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="df-canvas-bg flex min-h-screen flex-col">
        <GoogleColorStrip />
        <div className="flex flex-1 items-center justify-center px-4">
          <DevFestWindowCard title="ADMIN · SOBAOFEST WALL" headerTone="butter" className="w-full max-w-sm">
            <form onSubmit={handleLogin} className="p-6">
              <div className="flex items-center gap-2.5">
                <Lock className="h-5 w-5 text-[#1E1E1E]" aria-hidden="true" />
                <h1 className="font-display text-lg font-extrabold text-[#1E1E1E]">
                  Acceso Administración
                </h1>
              </div>
              <p className="mt-2 text-sm text-[#4B5563]">
                Introduce el PIN configurado en{' '}
                <code className="rounded bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-xs font-bold text-[#1E1E1E]">
                  WALL_ADMIN_PIN
                </code>
                .
              </p>

              {feedback && (
                <p className="mt-3 rounded-xl border-2 border-[#1E1E1E] bg-[#F8D8D8] px-3 py-2 text-sm font-semibold text-[#1E1E1E]">
                  {feedback.text}
                </p>
              )}

              <label
                htmlFor="admin-pin"
                className="mt-4 block text-xs font-bold uppercase tracking-wider text-[#1E1E1E]"
              >
                PIN de acceso
              </label>
              <input
                id="admin-pin"
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••••"
                className={inputClass}
                autoFocus
              />

              <div className="mt-5 flex items-center justify-between gap-3">
                <Link
                  to="/"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-[#1A73E8] hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Volver al muro
                </Link>
                <button
                  type="submit"
                  disabled={busyAction === 'login'}
                  className="df-btn inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-[#FFE7A5] px-5 py-2 text-sm font-extrabold text-[#1E1E1E] disabled:opacity-60"
                >
                  Entrar
                </button>
              </div>
            </form>
          </DevFestWindowCard>
        </div>
      </div>
    );
  }

  return (
    <div className="df-canvas-bg min-h-screen text-[#1E1E1E]">
      <GoogleColorStrip />

      <header className="border-b-2 border-[#1E1E1E] bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="df-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-[#1E1E1E] hover:bg-[#F7F7F5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Ver muro público
            </Link>
            <div className="flex items-center gap-2.5">
              <GdgLogo compact />
              <h1 className="font-display text-xl font-extrabold text-[#1E1E1E]">
                Control del Scraper y Moderación
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(PIN_STORAGE_KEY);
              setAuthenticated(false);
              setPin('');
            }}
            className="df-btn min-h-[44px] cursor-pointer rounded-xl bg-[#F7F7F5] px-3.5 py-2 text-sm font-bold text-[#1E1E1E] hover:bg-[#F8D8D8]"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {feedback && (
          <div
            role="status"
            className={`rounded-2xl border-2 border-[#1E1E1E] px-4 py-3 text-sm font-bold text-[#1E1E1E] shadow-[3px_3px_0px_#1E1E1E] ${
              feedback.type === 'ok' ? 'bg-[#CCF6C5]' : 'bg-[#F8D8D8]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <DevFestWindowCard
            title="ESTADO DEL SCRAPER (APIFY)"
            headerTone={config.autoSyncEnabled ? 'mint' : 'butter'}
            rightSlot={
              <DevFestCodeTag tone={config.autoSyncEnabled ? 'green' : 'white'}>
                {config.autoSyncEnabled ? 'ACTIVO (ON)' : 'PAUSADO (OFF)'}
              </DevFestCodeTag>
            }
          >
            <div className="p-5">
              <p className="text-sm text-[#4B5563]">
                Cuando está <strong className="text-[#1E1E1E]">PAUSADO</strong>, no consume
                créditos ni realiza llamadas a Apify.
              </p>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleToggleAutoSync}
                  className={`df-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-extrabold disabled:opacity-60 ${
                    config.autoSyncEnabled
                      ? 'bg-[#F8D8D8] text-[#1E1E1E]'
                      : 'bg-[#CCF6C5] text-[#1E1E1E]'
                  }`}
                >
                  {config.autoSyncEnabled ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      Pausar Auto-Sync
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Activar Auto-Sync
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleSyncNow}
                  className="df-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#1A73E8] px-4 py-2 text-sm font-extrabold text-white hover:bg-[#1557B0] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${busyAction === 'syncNow' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {busyAction === 'syncNow' ? 'Sincronizando...' : 'Sincronizar 1 vez ahora'}
                </button>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border-2 border-[#1E1E1E] bg-[#F7F7F5] p-3.5 text-xs">
                <div>
                  <dt className="font-mono uppercase text-[#4B5563]">Último resultado</dt>
                  <dd className="mt-0.5 font-bold text-[#1E1E1E]">
                    {config.lastSyncMessage || 'Sin ejecuciones'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase text-[#4B5563]">Última sincronización</dt>
                  <dd className="mt-0.5 font-bold text-[#1E1E1E]">
                    {config.lastSyncAt
                      ? config.lastSyncAt.toDate().toLocaleString('es-ES')
                      : 'Nunca'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase text-[#4B5563]">Nuevos en último sync</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-[#1E1E1E]">
                    {config.lastSyncAddedCount}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono uppercase text-[#4B5563]">Total ejecuciones</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-[#1E1E1E]">
                    {config.totalSyncedRuns}
                  </dd>
                </div>
              </dl>
            </div>
          </DevFestWindowCard>

          <DevFestWindowCard title="AJUSTES Y AUTO-APAGADO" headerTone="sky">
            <form onSubmit={handleSaveSettings} className="p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="cfg-hashtag" className="block text-xs font-bold text-[#1E1E1E]">
                    Hashtags / términos a buscar (separados por coma; el 1.º sale en el QR)
                  </label>
                  <textarea
                    id="cfg-hashtag"
                    rows={2}
                    value={searchHashtagsText}
                    onChange={(e) => setSearchHashtagsText(e.target.value)}
                    placeholder="#SobaoFest2026, #SobaoFest, #SobaoFestII, #DevFestSantander"
                    className="mt-1 w-full rounded-xl border-2 border-[#1E1E1E] bg-white p-3 text-sm font-medium text-[#1E1E1E] placeholder:text-[#6B7280]"
                  />
                </div>

                <div>
                  <label htmlFor="cfg-postedlimit" className="block text-xs font-bold text-[#1E1E1E]">
                    Antigüedad máxima
                  </label>
                  <select
                    id="cfg-postedlimit"
                    value={postedLimit}
                    onChange={(e) => setPostedLimit(e.target.value as PostedLimitOption)}
                    className={inputClass}
                  >
                    <option value="24h">Últimas 24 horas</option>
                    <option value="week">Última semana</option>
                    <option value="month">Último mes</option>
                    <option value="any">Sin límite (todos)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cfg-interval" className="block text-xs font-bold text-[#1E1E1E]">
                    Intervalo (min, mín 3)
                  </label>
                  <input
                    id="cfg-interval"
                    type="number"
                    min={3}
                    max={60}
                    value={syncIntervalMin}
                    onChange={(e) => setSyncIntervalMin(Number(e.target.value))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="cfg-maxposts" className="block text-xs font-bold text-[#1E1E1E]">
                    Máx. posts por sync
                  </label>
                  <input
                    id="cfg-maxposts"
                    type="number"
                    min={5}
                    max={100}
                    value={maxPostsPerSync}
                    onChange={(e) => setMaxPostsPerSync(Number(e.target.value))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="cfg-autostop" className="block text-xs font-bold text-[#1E1E1E]">
                    Auto-pausar a esta hora
                  </label>
                  <input
                    id="cfg-autostop"
                    type="datetime-local"
                    value={autoStopLocal}
                    onChange={(e) => setAutoStopLocal(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="cfg-sortmode" className="block text-xs font-bold text-[#1E1E1E]">
                    Profundidad de búsqueda
                  </label>
                  <select
                    id="cfg-sortmode"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortModeOption)}
                    className={inputClass}
                  >
                    <option value="date">Estándar · Recientes (1 llamada)</option>
                    <option value="relevance">Relevantes (1 llamada)</option>
                    <option value="both">Deep · Recientes + Relevantes (2x)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cfg-repostmode" className="block text-xs font-bold text-[#1E1E1E]">
                    Reposts / Compartidos
                  </label>
                  <select
                    id="cfg-repostmode"
                    value={repostMode}
                    onChange={(e) => setRepostMode(e.target.value as RepostModeOption)}
                    className={inputClass}
                  >
                    <option value="attribute">Atribuir al autor original</option>
                    <option value="ignore">Ocultar / ignorar reposts</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="cfg-actor" className="block text-xs font-bold text-[#1E1E1E]">
                    Actor de Apify
                  </label>
                  <input
                    id="cfg-actor"
                    type="text"
                    value={apifyActorId}
                    onChange={(e) => setApifyActorId(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="df-btn min-h-[44px] cursor-pointer rounded-xl bg-[#C3ECF6] px-4 py-2 text-sm font-extrabold text-[#1E1E1E] disabled:opacity-60"
                >
                  Guardar ajustes
                </button>
              </div>
            </form>
          </DevFestWindowCard>
        </section>

        <DevFestWindowCard title="AÑADIR POST MANUAL (PLAN B EN DIRECTO)" headerTone="butter">
          <form onSubmit={handleAddManualPost} className="p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="man-author" className="block text-xs font-bold text-[#1E1E1E]">
                  Nombre del autor *
                </label>
                <input
                  id="man-author"
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Ej. Ana López"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="man-headline" className="block text-xs font-bold text-[#1E1E1E]">
                  Cargo / Titular
                </label>
                <input
                  id="man-headline"
                  type="text"
                  value={authorHeadline}
                  onChange={(e) => setAuthorHeadline(e.target.value)}
                  placeholder="Ej. Full-Stack Dev"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="man-text" className="block text-xs font-bold text-[#1E1E1E]">
                  Contenido del post *
                </label>
                <textarea
                  id="man-text"
                  required
                  rows={3}
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder="Texto del post..."
                  className="mt-1 w-full rounded-xl border-2 border-[#1E1E1E] bg-white p-3 text-sm font-medium text-[#1E1E1E] placeholder:text-[#6B7280]"
                />
              </div>

              <div>
                <label htmlFor="man-url" className="block text-xs font-bold text-[#1E1E1E]">
                  URL del post en LinkedIn (opcional)
                </label>
                <input
                  id="man-url"
                  type="url"
                  value={postUrl}
                  onChange={(e) => setPostUrl(e.target.value)}
                  placeholder="https://www.linkedin.com/feed/update/..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="man-image" className="block text-xs font-bold text-[#1E1E1E]">
                  URLs de fotos (opcional, 1 por línea)
                </label>
                <textarea
                  id="man-image"
                  rows={2}
                  value={imagesText}
                  onChange={(e) => setImagesText(e.target.value)}
                  placeholder={'https://...\nhttps://...'}
                  className="mt-1 w-full rounded-xl border-2 border-[#1E1E1E] bg-white p-3 text-sm font-medium text-[#1E1E1E] placeholder:text-[#6B7280]"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={busyAction !== null}
                className="df-btn inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#FFE7A5] px-4 py-2 text-sm font-extrabold text-[#1E1E1E] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Publicar en el muro
              </button>
            </div>
          </form>
        </DevFestWindowCard>

        <DevFestWindowCard
          title={`MODERACIÓN DE POSTS (${posts.length})`}
          headerTone="pink"
          rightSlot={
            posts.length > 0 ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleClearAll}
                className="df-btn inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1 text-xs font-extrabold text-[#1E1E1E] hover:bg-[#F8D8D8]"
              >
                <Trash2 className="h-3.5 w-3.5 text-[#EA4335]" aria-hidden="true" />
                Vaciar todos
              </button>
            ) : undefined
          }
        >
          <div className="p-5">
            {posts.length === 0 ? (
              <p className="text-sm font-medium text-[#4B5563]">No hay posts guardados todavía.</p>
            ) : (
              <ul className="divide-y-2 divide-[#1E1E1E]/15">
                {posts.map((post) => (
                  <li
                    key={post.id}
                    className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {post.images[0] && (
                        <img
                          src={post.images[0]}
                          alt=""
                          className="h-12 w-12 shrink-0 rounded-xl border-2 border-[#1E1E1E] object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display font-extrabold text-[#1E1E1E]">
                            {post.authorName}
                          </span>
                          <span className="rounded-full border border-[#1E1E1E] bg-[#F7F7F5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1E1E1E]">
                            {post.source}
                          </span>
                          {post.images.length > 0 && (
                            <span className="rounded-full border border-[#1E1E1E] bg-[#C3ECF6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1E1E1E]">
                              {post.images.length} {post.images.length === 1 ? 'foto' : 'fotos'}
                            </span>
                          )}
                          {!post.visible && (
                            <span className="rounded-full border border-[#1E1E1E] bg-[#F8D8D8] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1E1E1E]">
                              Oculto
                            </span>
                          )}
                          {post.pinned && (
                            <span className="rounded-full border border-[#1E1E1E] bg-[#FFE7A5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1E1E1E]">
                              Fijado
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-sm text-[#4B5563]">{post.text}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(post)}
                        aria-label={post.pinned ? 'Desfijar post' : 'Fijar post'}
                        className={`df-btn inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl ${
                          post.pinned ? 'bg-[#FFE7A5]' : 'bg-white'
                        } text-[#1E1E1E]`}
                      >
                        {post.pinned ? (
                          <PinOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Pin className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(post)}
                        aria-label={post.visible ? 'Ocultar post' : 'Mostrar post'}
                        className={`df-btn inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl ${
                          post.visible ? 'bg-[#CCF6C5]' : 'bg-[#F7F7F5]'
                        } text-[#1E1E1E]`}
                      >
                        {post.visible ? (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePost(post)}
                        aria-label="Eliminar post"
                        className="df-btn inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl bg-white text-[#EA4335] hover:bg-[#F8D8D8]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DevFestWindowCard>
      </main>
    </div>
  );
}
