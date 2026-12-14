import {
  Delete,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LockOpen,
  Music2,
  Pause,
  Play,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Track, VaultItem, VaultMediaKind } from '../types/music';
import { formatTime } from '../utils/formatters';
import { CoverArt } from './CoverArt';

interface VaultViewProps {
  hasPin: boolean;
  isUnlocked: boolean;
  vaultTracks: Track[];
  vaultItems: VaultItem[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onSetPin: (pin: string) => Promise<void>;
  onUnlock: (pin: string) => Promise<boolean>;
  onLock: () => void;
  onResetPin: () => void;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onRestoreFromVault: (trackId: string) => void;
  onDeleteLocalTrack: (trackId: string) => void;
  onUploadAnyToVault: () => void;
  onDeleteVaultItem: (id: string) => void;
}

type VaultTab = 'all' | VaultMediaKind;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VaultView({
  hasPin,
  isUnlocked,
  vaultTracks,
  vaultItems,
  currentTrackId,
  isPlaying,
  onSetPin,
  onUnlock,
  onLock,
  onResetPin,
  onPlayTrack,
  onRestoreFromVault,
  onDeleteLocalTrack,
  onUploadAnyToVault,
  onDeleteVaultItem,
}: VaultViewProps) {
  const [pinInput, setPinInput] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isChangingPin, setIsChangingPin] = useState(false);

  const [activeTab, setActiveTab] = useState<VaultTab>('all');
  const [previewItem, setPreviewItem] = useState<VaultItem | null>(null);

  const isCreatingMode = !hasPin || isChangingPin;

  const submitPin = async (code: string) => {
    setErrorMsg(null);
    if (isCreatingMode) {
      if (!firstPin) {
        setFirstPin(code);
        setPinInput('');
        return;
      }
      if (firstPin !== code) {
        setErrorMsg('Los códigos PIN no coinciden. Inténtalo de nuevo.');
        setFirstPin(null);
        setPinInput('');
        return;
      }
      await onSetPin(code);
      setFirstPin(null);
      setPinInput('');
      setIsChangingPin(false);
      return;
    }

    const ok = await onUnlock(code);
    if (!ok) {
      setErrorMsg('PIN incorrecto.');
      setPinInput('');
    } else {
      setPinInput('');
    }
  };

