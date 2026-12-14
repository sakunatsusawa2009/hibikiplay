import { useCallback, useEffect, useRef, useState } from 'react';
import { getSynthTrackUrl } from '../audio/synthGenerator';
import { EQ_BANDS, Track } from '../types/music';

interface UseAudioEngineOptions {
  currentTrack: Track | null;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  eqGains: [number, number, number, number, number];
  repeatOne: boolean;
  onTrackEnded: () => void;
  onNext: () => void;
  onPrev: () => void;
}

export function useAudioEngine({
  currentTrack,
  volume,
  isMuted,
  playbackRate,
  eqGains,
  repeatOne,
  onTrackEnded,
  onNext,
  onPrev,
}: UseAudioEngineOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const gainNodeRef = useRef<GainNode | null>(null);
  const sourceConnectedRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const onEndedRef = useRef(onTrackEnded);
  onEndedRef.current = onTrackEnded;
  const repeatOneRef = useRef(repeatOne);
  repeatOneRef.current = repeatOne;
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const onPrevRef = useRef(onPrev);
  onPrevRef.current = onPrev;
  const eqGainsRef = useRef(eqGains);
  eqGainsRef.current = eqGains;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;

  // Initialize HTMLAudioElement once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
          try {
            navigator.mediaSession.setPositionState({
              duration: audio.duration,
              playbackRate: audio.playbackRate || 1,
              position: Math.max(0, Math.min(audio.currentTime || 0, audio.duration)),
            });
          } catch {
            // Ignore unsupported state
          }
        }
      }
    };
    const handlePlay = () => {
      setIsPlaying(true);
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      if (repeatOneRef.current) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        setIsPlaying(false);
        onEndedRef.current();
      }
    };
    const handleError = () => {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      if (audio.src) {
        setAudioError('No se pudo reproducir este archivo de audio.');
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, []);

  const ensureAudioGraph = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const filters = EQ_BANDS.map((band, index) => {
        const filter = ctx.createBiquadFilter();
        if (index === 0) filter.type = 'lowshelf';
        else if (index === EQ_BANDS.length - 1) filter.type = 'highshelf';
        else filter.type = 'peaking';
        filter.frequency.value = band.freq;
        filter.Q.value = 1.05;
        filter.gain.value = eqGainsRef.current[index] ?? 0;
        return filter;
      });
      filtersRef.current = filters;

      const gainNode = ctx.createGain();
      gainNode.gain.value = isMutedRef.current ? 0 : volumeRef.current;
      gainNodeRef.current = gainNode;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      analyserRef.current = analyser;

      if (!sourceConnectedRef.current) {
        const source = ctx.createMediaElementSource(audio);
        sourceConnectedRef.current = true;
        let node: AudioNode = source;
        filters.forEach((f) => {
          node.connect(f);
          node = f;
        });
        node.connect(gainNode);
        gainNode.connect(analyser);
        analyser.connect(ctx.destination);
      }
    }

    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume().catch(() => {});
    }
  }, []);

  // Sync volume & mute
  useEffect(() => {
    const effectiveVol = isMuted ? 0 : Math.max(0, Math.min(1, volume));
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(effectiveVol, audioCtxRef.current.currentTime, 0.02);
    } else if (audioRef.current) {
      audioRef.current.volume = effectiveVol;
    }
  }, [volume, isMuted]);

  // Sync playback rate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Sync 5-band EQ gains in real time
  useEffect(() => {
    if (filtersRef.current.length === EQ_BANDS.length && audioCtxRef.current) {
      const now = audioCtxRef.current.currentTime;
      filtersRef.current.forEach((filter, idx) => {
        filter.gain.setTargetAtTime(eqGains[idx] ?? 0, now, 0.03);
      });
    }
  }, [eqGains]);

  const activeTrackIdRef = useRef<string | null>(null);
  const autoPlayOnLoadRef = useRef(false);

  const loadAndMaybePlay = useCallback(
    async (track: Track, shouldAutoPlay: boolean) => {
      const audio = audioRef.current;
      if (!audio) return;

      activeTrackIdRef.current = track.id;
      setAudioError(null);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      setIsLoadingAudio(true);

      try {
        let src = track.audioUrl || '';
        if (!src && track.synthPreset) {
          src = await getSynthTrackUrl(track.synthPreset);
        }
        if (activeTrackIdRef.current !== track.id) return;

        if (!src) {
          setAudioError('No hay fuente de audio disponible para esta pista.');
          setIsLoadingAudio(false);
          return;
        }

        if (audio.src !== src) {
          audio.src = src;
          audio.load();
        }
        audio.playbackRate = playbackRateRef.current;
        setIsLoadingAudio(false);

        if (shouldAutoPlay) {
          if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
            await audio.play();
          } else {
            await ensureAudioGraph();
            await audio.play();
          }
        }
      } catch {
        setIsLoadingAudio(false);
        setIsPlaying(false);
      }
    },
    [ensureAudioGraph]
  );

  const currentTrackRef = useRef<Track | null>(currentTrack);
  currentTrackRef.current = currentTrack;
  const currentTrackId = currentTrack?.id ?? null;

  const syncMediaPosition = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) {
      return;
    }
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (dur <= 0) return;
    const pos = Math.max(0, Math.min(audio.currentTime || 0, dur));
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: audio.playbackRate || 1,
        position: pos,
      });
    } catch {
      // Ignore unsupported state
    }
  }, []);

  // React ONLY to track ID changes so editing lyrics/playlists never restarts playback
  useEffect(() => {
    const track = currentTrackRef.current;
    if (!currentTrackId || !track) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    const shouldPlay = autoPlayOnLoadRef.current;
    autoPlayOnLoadRef.current = false;
    loadAndMaybePlay(track, shouldPlay);
  }, [currentTrackId, loadAndMaybePlay]);

  // Update MediaSession metadata & Android notification controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
      return;
    }

    const resolveArtworkSrc = (url?: string) => {
      if (!url) return new URL('/pwa-512x512.png', window.location.origin).href;
      if (url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) {
        return url;
      }
      return new URL(url, window.location.origin).href;
    };

    const artSrc = resolveArtworkSrc(currentTrack.coverUrl);
    const artType = artSrc.includes('image/png') || artSrc.endsWith('.png')
      ? 'image/png'
      : artSrc.includes('image/webp')
        ? 'image/webp'
        : 'image/jpeg';

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork: [
        { src: artSrc, sizes: '192x192', type: artType },
        { src: artSrc, sizes: '512x512', type: artType },
      ],
    });

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported action
      }
    };

    safeSetHandler('play', () => {
      ensureAudioGraph().then(() => audioRef.current?.play().catch(() => {}));
    });
    safeSetHandler('pause', () => audioRef.current?.pause());
    safeSetHandler('stop', () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    });
    safeSetHandler('nexttrack', () => onNextRef.current());
    safeSetHandler('previoustrack', () => onPrevRef.current());
    safeSetHandler('seekto', (details) => {
      const audio = audioRef.current;
      if (!audio || typeof details.seekTime !== 'number') return;
      audio.currentTime = Math.max(0, details.seekTime);
      setCurrentTime(audio.currentTime);
      syncMediaPosition();
    });
    safeSetHandler('seekbackward', (details) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = Math.max(0, audio.currentTime - (details.seekOffset || 10));
      setCurrentTime(audio.currentTime);
      syncMediaPosition();
    });
    safeSetHandler('seekforward', (details) => {
      const audio = audioRef.current;
      if (!audio) return;
      const maxDur = Number.isFinite(audio.duration) ? audio.duration : duration;
      audio.currentTime = Math.min(maxDur || audio.currentTime, audio.currentTime + (details.seekOffset || 10));
      setCurrentTime(audio.currentTime);
      syncMediaPosition();
    });
  }, [currentTrack, duration, ensureAudioGraph, syncMediaPosition]);

  // Keep Android notification playbackState & position scrubber synced
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    syncMediaPosition();
  }, [currentTrack, duration, isPlaying, playbackRate, syncMediaPosition]);

  const playTrackNow = useCallback((shouldAutoPlay = true) => {
    autoPlayOnLoadRef.current = shouldAutoPlay;
  }, []);

  const togglePlayPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    if (isPlaying) {
      audio.pause();
      return;
    }

    await ensureAudioGraph();
    if (!audio.src) {
      await loadAndMaybePlay(currentTrack, true);
    } else {
      await audio.play().catch(() => {
        setAudioError('Pulsa de nuevo para activar el audio del navegador.');
      });
    }
  }, [currentTrack, ensureAudioGraph, isPlaying, loadAndMaybePlay]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
    const clamped = Math.max(0, Math.min(time, maxDur || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
    syncMediaPosition();
  }, [duration, syncMediaPosition]);

  return {
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    audioError,
    analyserNode: analyserRef,
    playTrackNow,
    togglePlayPause,
    seekTo,
  };
}
