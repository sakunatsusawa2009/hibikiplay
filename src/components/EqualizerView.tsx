import { RotateCcw } from 'lucide-react';
import { EQ_BANDS, EQ_PRESETS, VisualizerMode } from '../types/music';
import { AudioVisualizer } from './AudioVisualizer';

interface EqualizerViewProps {
  eqGains: [number, number, number, number, number];
  activePresetId: string;
  playbackRate: number;
  visualizerMode: VisualizerMode;
  isPlaying: boolean;
  analyserRef: React.RefObject<AnalyserNode | null>;
  onChangeBand: (index: number, gain: number) => void;
  onApplyPreset: (presetId: string) => void;
  onResetEq: () => void;
  onChangePlaybackRate: (rate: number) => void;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export function EqualizerView({
  eqGains,
  activePresetId,
  playbackRate,
  visualizerMode,
  isPlaying,
  analyserRef,
  onChangeBand,
  onApplyPreset,
  onResetEq,
  onChangePlaybackRate,
  onChangeVisualizerMode,
}: EqualizerViewProps) {
  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1D2028] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Ecualizador de estudio
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Ajuste paramétrico de 5 bandas en tiempo real y monitor de espectro.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetEq}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#14171D] hover:bg-[#1C2029] border border-[#242832] text-xs font-medium text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw size={13} />
          <span>Restablecer plano</span>
        </button>
      </div>

      {/* Presets */}
      <div>
        <h2 className="text-xs font-medium text-zinc-500 mb-2.5">Perfiles predefinidos</h2>
        <div className="flex flex-wrap gap-2">
          {EQ_PRESETS.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors border cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                    : 'bg-[#121419] border-[#242832] text-zinc-300 hover:text-white hover:border-[#323746]'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
          {activePresetId === 'custom' && (
            <span className="px-3 py-2 text-xs text-zinc-400 font-medium">
              · Personalizado
            </span>
          )}
        </div>
      </div>

      {/* 5-Band Console */}
      <div className="p-5 sm:p-6 rounded-xl bg-[#111318] border border-[#22262E]">
        <div className="grid grid-cols-5 gap-3 sm:gap-6 items-end">
          {EQ_BANDS.map((band, idx) => {
            const val = eqGains[idx];
            const pct = ((val + 12) / 24) * 100;
            return (
              <div key={band.freq} className="flex flex-col items-center">
                <span className="text-xs font-mono tabular-nums text-zinc-200 mb-3">
                  {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)} dB
                </span>

                <div className="relative h-44 w-10 flex items-center justify-center">
                  {/* Track Background */}
                  <div className="absolute w-1.5 h-full rounded-full bg-[#1C2029]" />
                  {/* Zero Center Tick */}
                  <div className="absolute w-5 h-px bg-[#343A48] top-1/2 -translate-y-1/2 pointer-events-none" />
                  {/* Active Fill */}
                  <div
                    className="absolute w-1.5 rounded-full bg-[#FF5A1F] pointer-events-none"
                    style={{
                      bottom: val >= 0 ? '50%' : `${pct}%`,
                      height: `${Math.abs(pct - 50)}%`,
                    }}
                  />
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    aria-label={`${band.label} (${band.role})`}
                    onChange={(e) => onChangeBand(idx, parseFloat(e.target.value))}
                    className="eq-vertical relative z-10 h-44 w-10 opacity-0 cursor-pointer"
                  />
                  {/* Visual Thumb */}
                  <div
                    className="absolute w-4 h-4 rounded-full bg-white border-2 border-[#0A0B0D] shadow pointer-events-none transition-[bottom] duration-75"
                    style={{ bottom: `calc(${pct}% - 8px)` }}
                  />
                </div>

                <span className="mt-3 text-xs font-mono font-medium text-zinc-200 whitespace-nowrap">
                  {band.label}
                </span>
                <span className="mt-0.5 text-[11px] text-zinc-500 hidden sm:block">
                  {band.role}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Spectrum Monitor & Speed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-xl bg-[#111318] border border-[#22262E]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-medium text-zinc-400">Analizador de frecuencia</h2>
            <div className="inline-flex p-0.5 bg-[#161920] border border-[#242832] rounded-md">
              <button
                type="button"
                onClick={() => onChangeVisualizerMode('bars')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                  visualizerMode === 'bars'
                    ? 'bg-[#222630] text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Espectro
              </button>
              <button
                type="button"
                onClick={() => onChangeVisualizerMode('wave')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                  visualizerMode === 'wave'
                    ? 'bg-[#222630] text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Onda
              </button>
            </div>
          </div>
          <AudioVisualizer
            analyserRef={analyserRef}
            isPlaying={isPlaying}
            mode={visualizerMode}
            height={110}
            barCount={48}
          />
        </div>

        <div className="p-5 rounded-xl bg-[#111318] border border-[#22262E] flex flex-col justify-between">
          <div>
            <h2 className="text-xs font-medium text-zinc-400">Velocidad de reproducción</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Modifica el tempo sin alterar la configuración del ecualizador.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {SPEED_OPTIONS.map((rate) => {
              const active = Math.abs(playbackRate - rate) < 0.01;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangePlaybackRate(rate)}
                  className={`py-2.5 px-3 rounded-lg text-xs font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FF5A1F] border-[#FF5A1F] text-white'
                      : 'bg-[#161920] border-[#262A33] text-zinc-300 hover:text-white'
                  }`}
                >
                  {rate.toFixed(2)}×
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
