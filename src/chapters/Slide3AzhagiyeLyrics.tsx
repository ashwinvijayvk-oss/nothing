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
import { SONG_TIMING } from '../config/mediaPaths';
import { audioController } from '../utils/audioController';
import { PATTUMA_LYRICS, type LyricLineItem } from '../utils/lyricsParser';

// Clip-bound audio window for "Pattuma" (Anirudh Ravichander, Ananthakrrishnan)
const SONG_CLIP_START = SONG_TIMING.clipStartSec;
const SONG_CLIP_END = SONG_TIMING.clipEndSec;
const AUDIO_FADEOUT_MS = SONG_TIMING.fadeOutMs;
const LYRIC_SCROLL_MS = 120;
const LYRIC_LINE_MS = 120;
const LYRIC_NEIGHBOR_MS = 100;
const LYRIC_LEAD_MS_DEFAULT = SONG_TIMING.lyricLeadMs; // 400ms ahead of vocal
const LYRIC_SNAP_GAP_MS = 1500;
const LYRIC_SNAP_MS = 60;
const LYRIC_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

const DEFAULT_FALLBACK_DURATION_SEC = 84;
const DEFAULT_FALLBACK_START_SEC = 0.0;
const INSTRUMENTAL_GAP_MIN_SEC = 6;
const COLOR_SAMPLE_INTERVAL_MS = 500;

