import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LOVE_STORY, type VideoPlaylistItem } from '../config/loveStory';
import { audioController } from '../utils/audioController';
import { ANNAKILIYE_LYRICS, type LyricLineItem } from '../utils/lyricsParser';

// Clip-bound audio window for "Annakiliye" (Smith Asher, Dheekshitha)
const SONG_CLIP_START = 26.0; // Start timestamp (sec) in our-song.mp3 when Clip 1 begins
const SONG_CLIP_END = 0; // 0 = auto-end smoothly when Clip 9 finishes
const AUDIO_FADEOUT_MS = 800; // Smooth volume ramp-down (~0.8s) on Clip 9 end

const DEFAULT_FALLBACK_DURATION_SEC = 84;
const DEFAULT_FALLBACK_START_SEC = 0.0;
const INSTRUMENTAL_GAP_MIN_SEC = 6;
const COLOR_SAMPLE_INTERVAL_MS = 500;

const DEFAULT_BLOBS: [string, string, string, string] = [
  'rgba(168, 52, 82, 0.72)',
  'rgba(196, 134, 68, 0.62)',
  'rgba(86, 36, 112, 0.68)',
  'rgba(132, 34, 58, 0.64)',
];

// Subtle 4% SVG film-grain tile (static overlay, zero animation overhead)
const FILM_GRAIN_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E";

/**
 * Samples the active video frame onto a hidden 16x9 canvas and extracts 4 dominant colors.
 */
function extractDominantColors(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): [string, string, string, string] | null {
  if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(video, 0, 0, 16, 9);
    const { data } = ctx.getImageData(0, 0, 16, 9);
    const quads = [
      { r: 0, g: 0, b: 0, w: 0 },
      { r: 0, g: 0, b: 0, w: 0 },
      { r: 0, g: 0, b: 0, w: 0 },
      { r: 0, g: 0, b: 0, w: 0 },
    ];

    for (let y = 0; y < 9; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        const idx = (y * 16 + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (luma < 0.08) continue;

        const sat = max === 0 ? 0 : (max - min) / max;
        const weight = 0.35 + sat * 1.6 + (1 - Math.abs(luma - 0.52)) * 0.6;
        const qIdx = (y >= 4 ? 2 : 0) + (x >= 8 ? 1 : 0);
        quads[qIdx].r += r * weight;
        quads[qIdx].g += g * weight;
        quads[qIdx].b += b * weight;
        quads[qIdx].w += weight;
      }
    }

    const colors = quads.map((q, i) => {
      if (q.w <= 0.001) return DEFAULT_BLOBS[i];
      const r = Math.min(235, Math.max(38, Math.round((q.r / q.w) * 1.08)));
      const g = Math.min(220, Math.max(24, Math.round((q.g / q.w) * 1.02)));
      const b = Math.min(235, Math.max(32, Math.round((q.b / q.w) * 1.06)));
      return `rgba(${r}, ${g}, ${b}, 0.72)`;
    });

    return [colors[0], colors[1], colors[2], colors[3]];
  } catch {
    return null;
  }
}

export interface Slide3AzhagiyeLyricsProps {
  onComplete?: () => void;
}

