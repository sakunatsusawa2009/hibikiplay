import { useEffect, useRef } from 'react';
import { VisualizerMode } from '../types/music';

interface AudioVisualizerProps {
  analyserRef: React.RefObject<AnalyserNode | null>;
  isPlaying: boolean;
  mode: VisualizerMode;
  height?: number;
  barCount?: number;
}

export function AudioVisualizer({
  analyserRef,
  isPlaying,
  mode,
  height = 76,
  barCount = 36,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    const smoothedBars = new Float32Array(barCount).fill(0.08);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const draw = () => {
      const width = canvas.clientWidth || 300;
      ctx.clearRect(0, 0, width, height);

      const analyser = analyserRef.current;
      let freqData: Uint8Array<ArrayBuffer> | null = null;
      let waveData: Uint8Array<ArrayBuffer> | null = null;

      if (analyser && isPlaying) {
        if (mode === 'bars') {
          freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
          analyser.getByteFrequencyData(freqData);
        } else {
          waveData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
          analyser.getByteTimeDomainData(waveData);
        }
      }

      if (mode === 'bars') {
        const gap = 3;
        const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

        for (let i = 0; i < barCount; i++) {
          let target = 0.07 + Math.sin(i * 0.45) * 0.025;
          if (freqData && isPlaying) {
            const binIndex = Math.min(
              freqData.length - 1,
              Math.floor((i / barCount) * (freqData.length * 0.72))
            );
            target = Math.max(0.06, freqData[binIndex] / 255);
          }
          smoothedBars[i] += (target - smoothedBars[i]) * (prefersReducedMotion ? 0.5 : 0.24);
          const barH = Math.max(3, smoothedBars[i] * (height - 6));
          const x = i * (barWidth + gap);
          const y = height - barH;

          const intensity = smoothedBars[i];
          ctx.fillStyle =
            isPlaying && intensity > 0.52
              ? '#FF5A1F'
              : isPlaying
                ? `rgba(244, 244, 245, ${0.28 + intensity * 0.65})`
                : 'rgba(148, 163, 184, 0.22)';

          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, 2);
          ctx.fill();
        }
      } else {
        // Center reference hairline
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.strokeStyle = isPlaying ? '#FF5A1F' : 'rgba(148, 163, 184, 0.35)';
        ctx.beginPath();

        if (waveData && isPlaying && !prefersReducedMotion) {
          const slice = width / waveData.length;
          for (let i = 0; i < waveData.length; i++) {
            const v = waveData[i] / 128.0;
            const y = (v * height) / 2;
            const x = i * slice;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        } else {
          ctx.moveTo(0, height / 2);
          ctx.lineTo(width, height / 2);
        }
        ctx.stroke();
      }

      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [analyserRef, barCount, height, isPlaying, mode]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      className="w-full block"
      aria-label="Visualizador de audio en tiempo real"
    />
  );
}