// Visual mood palette for "Pattuma" (warm rose-magenta, golden amber, twilight indigo, velvet coral)
const DEFAULT_BLOBS: [string, string, string, string] = [
  'rgba(218, 62, 118, 0.72)',
  'rgba(238, 152, 68, 0.66)',
  'rgba(84, 52, 168, 0.68)',
  'rgba(182, 48, 92, 0.64)',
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
  const lyrics: LyricLineItem[] = PATTUMA_LYRICS;

  const [activeSlot, setActiveSlot] = useState<'A' | 'B'>('A');
  const [slotSrc, setSlotSrc] = useState<{ A: string; B: string }>(() => ({
    A: playlist[0]?.src ?? '',
    B: playlist[1]?.src ?? '',
  }));

  const [activeIndex, setActiveIndex] = useState(-1);
  const [effectiveTime, setEffectiveTime] = useState(DEFAULT_FALLBACK_START_SEC);
  const [trackOffsetY, setTrackOffsetY] = useState(0);
  const [snapInstant, setSnapInstant] = useState(false);
  const [lyricLeadMs, setLyricLeadMs] = useState<number>(LYRIC_LEAD_MS_DEFAULT);
  const lyricLeadMsRef = useRef<number>(LYRIC_LEAD_MS_DEFAULT);
  lyricLeadMsRef.current = lyricLeadMs;
  const activeFillRef = useRef<HTMLParagraphElement | null>(null);
  const lastPulseKeyRef = useRef<number>(-1);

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

  const currentClipIndexRef = useRef(0);
  const clipWatchdogRef = useRef<number | null>(null);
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

  const clearWatchdog = useCallback(() => {
    if (clipWatchdogRef.current !== null) {
      window.clearTimeout(clipWatchdogRef.current);
      clipWatchdogRef.current = null;
    }
  }, []);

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

  // Advance strictly 1 -> 2 -> ... -> 9, holding clip 9's final frame when done (no loop)
  const advanceToNextClip = useCallback(
    (reason?: string) => {
      if (playlistCompleteRef.current) return;
      clearWatchdog();
      if (preloadTimerRef.current !== null) {
        window.clearTimeout(preloadTimerRef.current);
        preloadTimerRef.current = null;
      }

      const currIdx = currentClipIndexRef.current;
      const nextIdx = currIdx + 1;

      if (reason) {
        console.warn(`[Slide3] Skipped clip ${currIdx + 1} (${reason})`);
      }

      if (nextIdx >= playlist.length) {
        // Clip 9 finished — hold its final frame paused (do NOT loop or restart)
        playlistCompleteRef.current = true;
        const currVid =
          activeSlotRef.current === 'A' ? videoARef.current : videoBRef.current;
        if (currVid) {
          currVid.loop = false;
          currVid.pause();
        }
        return;
      }

      currentClipIndexRef.current = nextIdx;
      const currSlot = activeSlotRef.current;
      const nextSlot: 'A' | 'B' = currSlot === 'A' ? 'B' : 'A';
      const nextVid = nextSlot === 'A' ? videoARef.current : videoBRef.current;
      const targetSrc = playlist[nextIdx].src;

      const armWatchdog = (vid: HTMLVideoElement | null, clipIdx: number) => {
        clearWatchdog();
        if (!vid) return;
        const schedule = () => {
          clearWatchdog();
          const dur =
            Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 10;
          clipWatchdogRef.current = window.setTimeout(() => {
            if (currentClipIndexRef.current === clipIdx && !playlistCompleteRef.current) {
              advanceToNextClip('timeout waiting for ended');
            }
          }, (dur + 1.5) * 1000);
        };
        if (vid.readyState >= 1) {
          schedule();
        } else {
          vid.addEventListener('loadedmetadata', schedule, { once: true });
          schedule();
        }
      };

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
            p.catch((err) => {
              if (currentClipIndexRef.current === nextIdx && !playlistCompleteRef.current) {
                advanceToNextClip(`play() rejected: ${String(err)}`);
              }
            });
          }
          armWatchdog(nextVid, nextIdx);
        }

        setActiveSlot(nextSlot);
        activeSlotRef.current = nextSlot;

        // After crossfade, preload clip (nextIdx + 1) into the inactive slot
        preloadTimerRef.current = window.setTimeout(() => {
          preloadTimerRef.current = null;
          const followingIdx = nextIdx + 1;
          if (followingIdx < playlist.length) {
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
    },
    [clearWatchdog, playlist]
  );

  // Start "Pattuma" audibly at SONG_CLIP_START and clip 1 ONLY on mount (never on slotSrc.A change!)
  useEffect(() => {
    currentClipIndexRef.current = 0;
    playlistCompleteRef.current = false;

    const vidA = videoARef.current;
    if (vidA && slotSrcRef.current.A) {
      vidA.loop = false;
      vidA.muted = true;
      try { vidA.currentTime = 0; } catch { /* ignore */ }
      if (!clipAudioStartedRef.current) {
        clipAudioStartedRef.current = true;
        audioFadeTriggeredRef.current = false;
        if (audioController.getVolume() < 1.0 || audioController.getSnapshot().isMuted) {
          audioController.setVolume(1.0);
        }
        audioController.playTrackFrom(
          LOVE_STORY.soundtrack.src,
          LOVE_STORY.soundtrack.title,
          SONG_CLIP_START,
          false
        );
      }
      const p = vidA.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (currentClipIndexRef.current === 0 && !playlistCompleteRef.current) {
            advanceToNextClip(`clip 1 play() rejected: ${String(err)}`);
          }
        });
      }
      // Arm watchdog for clip 1
      const armFirst = () => {
        clearWatchdog();
        const dur =
          Number.isFinite(vidA.duration) && vidA.duration > 0 ? vidA.duration : 10;
        clipWatchdogRef.current = window.setTimeout(() => {
          if (currentClipIndexRef.current === 0 && !playlistCompleteRef.current) {
            advanceToNextClip('timeout waiting for ended');
          }
        }, (dur + 1.5) * 1000);
      };
      if (vidA.readyState >= 1) {
        armFirst();
      } else {
        vidA.addEventListener('loadedmetadata', armFirst, { once: true });
        armFirst();
      }
    }

    const unlockAudiblePlayback = () => {
      if (playlistCompleteRef.current || audioFadeTriggeredRef.current) return;
      if (audioController.getSnapshot().isMuted || audioController.getVolume() < 1.0) {
        audioController.setVolume(1.0);
      }
      if (!audioController.isAudioElementPlaying()) {
        audioController.playTrackFrom(
          LOVE_STORY.soundtrack.src,
          LOVE_STORY.soundtrack.title,
          Math.max(SONG_CLIP_START, audioController.getCurrentTime() || SONG_CLIP_START),
          false
        );
      }
    };

    window.addEventListener('pointerdown', unlockAudiblePlayback, { passive: true });
    window.addEventListener('keydown', unlockAudiblePlayback);
    return () => {
      clearWatchdog();
      if (preloadTimerRef.current !== null) {
        window.clearTimeout(preloadTimerRef.current);
        preloadTimerRef.current = null;
      }
      window.removeEventListener('pointerdown', unlockAudiblePlayback);
      window.removeEventListener('keydown', unlockAudiblePlayback);
      const vA = videoARef.current;
      const vB = videoBRef.current;
      if (vA) {
        vA.pause();
        try { vA.currentTime = 0; } catch { /* ignore */ }
      }
      if (vB) {
        vB.pause();
        try { vB.currentTime = 0; } catch { /* ignore */ }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVideoEnded = useCallback(
    (slot: 'A' | 'B') => {
      if (slot !== activeSlotRef.current) return;
      advanceToNextClip();
    },
    [advanceToNextClip]
  );

  const handleVideoIssue = useCallback(
    (slot: 'A' | 'B', issue: string) => {
      if (slot !== activeSlotRef.current || playlistCompleteRef.current) return;
      advanceToNextClip(issue);
    },
    [advanceToNextClip]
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

  // Temporary live-tuning hotkeys: '[' lowers LYRIC_LEAD_MS by 50ms, ']' raises by 50ms
  useEffect(() => {
    const onTuneKey = (e: KeyboardEvent) => {
      if (e.key === '[') {
        setLyricLeadMs((prev) => {
          const next = prev - 50;
          lyricLeadMsRef.current = next;
          console.log(`[Slide3] LYRIC_LEAD_MS = ${next} ms`);
          return next;
        });
      } else if (e.key === ']') {
        setLyricLeadMs((prev) => {
          const next = prev + 50;
          lyricLeadMsRef.current = next;
          console.log(`[Slide3] LYRIC_LEAD_MS = ${next} ms`);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onTuneKey);
    return () => window.removeEventListener('keydown', onTuneKey);
  }, []);

  // Real-time rAF sync against elapsed = audio.currentTime - SONG_CLIP_START + bass scaling (1.0 -> 1.08)
  useEffect(() => {
    let rafId: number | null = null;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      let leadTimeSec = 0;
      if (audioController.isAudioElementPlaying()) {
        const rawTime = audioController.getCurrentTime();
        if (SONG_CLIP_END > SONG_CLIP_START && rawTime >= SONG_CLIP_END) {
          stopClipBoundAudio();
        }
        const elapsed = Math.max(0, rawTime - SONG_CLIP_START);
        fallbackClockRef.current = elapsed;
        leadTimeSec = elapsed + lyricLeadMsRef.current / 1000;
        syncClockAndLyrics(leadTimeSec);
      } else {
        const maxLyricTime =
          lyrics.length > 0
            ? Math.max(DEFAULT_FALLBACK_DURATION_SEC, lyrics[lyrics.length - 1].time + 10)
            : DEFAULT_FALLBACK_DURATION_SEC;
        if (!playlistCompleteRef.current) {
          fallbackClockRef.current = Math.min(maxLyricTime, fallbackClockRef.current + dt);
        }
        leadTimeSec = fallbackClockRef.current + lyricLeadMsRef.current / 1000;
        syncClockAndLyrics(leadTimeSec);
      }

      // Update --fill CSS variable every frame on active line from audio.currentTime
      if (activeFillRef.current && lyrics.length > 0) {
        let matched = -1;
        for (let i = 0; i < lyrics.length; i += 1) {
          if (leadTimeSec >= lyrics[i].time) matched = i;
          else break;
        }
        if (matched >= 0) {
          const item = lyrics[matched];
          const nextTime =
            matched < lyrics.length - 1 ? lyrics[matched + 1].time : item.time + 5.5;
          const fillEnd = Math.max(
            item.time + 0.5,
            nextTime - lyricLeadMsRef.current / 1000
          );
          const span = Math.max(0.5, fillEnd - item.time);
          const fillPct = Math.max(0, Math.min(1, (leadTimeSec - item.time) / span));
          activeFillRef.current.style.setProperty('--fill', `${(fillPct * 100).toFixed(2)}%`);
        }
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

  // Jump straight with no transition for one frame after tab visibility change or manual seek
  const triggerInstantSnap = useCallback(() => {
    setSnapInstant(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setSnapInstant(false);
      });
    });
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerInstantSnap();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [triggerInstantSnap]);

  // Click-to-seek on any lyric line (offset relative to SONG_CLIP_START)
  const seekTo = useCallback(
    (targetElapsedSec: number) => {
      const clamped = Math.max(0, targetElapsedSec);
      triggerInstantSnap();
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
      aria-label="Pattuma — Uncropped Memories & Synced Lyrics"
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
            onError={() => handleVideoIssue('A', 'error')}
            onStalled={() => handleVideoIssue('A', 'stalled')}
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
            onError={() => handleVideoIssue('B', 'error')}
            onStalled={() => handleVideoIssue('B', 'stalled')}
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

        {/* Clean bold title "Pattuma" + artist credit */}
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

        {/* Active line anchored at y = 380px; single GPU-composited translate3d on stack container */}
        <div
          ref={lyricsListRef}
          className="absolute inset-x-0 flex flex-col"
          style={{
            top: '380px',
            gap: '48px',
            transform: `translate3d(0, ${trackOffsetY}px, 0)`,
            transition: snapInstant
              ? 'none'
              : (() => {
                  const safeIdx = activeIndex >= 0 ? activeIndex : 0;
                  const prevT = safeIdx > 0 ? lyrics[safeIdx - 1].time : -Infinity;
                  const nextT =
                    safeIdx < lyrics.length - 1
                      ? lyrics[safeIdx + 1].time
                      : (lyrics[safeIdx]?.time ?? 0) + 5.5;
                  const currT = lyrics[safeIdx]?.time ?? 0;
                  const isSnap =
                    (currT - prevT) * 1000 < LYRIC_SNAP_GAP_MS ||
                    (nextT - currT) * 1000 < LYRIC_SNAP_GAP_MS;
                  const dur = isSnap ? LYRIC_SNAP_MS : LYRIC_SCROLL_MS;
                  return `transform ${dur}ms ${LYRIC_EASING}`;
                })(),
            willChange: 'transform',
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
              ? 1.02
              : distance === 1
                ? 0.8
                : distance === 2
                  ? 0.76
                  : 0.72;

            const prevTime = idx > 0 ? lyrics[idx - 1].time : -Infinity;
            const nextTime =
              idx < lyrics.length - 1 ? lyrics[idx + 1].time : item.time + 5.5;
            const gapToPrevMs = (item.time - prevTime) * 1000;
            const gapToNextMs = (nextTime - item.time) * 1000;
            const isFastCue =
              gapToPrevMs < LYRIC_SNAP_GAP_MS || gapToNextMs < LYRIC_SNAP_GAP_MS;
            // Highlight fill finishes at next cue start minus LYRIC_LEAD_MS
            const fillEnd = Math.max(
              item.time + 0.5,
              nextTime - lyricLeadMs / 1000
            );
            const span = Math.max(0.5, fillEnd - item.time);
            const lineProgress = isActive
              ? Math.max(0, Math.min(1, (effectiveTime - item.time) / span))
              : 0;
            const words = item.text.split(' ');
            const lineScaleMs = snapInstant ? 0 : isFastCue ? LYRIC_SNAP_MS : LYRIC_LINE_MS;
            const lineNeighborMs = snapInstant ? 0 : isFastCue ? LYRIC_SNAP_MS : LYRIC_NEIGHBOR_MS;
            if (isActive && lastPulseKeyRef.current !== idx) {
              lastPulseKeyRef.current = idx;
            }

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
                  transform: `scale(${scaleVal})`,
                  transformOrigin: isRight ? 'right center' : 'left center',
                  opacity,
                  filter: !isActive && blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                  transition: snapInstant
                    ? 'none'
                    : `transform ${lineScaleMs}ms ${LYRIC_EASING}, opacity ${lineNeighborMs}ms ${LYRIC_EASING}, filter ${lineNeighborMs}ms ${LYRIC_EASING}`,
                  transitionDelay: '0ms',
                  willChange: 'transform, opacity, filter',
                }}
              >
                <p
                  ref={isActive ? activeFillRef : undefined}
                  className="relative m-0 max-w-[820px]"
                  style={{
                    fontSize: '72px',
                    fontWeight: 700,
                    lineHeight: 1.08,
                    letterSpacing: '-0.02em',
                    color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.88)',
                    textShadow: isActive
                      ? '0 0 28px rgba(238, 152, 68, 0.35), 0 4px 20px rgba(0, 0, 0, 0.4)'
                      : 'none',
                    ['--fill' as string]: `${(lineProgress * 100).toFixed(2)}%`,
                  }}
                >
                  {isActive && (
                    <motion.span
                      key={`pulse-${idx}`}
                      aria-hidden="true"
                      initial={{ opacity: 0.7 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: 0.35, times: [0, 1], ease: [0.16, 1, 0.3, 1] }}
                      className="pointer-events-none absolute -inset-x-4 -inset-y-2 rounded-2xl"
                      style={{
                        background:
                          'radial-gradient(ellipse 80% 70% at 50% 50%, rgba(238, 152, 68, 0.28) 0%, transparent 72%)',
                        willChange: 'opacity',
                      }}
                    />
                  )}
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
