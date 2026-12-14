import { Check, Film, Image as ImageIcon, Pause, Play, Trash2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { BackgroundAsset, BackgroundSettings } from '../types/music';

interface BackgroundsViewProps {
  userBackgrounds: BackgroundAsset[];
  builtinBackgrounds: BackgroundAsset[];
  settings: BackgroundSettings;
  onUploadBackgrounds: (files: FileList) => void;
  onSelectBackground: (id: string | null) => void;
  onDeleteBackground: (id: string) => void;
  onUpdateSettings: (partial: Partial<BackgroundSettings>) => void;
}

export function BackgroundsView({
  userBackgrounds,
  builtinBackgrounds,
  settings,
  onUploadBackgrounds,
  onSelectBackground,
  onDeleteBackground,
  onUpdateSettings,
}: BackgroundsViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const allBackgrounds = [...userBackgrounds, ...builtinBackgrounds];
  const activeBg = allBackgrounds.find((b) => b.id === settings.activeBackgroundId) ?? null;

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.jpg,.jpeg,.png,.webp,.gif"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onUploadBackgrounds(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1D2028] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Fondos y ambiente
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Personaliza la aplicación con tus propias imágenes o videos en bucle.
          </p>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF5A1F] hover:bg-[#E84D15] text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Upload size={14} />
          <span>Subir imagen o video</span>
        </button>
      </div>

      {/* Appearance Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 rounded-xl bg-[#111318]/90 border border-[#22262E]">
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-zinc-300">Oscuridad del velo</span>
            <span className="font-mono tabular-nums text-zinc-400">
              {Math.round(settings.overlayOpacity * 100)}%
            </span>
          </div>
          <div className="relative h-5 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-[#242833] overflow-hidden">
              <div
                className="h-full bg-[#FF5A1F]"
                style={{ width: `${((settings.overlayOpacity - 0.25) / 0.67) * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={0.25}
              max={0.92}
              step={0.01}
              value={settings.overlayOpacity}
              onChange={(e) =>
                onUpdateSettings({ overlayOpacity: parseFloat(e.target.value) })
              }
              className="studio-slider absolute inset-0 w-full h-full"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-zinc-300">Desenfoque</span>
            <span className="font-mono tabular-nums text-zinc-400">
              {settings.blurPx} px
            </span>
          </div>
          <div className="relative h-5 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-[#242833] overflow-hidden">
              <div
                className="h-full bg-[#FF5A1F]"
                style={{ width: `${(settings.blurPx / 24) * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={1}
              value={settings.blurPx}
              onChange={(e) => onUpdateSettings({ blurPx: parseInt(e.target.value, 10) })}
              className="studio-slider absolute inset-0 w-full h-full"
            />
          </div>
        </div>

        {activeBg?.kind === 'video' && (
          <div className="md:col-span-2 pt-2 border-t border-[#1D2028] flex items-center justify-between">
            <span className="text-xs text-zinc-400">
              Video de fondo activo: <strong className="text-zinc-200">{activeBg.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ videoPaused: !settings.videoPaused })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181C24] hover:bg-[#222732] border border-[#282D38] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              {settings.videoPaused ? <Play size={13} /> : <Pause size={13} />}
              <span>{settings.videoPaused ? 'Reanudar video' : 'Pausar video'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Backgrounds Grid */}
      <div>
        <h2 className="text-xs font-medium text-zinc-500 mb-3">
          Selecciona un fondo ({allBackgrounds.length + 1})
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Default Solid Obsidian */}
          <button
            type="button"
            onClick={() => onSelectBackground(null)}
            className={`group relative rounded-xl overflow-hidden border text-left transition-colors cursor-pointer ${
              settings.activeBackgroundId === null
                ? 'border-[#FF5A1F]'
                : 'border-[#242832] hover:border-[#363C4A]'
            }`}
          >
            <div className="aspect-video bg-[#0A0B0D] flex items-center justify-center">
              <span className="text-xs font-mono text-zinc-500">Obsidiana pura</span>
            </div>
            <div className="p-3 bg-[#111318] flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-white truncate">Sin fondo</span>
              {settings.activeBackgroundId === null && (
                <Check size={14} className="text-[#FF5A1F] shrink-0" />
              )}
            </div>
          </button>

          {/* Uploaded + Built-in Visual Backgrounds */}
          {allBackgrounds.map((bg) => {
            const isSelected = settings.activeBackgroundId === bg.id;
            return (
              <div
                key={bg.id}
                onClick={() => onSelectBackground(bg.id)}
                className={`group relative rounded-xl overflow-hidden border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#FF5A1F]'
                    : 'border-[#242832] hover:border-[#363C4A]'
                }`}
              >
                <div className="aspect-video bg-[#13161C] relative overflow-hidden">
                  {bg.kind === 'video' ? (
                    <video
                      src={bg.url}
                      muted
                      loop
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={bg.url}
                      alt={bg.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/65 text-[11px] text-zinc-200 flex items-center gap-1">
                    {bg.kind === 'video' ? <Film size={11} /> : <ImageIcon size={11} />}
                    <span>{bg.kind === 'video' ? 'Video' : 'Imagen'}</span>
                  </div>
                </div>

                <div className="p-3 bg-[#111318] flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white truncate">{bg.name}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSelected && <Check size={14} className="text-[#FF5A1F]" />}
                    {!bg.isBuiltin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBackground(bg.id);
                        }}
                        aria-label={`Eliminar fondo ${bg.name}`}
                        className="p-1 rounded text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