export const Slide3AzhagiyeLyrics: React.FC<Slide3AzhagiyeLyricsProps> = ({
  onComplete,
}) => {
  const playlist: VideoPlaylistItem[] = LOVE_STORY.videoPlaylist;
  const lyrics: LyricLineItem[] = ANNAKILIYE_LYRICS;

  const [activeSlot, setActiveSlot] = useState<'A' | 'B'>('A');
  const [slotSrc, setSlotSrc] = useState<{ A: string; B: string }>(() => ({
    A: playlist[0]?.src ?? '',
    B: playlist[1]?.src ?? '',
  }));

  const [activeIndex, setActiveIndex] = useState(-1);
  const [effectiveTime, setEffectiveTime] = useState(DEFAULT_FALLBACK_START_SEC);
  const [trackOffsetY, setTrackOffsetY] = useState(0);

  // Dual-layer ambient color blobs for smooth 1.5s opacity crossfades
  const [blobLayers, setBlobLayers] = useState<{
    active: '0' | '1';
    0: [string, string, string, string];
    1: [string, string, string, string];
  }>({
    active: '0',
    0: DEFAULT_BLOBS,
    1: DEFAULT_BLOBS,
  });

  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const samplerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bassContainerRef = useRef<HTMLDivElement | null>(null);
  const lyricsListRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);

  const playedIndicesRef = useRef<Set<number>>(new Set([0]));
  const activeSlotRef = useRef(activeSlot);
  activeSlotRef.current = activeSlot;
  const slotSrcRef = useRef(slotSrc);
  slotSrcRef.current = slotSrc;
  const playlistCompleteRef = useRef(false);
  const clipAudioStartedRef = useRef(false);
  const audioFadeTriggeredRef = useRef(false);
  const preloadTimerRef = useRef<number | null>(null);
  const completeTimerRef = useRef<number | null>(null);
  const fallbackClockRef = useRef(DEFAULT_FALLBACK_START_SEC);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const stopClipBoundAudio = useCallback(() => {
    if (audioFadeTriggeredRef.current) return;
    audioFadeTriggeredRef.current = true;
    audioController.fadeOutAndPause(AUDIO_FADEOUT_MS);
  }, []);

  const handleAdvanceToPortraits = useCallback(() => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    playlistCompleteRef.current = true;
    audioFadeTriggeredRef.current = true;
    audioController.pause();
    onCompleteRef.current?.();
  }, []);

  useEffect(() => {
    return () => {
      if (preloadTimerRef.current !== null) {
        window.clearTimeout(preloadTimerRef.current);
      }
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
      }
      audioController.pause();
    };
  }, []);

  const getActiveVideo = useCallback(
    () => (activeSlotRef.current === 'A' ? videoARef.current : videoBRef.current),
    []
  );

  // Start "Annakiliye" at SONG_CLIP_START right when Clip 1 begins on the cut into Slide 3
  useEffect(() => {
    const vidA = videoARef.current;
    if (vidA && slotSrc.A) {
      vidA.loop = false;
      vidA.muted = true;
      if (!clipAudioStartedRef.current) {
        clipAudioStartedRef.current = true;
        audioFadeTriggeredRef.current = false;
        audioController.playTrackFrom(
          LOVE_STORY.soundtrack.src,
          LOVE_STORY.soundtrack.title,
          SONG_CLIP_START,
          false
        );
      }
      const p = vidA.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => undefined);
      }
    }
  }, [slotSrc.A]);

  const findNextUnplayedIndex = useCallback(
    (played: Set<number>): number => {
      for (let i = 0; i < playlist.length; i += 1) {
        if (!played.has(i)) return i;
      }
      return -1;
    },
    [playlist.length]
  );

  // Advance sequentially (1 -> 2 -> ... -> 9) with zero repetition via dual-video buffer
  const advanceToNextUnplayed = useCallback(() => {
    if (playlistCompleteRef.current) return;
    if (preloadTimerRef.current !== null) {
      window.clearTimeout(preloadTimerRef.current);
      preloadTimerRef.current = null;
    }

    const nextIdx = findNextUnplayedIndex(playedIndicesRef.current);
    if (nextIdx === -1) {
      // Fade out "Annakiliye" smoothly on Clip 9 end, then advance into NANDHANA portrait ring
      playlistCompleteRef.current = true;
      stopClipBoundAudio();
      if (onCompleteRef.current && completeTimerRef.current === null) {
        completeTimerRef.current = window.setTimeout(() => {
          completeTimerRef.current = null;
          onCompleteRef.current?.();
        }, AUDIO_FADEOUT_MS + 150);
      }
      return;
    }

    playedIndicesRef.current.add(nextIdx);
    const currSlot = activeSlotRef.current;
    const nextSlot: 'A' | 'B' = currSlot === 'A' ? 'B' : 'A';
    const nextVid = nextSlot === 'A' ? videoARef.current : videoBRef.current;
    const targetSrc = playlist[nextIdx].src;

    const startAndFlip = () => {
      if (nextVid) {
        nextVid.loop = false;
        nextVid.muted = true;
        try {
          nextVid.currentTime = 0;
        } catch {
          // Ignore seek before ready
        }
        const p = nextVid.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => undefined);
        }
      }

      setActiveSlot(nextSlot);
      activeSlotRef.current = nextSlot;

      // After 0.5s opacity crossfade, preload the next unplayed clip into the old slot
      preloadTimerRef.current = window.setTimeout(() => {
        preloadTimerRef.current = null;
        const followingIdx = findNextUnplayedIndex(playedIndicesRef.current);
        if (followingIdx !== -1) {
          const followingSrc = playlist[followingIdx].src;
          if (slotSrcRef.current[currSlot] !== followingSrc) {
            setSlotSrc((prev) => {
              const updated = { ...prev, [currSlot]: followingSrc };
              slotSrcRef.current = updated;
              return updated;
            });
          }
        }
      }, 520);
    };

    if (slotSrcRef.current[nextSlot] !== targetSrc) {
      setSlotSrc((prev) => {
        const updated = { ...prev, [nextSlot]: targetSrc };
        slotSrcRef.current = updated;
        return updated;
      });
      if (nextVid) {
        nextVid.src = targetSrc;
        nextVid.load();
      }
      startAndFlip();
    } else {
      startAndFlip();
    }
  }, [findNextUnplayedIndex, playlist, stopClipBoundAudio]);

  const handleVideoEnded = useCallback(
    (slot: 'A' | 'B') => {
      if (slot !== activeSlotRef.current) return;
      advanceToNextUnplayed();
    },
    [advanceToNextUnplayed]
  );

  // Sample active video frame onto hidden 16x9 canvas every ~500ms for ambient color blobs
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 9;
    samplerCanvasRef.current = canvas;

    const sampleColors = () => {
      const vid = getActiveVideo();
      if (!vid || !samplerCanvasRef.current) return;
      const extracted = extractDominantColors(vid, samplerCanvasRef.current);
      if (!extracted) return;

      setBlobLayers((prev) => {
        const nextKey: '0' | '1' = prev.active === '0' ? '1' : '0';
        return {
          ...prev,
          active: nextKey,
          [nextKey]: extracted,
        };
      });
    };

    const initialSample = window.setTimeout(sampleColors, 220);
    const interval = window.setInterval(sampleColors, COLOR_SAMPLE_INTERVAL_MS);

    return () => {
      window.clearTimeout(initialSample);
      window.clearInterval(interval);
    };
  }, [getActiveVideo]);

  const syncClockAndLyrics = useCallback(
    (timeSec: number) => {
      setEffectiveTime(timeSec);
      if (lyrics.length === 0) {
        setActiveIndex(-1);
        return;
      }
      let matched = -1;
      for (let i = 0; i < lyrics.length; i += 1) {
        if (timeSec >= lyrics[i].time) {
          matched = i;
        } else {
          break;
        }
      }
      setActiveIndex((prev) => (prev === matched ? prev : matched));
    },
    [lyrics]
  );

  // Real-time rAF sync against elapsed = audio.currentTime - SONG_CLIP_START + bass scaling (1.0 -> 1.08)
  useEffect(() => {
    let rafId: number | null = null;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (audioController.hasLoadedAudio()) {
        const rawTime = audioController.getCurrentTime();
        if (SONG_CLIP_END > SONG_CLIP_START && rawTime >= SONG_CLIP_END) {
          stopClipBoundAudio();
        }
        const elapsed = Math.max(0, rawTime - SONG_CLIP_START);
        syncClockAndLyrics(elapsed);
      } else {
        const maxLyricTime =
          lyrics.length > 0
            ? Math.max(DEFAULT_FALLBACK_DURATION_SEC, lyrics[lyrics.length - 1].time + 10)
            : DEFAULT_FALLBACK_DURATION_SEC;
        if (!playlistCompleteRef.current) {
          fallbackClockRef.current = Math.min(maxLyricTime, fallbackClockRef.current + dt);
        }
        syncClockAndLyrics(fallbackClockRef.current);
      }

      if (bassContainerRef.current) {
        const bass = audioController.getBassLevel();
        const scale = 1 + bass * 0.08;
        bassContainerRef.current.style.transform = `scale(${scale.toFixed(4)})`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [lyrics, stopClipBoundAudio, syncClockAndLyrics]);

  // Measure active lyric line offset to keep active line anchored at y = 380px
  const recalcTrackOffset = useCallback(() => {
    const targetIdx = activeIndex >= 0 ? activeIndex : 0;
    const activeEl = lineRefs.current[targetIdx];
    if (!activeEl) return;
    setTrackOffsetY(-activeEl.offsetTop);
  }, [activeIndex]);

  useLayoutEffect(() => {
    recalcTrackOffset();
  }, [recalcTrackOffset]);

  useEffect(() => {
    const listEl = lyricsListRef.current;
    if (!listEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => recalcTrackOffset());
    ro.observe(listEl);
    return () => ro.disconnect();
  }, [recalcTrackOffset]);

  // Click-to-seek on any lyric line (offset relative to SONG_CLIP_START)
  const seekTo = useCallback(
    (targetElapsedSec: number) => {
      const clamped = Math.max(0, targetElapsedSec);
      if (audioController.hasLoadedAudio()) {
        audioController.seek(SONG_CLIP_START + clamped);
      } else {
        fallbackClockRef.current = clamped;
      }
      syncClockAndLyrics(clamped);
    },
    [syncClockAndLyrics]
  );

  // Detect instrumental gaps > 6s for three pulsing dots
  const showInstrumentalDots = useMemo(() => {
    if (lyrics.length === 0) return false;
    if (effectiveTime < lyrics[0].time) {
      return lyrics[0].time > INSTRUMENTAL_GAP_MIN_SEC;
    }
    if (activeIndex >= 0 && activeIndex < lyrics.length - 1) {
      const curr = lyrics[activeIndex];
      const next = lyrics[activeIndex + 1];
      const gap = next.time - curr.time;
      return gap > INSTRUMENTAL_GAP_MIN_SEC && effectiveTime - curr.time > 4.2;
    }
    return false;
  }, [activeIndex, effectiveTime, lyrics]);

  return (
    <motion.section
      aria-label="Annakiliye — Uncropped Memories & Synced Lyrics"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      className="relative h-full w-full aspect-[16/9] overflow-hidden bg-[#0B0709] select-none font-apple"
      style={{
        background:
          'linear-gradient(135deg, #0B0709 0%, #141418 52%, #0B0709 100%)',
        willChange: 'opacity',
      }}
    >
      {/* Dynamic color-blob background driven by active clip frames + bass scaling (1.0 -> 1.08) */}
      <div
        ref={bassContainerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ willChange: 'transform', transformOrigin: 'center center' }}
      >
        {(['0', '1'] as const).map((layerKey) => {
          const colors = blobLayers[layerKey];
          const isLayerActive = blobLayers.active === layerKey;
          return (
            <div
              key={layerKey}
              className="absolute inset-0 transition-opacity duration-[1500ms] ease-in-out"
              style={{
                opacity: isLayerActive ? 1 : 0,
                willChange: 'opacity',
              }}
            >
              <div
                className="animate-blob-a absolute -left-[180px] -top-[220px] h-[1150px] w-[1150px] rounded-full blur-[120px]"
                style={{
                  background: `radial-gradient(circle, ${colors[0]} 0%, transparent 70%)`,
                  willChange: 'transform',
                }}
              />
              <div
                className="animate-blob-b absolute right-[-220px] -top-[160px] h-[1150px] w-[1150px] rounded-full blur-[120px]"
                style={{
                  background: `radial-gradient(circle, ${colors[1]} 0%, transparent 70%)`,
                  willChange: 'transform',
                }}
              />
              <div
                className="animate-blob-c absolute -bottom-[260px] left-[160px] h-[1150px] w-[1150px] rounded-full blur-[120px]"
                style={{
                  background: `radial-gradient(circle, ${colors[2]} 0%, transparent 70%)`,
                  willChange: 'transform',
                }}
              />
              <div
                className="animate-blob-d absolute -bottom-[200px] right-[80px] h-[1150px] w-[1150px] rounded-full blur-[120px]"
                style={{
                  background: `radial-gradient(circle, ${colors[3]} 0%, transparent 70%)`,
                  willChange: 'transform',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Subtle contrast vignette & outer-edge framing for crisp lyric legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            'radial-gradient(ellipse 92% 88% at 52% 48%, transparent 38%, rgba(11, 7, 9, 0.56) 100%), linear-gradient(90deg, rgba(11, 7, 9, 0.58) 0%, rgba(11, 7, 9, 0.28) 46%, rgba(11, 7, 9, 0.16) 100%)',
        }}
      />

      {/* Subtle 4% film grain overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] opacity-[0.04]"
        style={{
          backgroundImage: `url("${FILM_GRAIN_SVG}")`,
          backgroundRepeat: 'repeat',
        }}
      />

      {/* ==================================================================== */}
      {/* LEFT AREA: FULL UNCROPPED 9-CLIP VISUALS (NO PLAYER BOX OR CONTROLS) */}
      {/* left: 110px; top: 150px; max-width: 760px; max-height: 780px;        */}
      {/* ==================================================================== */}
      <div
        className="absolute z-10 flex flex-col items-center justify-center"
        style={{
          left: '110px',
          top: '150px',
          width: '760px',
          height: '780px',
        }}
      >
        {/* Single-cell transparent stack so both clips center naturally with zero box/cropping */}
        <div
          className="grid place-items-center"
          style={{
            maxWidth: '760px',
            maxHeight: '720px',
          }}
        >
          <video
            ref={videoARef}
            src={slotSrc.A || undefined}
            muted
            playsInline
            autoPlay
            loop={false}
            preload="auto"
            onEnded={() => handleVideoEnded('A')}
            className="pointer-events-none select-none transition-opacity duration-500 ease-out"
            style={{
              gridArea: '1 / 1',
              width: 'auto',
              height: 'auto',
              maxWidth: '760px',
              maxHeight: '720px',
              objectFit: 'contain',
              borderRadius: '14px',
              opacity: activeSlot === 'A' ? 1 : 0,
              boxShadow: '0 26px 70px rgba(0, 0, 0, 0.55)',
              willChange: 'opacity',
            }}
          />
          <video
            ref={videoBRef}
            src={slotSrc.B || undefined}
            muted
            playsInline
            loop={false}
            preload="auto"
            onEnded={() => handleVideoEnded('B')}
            className="pointer-events-none select-none transition-opacity duration-500 ease-out"
            style={{
              gridArea: '1 / 1',
              width: 'auto',
              height: 'auto',
              maxWidth: '760px',
              maxHeight: '720px',
              objectFit: 'contain',
              borderRadius: '14px',
              opacity: activeSlot === 'B' ? 1 : 0,
              boxShadow: '0 26px 70px rgba(0, 0, 0, 0.55)',
              willChange: 'opacity',
            }}
          />
        </div>

        {/* Clean bold title "Annakiliye" + artist credit */}
        <h1
          className="mt-5 m-0 text-center font-bold tracking-tight text-white"
          style={{
            fontSize: '40px',
            lineHeight: 1.15,
            letterSpacing: '-0.02em',
            textShadow: '0 2px 22px rgba(0, 0, 0, 0.55)',
          }}
        >
          {LOVE_STORY.soundtrack.title}
        </h1>
        <p
          className="mt-1 m-0 text-center font-medium text-white/70"
          style={{
            fontSize: '22px',
            lineHeight: 1.25,
            letterSpacing: '-0.01em',
            textShadow: '0 2px 16px rgba(0, 0, 0, 0.55)',
          }}
        >
          {LOVE_STORY.soundtrack.artist}
        </p>
      </div>

      {/* ==================================================================== */}
      {/* RIGHT AREA: REAL-TIME SYNCED LYRICS (left: 980px; width: 860px)      */}
      {/* ==================================================================== */}
      <div
        className="lyrics-fade-mask absolute top-0 z-10 overflow-hidden"
        style={{
          left: '980px',
          width: '860px',
          height: '1080px',
        }}
      >
        {/* Three pulsing dots for instrumental gaps > 6s */}
        <AnimatePresence>
          {showInstrumentalDots && (
            <motion.div
              key="instrumental-dots"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.45 }}
              className="pointer-events-none absolute left-0 flex items-center gap-3.5"
              style={{
                top: activeIndex < 0 ? '395px' : '295px',
                willChange: 'transform, opacity',
              }}
            >
              {[0, 1, 2].map((dotIdx) => (
                <motion.span
                  key={dotIdx}
                  animate={{
                    opacity: [0.32, 1, 0.32],
                    scale: [0.85, 1.18, 0.85],
                  }}
                  transition={{
                    duration: 1.35,
                    delay: dotIdx * 0.22,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="h-4 w-4 rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.65)]"
                  style={{ willChange: 'transform, opacity' }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active line anchored at y = 380px; 48px line gap; 40ms per-line stagger */}
        <div
          ref={lyricsListRef}
          className="absolute inset-x-0 flex flex-col"
          style={{
            top: '380px',
            gap: '48px',
          }}
        >
          {lyrics.map((item, idx) => {
            const safeActive = activeIndex >= 0 ? activeIndex : 0;
            const distance = Math.abs(idx - safeActive);
            const isActive = idx === activeIndex;
            const isRight = item.side === 'right';

            const opacity = isActive
              ? 1
              : distance === 1
                ? 0.55
                : distance === 2
                  ? 0.3
                  : 0.15;

            const blurPx = isActive
              ? 0
              : distance === 1
                ? 0.8
                : distance === 2
                  ? 1.6
                  : 2.5;
            const scaleVal = isActive
              ? 1.03
              : distance === 1
                ? 0.94
                : distance === 2
                  ? 0.9
                  : 0.87;
            const staggerMs = Math.min(distance, 8) * 40;

            const nextTime =
              idx < lyrics.length - 1 ? lyrics[idx + 1].time : item.time + 5.5;
            const span = Math.max(1.2, nextTime - item.time);
            const lineProgress = isActive
              ? Math.max(0, Math.min(1, (effectiveTime - item.time) / span))
              : 0;
            const words = item.text.split(' ');

            return (
              <div
                key={`${item.time}-${idx}`}
                ref={(el) => {
                  lineRefs.current[idx] = el;
                }}
                onClick={() => seekTo(item.time)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') seekTo(item.time);
                }}
                className={`flex w-full cursor-pointer ${
                  isRight ? 'justify-end text-right' : 'justify-start text-left'
                }`}
                style={{
                  transform: `translate3d(0, ${trackOffsetY}px, 0) scale(${scaleVal})`,
                  transformOrigin: isRight ? 'right center' : 'left center',
                  opacity,
                  filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                  transitionProperty: 'transform, opacity',
                  transitionDuration: '600ms, 550ms',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  transitionDelay: `${staggerMs}ms`,
                  willChange: 'transform, opacity',
                }}
              >
                <p
                  className="m-0 max-w-[820px]"
                  style={{
                    fontSize: isActive ? '72px' : '56px',
                    fontWeight: isActive ? 700 : 600,
                    lineHeight: isActive ? 1.08 : 1.14,
                    letterSpacing: '-0.02em',
                    color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.9)',
                  }}
                >
                  {isActive
                    ? words.map((word, wIdx) => {
                        const wordStart = wIdx / words.length;
                        const wordEnd = (wIdx + 1) / words.length;
                        const wordFill = Math.max(
                          0,
                          Math.min(
                            100,
                            ((lineProgress - wordStart) / (wordEnd - wordStart)) * 100
                          )
                        );
                        const edgeStart = Math.max(0, wordFill - 10);
                        const edgeEnd = Math.min(100, wordFill + 10);
                        return (
                          <span
                            key={wIdx}
                            style={{
                              display: 'inline-block',
                              marginRight: wIdx < words.length - 1 ? '0.26em' : 0,
                              backgroundImage:
                                wordFill >= 100
                                  ? 'linear-gradient(90deg, #FFFFFF 0%, #FFFFFF 100%)'
                                  : wordFill <= 0
                                    ? 'linear-gradient(90deg, rgba(255, 255, 255, 0.38) 0%, rgba(255, 255, 255, 0.38) 100%)'
                                    : `linear-gradient(90deg, #FFFFFF 0%, #FFFFFF ${edgeStart.toFixed(
                                        1
                                      )}%, rgba(255, 255, 255, 0.38) ${edgeEnd.toFixed(
                                        1
                                      )}%, rgba(255, 255, 255, 0.38) 100%)`,
                              WebkitBackgroundClip: 'text',
                              backgroundClip: 'text',
                              color: 'transparent',
                            }}
                          >
                            {word}
                          </span>
                        );
                      })
                    : item.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subtle manual advance control into the Landing Gallery */}
      {onComplete && (
        <button
          type="button"
          onClick={handleAdvanceToPortraits}
          className="absolute bottom-8 right-12 z-20 cursor-pointer rounded-full border border-white/15 bg-black/25 px-5 py-2 text-[15px] font-medium tracking-[0.06em] text-white/55 uppercase backdrop-blur-md transition-[opacity,transform] duration-300 hover:text-white/95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60"
          style={{
            opacity: 0.72,
            willChange: 'opacity, transform',
          }}
          aria-label="Enter private gallery"
        >
          Continue →
        </button>
      )}
    </motion.section>
  );
};