  const appendDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setErrorMsg(null);
    if (next.length === 4) {
      submitPin(next);
    }
  };

  const removeDigit = () => {
    setPinInput((p) => p.slice(0, -1));
    setErrorMsg(null);
  };

  const keyHandlersRef = useRef({ appendDigit, removeDigit });
  keyHandlersRef.current = { appendDigit, removeDigit };

  useEffect(() => {
    if (isUnlocked && !isChangingPin) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        keyHandlersRef.current.appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        keyHandlersRef.current.removeDigit();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isUnlocked, isChangingPin]);

  const photoItems = useMemo(() => vaultItems.filter((i) => i.kind === 'photo'), [vaultItems]);
  const videoItems = useMemo(() => vaultItems.filter((i) => i.kind === 'video'), [vaultItems]);
  const otherItems = useMemo(() => vaultItems.filter((i) => i.kind === 'file'), [vaultItems]);

  const totalCount = vaultTracks.length + vaultItems.length;

  const handleDownload = (item: VaultItem) => {
    const a = document.createElement('a');
    a.href = item.url;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!isUnlocked || isChangingPin) {
    return (
      <div className="h-full overflow-y-auto px-4 sm:px-6 py-8 flex items-center justify-center">
        <div className="w-full max-w-sm p-6 sm:p-7 rounded-2xl bg-[#111318]/90 border border-[#242832] text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/30 flex items-center justify-center text-[#FF5A1F]">
            {isCreatingMode ? <KeyRound size={22} /> : <Lock size={22} />}
          </div>

          <h1 className="mt-4 font-display text-xl font-semibold text-white">
            {isCreatingMode
              ? firstPin
                ? 'Confirma tu PIN'
                : 'Configura el PIN privado'
              : 'Acceso privado'}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400">
            {isCreatingMode
              ? firstPin
                ? 'Introduce nuevamente los 4 dígitos para confirmar.'
                : 'Elige un PIN de 4 dígitos para proteger tu música, fotos, videos y archivos.'
              : 'Introduce tu código de 4 dígitos para abrir la bóveda.'}
          </p>

          <div className="mt-6 flex items-center justify-center gap-3.5">
            {[0, 1, 2, 3].map((slot) => {
              const filled = slot < pinInput.length;
              return (
                <div
                  key={slot}
                  className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                    filled
                      ? 'bg-[#FF5A1F] border-[#FF5A1F]'
                      : 'bg-transparent border-[#343A48]'
                  }`}
                />
              );
            })}
          </div>

          {errorMsg && (
            <p className="mt-3 text-xs font-medium text-red-400" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="mt-6 grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="h-12 rounded-xl bg-[#181B23] hover:bg-[#222631] border border-[#262B36] text-base font-mono font-medium text-white transition-colors cursor-pointer"
              >
                {digit}
              </button>
            ))}

            {isChangingPin ? (
              <button
                type="button"
                onClick={() => {
                  setIsChangingPin(false);
                  setFirstPin(null);
                  setPinInput('');
                }}
                className="h-12 rounded-xl bg-[#14171D] hover:bg-[#1D212A] border border-[#242832] text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="h-12 rounded-xl bg-[#181B23] hover:bg-[#222631] border border-[#262B36] text-base font-mono font-medium text-white transition-colors cursor-pointer"
            >
              0
            </button>

            <button
              type="button"
              onClick={removeDigit}
              aria-label="Borrar dígito"
              className="h-12 rounded-xl bg-[#14171D] hover:bg-[#1D212A] border border-[#242832] flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <Delete size={18} />
            </button>
          </div>

          {hasPin && !isCreatingMode && (
            <button
              type="button"
              onClick={() => {
                onResetPin();
                setPinInput('');
                setFirstPin(null);
                setErrorMsg(null);
              }}
              className="mt-5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Restablecer PIN
            </button>
          )}
        </div>
      </div>
    );
  }

  const showAudio = activeTab === 'all' || activeTab === 'audio';
  const showPhotos = activeTab === 'all' || activeTab === 'photo';
  const showVideos = activeTab === 'all' || activeTab === 'video';
  const showFiles = activeTab === 'all' || activeTab === 'file';

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1D2028] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#FF5A1F]" />
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Bóveda privada
            </h1>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Espacio oculto mixto para música, fotos, videos y documentos ({totalCount} elementos).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onUploadAnyToVault}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FF5A1F] hover:bg-[#E84D15] text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload size={14} />
            <span>Guardar archivos</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFirstPin(null);
              setPinInput('');
              setIsChangingPin(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14171D] hover:bg-[#1C2029] border border-[#242832] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <KeyRound size={13} />
            <span>Cambiar PIN</span>
          </button>

          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14171D] hover:bg-[#1C2029] border border-[#242832] text-xs font-medium text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Lock size={13} />
            <span>Bloquear</span>
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="group"
        aria-label="Filtrar contenido de bóveda"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#121419]/90 border border-[#22262E] rounded-lg"
      >
        {(
          [
            { id: 'all', label: `Todo (${totalCount})` },
            { id: 'audio', label: `Música (${vaultTracks.length})` },
            { id: 'photo', label: `Fotos (${photoItems.length})` },
            { id: 'video', label: `Videos (${videoItems.length})` },
            { id: 'file', label: `Archivos (${otherItems.length})` },
          ] as { id: VaultTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'bg-[#21252E] text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {totalCount === 0 ? (
        <div className="py-14 px-6 text-center rounded-xl border border-dashed border-[#242832] bg-[#101217]/80">
          <LockOpen size={28} className="mx-auto text-zinc-500" />
          <p className="mt-3 text-sm font-medium text-zinc-200">Tu bóveda oculta está vacía</p>
          <p className="mt-1 max-w-md mx-auto text-xs text-zinc-500">
            Sube o arrastra aquí fotos, videos, canciones o documentos privados. Todo queda guardado de forma local y oculto de la biblioteca.
          </p>
          <button
            type="button"
            onClick={onUploadAnyToVault}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF5A1F] hover:bg-[#E84D15] text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Upload size={14} />
            <span>Subir archivos privados</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Audio Section */}
          {showAudio && vaultTracks.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium text-zinc-400 flex items-center gap-2">
                <Music2 size={14} className="text-[#FF5A1F]" />
                <span>Música privada ({vaultTracks.length})</span>
              </h2>

              <div className="divide-y divide-[#171A21] border border-[#20242C] rounded-xl bg-[#0F1116]/85">
                {vaultTracks.map((track, idx) => {
                  const isCurrent = track.id === currentTrackId;
                  return (
                    <div
                      key={track.id}
                      onClick={() => onPlayTrack(track, vaultTracks)}
                      className={`group flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#161A22] transition-colors cursor-pointer ${
                        isCurrent ? 'bg-[#171B24]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-6 flex items-center justify-center shrink-0">
                          {isCurrent && isPlaying ? (
                            <Pause size={14} className="text-[#FF5A1F] fill-current" />
                          ) : isCurrent ? (
                            <Play size={14} className="text-[#FF5A1F] fill-current" />
                          ) : (
                            <span className="text-xs font-mono tabular-nums text-zinc-500">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                          )}
                        </div>
                        <CoverArt
                          src={track.coverUrl}
                          alt={`Portada de ${track.title}`}
                          accentColor={track.accentColor}
                          sizeClass="w-10 h-10 rounded-md"
                          iconSize={16}
                          isPlaying={isCurrent && isPlaying}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              isCurrent ? 'text-[#FF5A1F]' : 'text-zinc-100'
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-zinc-400 truncate">
                            {track.artist} · {formatTime(track.duration)}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onRestoreFromVault(track.id)}
                          className="px-2.5 py-1.5 rounded-md bg-[#181C24] hover:bg-[#232834] border border-[#282D38] text-xs text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Devolver a biblioteca
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLocalTrack(track.id)}
                          aria-label="Eliminar canción"
                          className="p-2 rounded-md text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Photos Section */}
          {showPhotos && photoItems.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium text-zinc-400 flex items-center gap-2">
                <ImageIcon size={14} className="text-[#FF5A1F]" />
                <span>Fotos ({photoItems.length})</span>
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {photoItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setPreviewItem(item)}
                    className="group relative rounded-xl overflow-hidden border border-[#22262E] bg-[#121419] cursor-pointer"
                  >
                    <div className="aspect-square overflow-hidden bg-black/40">
                      <img
                        src={item.url}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-zinc-200 truncate">{item.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteVaultItem(item.id);
                        }}
                        aria-label={`Eliminar ${item.name}`}
                        className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Videos Section */}
          {showVideos && videoItems.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium text-zinc-400 flex items-center gap-2">
                <Film size={14} className="text-[#FF5A1F]" />
                <span>Videos ({videoItems.length})</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {videoItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setPreviewItem(item)}
                    className="group rounded-xl overflow-hidden border border-[#22262E] bg-[#121419] cursor-pointer"
                  >
                    <div className="aspect-video relative bg-black overflow-hidden">
                      <video
                        src={item.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/15 transition-colors">
                        <div className="w-10 h-10 rounded-full bg-[#FF5A1F] text-white flex items-center justify-center shadow-lg">
                          <Play size={16} className="fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-100 truncate">{item.name}</p>
                        <p className="text-[11px] font-mono tabular-nums text-zinc-500">
                          {formatBytes(item.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteVaultItem(item.id);
                        }}
                        aria-label={`Eliminar ${item.name}`}
                        className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Other Files Section */}
          {showFiles && otherItems.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium text-zinc-400 flex items-center gap-2">
                <FileText size={14} className="text-[#FF5A1F]" />
                <span>Documentos y otros archivos ({otherItems.length})</span>
              </h2>

              <div className="divide-y divide-[#171A21] border border-[#20242C] rounded-xl bg-[#0F1116]/85">
                {otherItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#161A22] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#1A1D24] border border-[#282D38] flex items-center justify-center text-zinc-300 shrink-0">
                        <FileText size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-100 truncate">{item.name}</p>
                        <p className="text-xs font-mono tabular-nums text-zinc-500">
                          {item.mimeType || 'Archivo'} · {formatBytes(item.size)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        aria-label={`Descargar ${item.name}`}
                        className="p-2 rounded-md text-zinc-400 hover:text-white transition-colors cursor-pointer"
                      >
                        <Download size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVaultItem(item.id)}
                        aria-label={`Eliminar ${item.name}`}
                        className="p-2 rounded-md text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Lightbox / Media Preview Modal */}
      {previewItem && (
        <div
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full rounded-2xl bg-[#111318] border border-[#262B36] overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="px-4 py-3 border-b border-[#22262E] flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-white truncate">{previewItem.name}</p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1D24] hover:bg-[#232732] text-xs font-medium text-zinc-200 cursor-pointer"
                >
                  <Download size={13} />
                  <span>Descargar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Cerrar vista previa"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 bg-black flex items-center justify-center overflow-auto p-3">
              {previewItem.kind === 'photo' && (
                <img
                  src={previewItem.url}
                  alt={previewItem.name}
                  className="max-w-full max-h-[75vh] object-contain rounded"
                />
              )}
              {previewItem.kind === 'video' && (
                <video
                  src={previewItem.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-w-full max-h-[75vh] rounded"
                />
              )}
              {previewItem.kind === 'file' &&
                (previewItem.mimeType === 'application/pdf' ? (
                  <iframe
                    src={previewItem.url}
                    title={previewItem.name}
                    className="w-full h-[70vh] rounded bg-white"
                  />
                ) : (
                  <div className="p-8 text-center">
                    <FileText size={40} className="mx-auto text-zinc-500" />
                    <p className="mt-3 text-sm text-zinc-200">{previewItem.name}</p>
                    <p className="mt-1 text-xs font-mono text-zinc-500">
                      {previewItem.mimeType || 'Archivo binario'} · {formatBytes(previewItem.size)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDownload(previewItem)}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF5A1F] text-xs font-semibold text-white cursor-pointer"
                    >
                      <Download size={14} />
                      <span>Descargar archivo</span>
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
