import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { LOVE_STORY } from '../config/loveStory';
import { audioController } from '../utils/audioController';

type IntroBeat = 'ready' | 'flying' | 'caught' | 'sealed' | 'opening' | 'open';

interface Slide1PaperPlaneProps {
  onTriggerPetals: (count?: number) => void;
  onBeginClose?: () => void;
  onContinue: () => void;
}

interface FallingTrailHeart {
  id: number;
  x: number;
  y: number;
  color: string;
  scale: number;
  swayX: number;
  fallDist: number;
  rot: number;
  duration: number;
}

const LOOP_PATH_D =
  'M 626 402 C 660 368, 725 292, 744 236 C 756 200, 736 164, 694 174 C 664 181, 644 258, 698 246 C 779 228, 930 105, 1085 182 C 1175 232, 1035 390, 774 466';

const HEART_COLORS = ['#E84A6F', '#F8A5B8', '#F3D5A5'];

const CATCH_BURST = [
  { dx: -48, dy: -46, kind: 'sparkle' as const },
  { dx: 42, dy: -52, kind: 'heart' as const },
  { dx: -66, dy: -10, kind: 'heart' as const },
  { dx: 60, dy: -16, kind: 'sparkle' as const },
  { dx: -14, dy: -70, kind: 'heart' as const },
  { dx: 22, dy: 38, kind: 'heart' as const },
  { dx: -38, dy: 32, kind: 'sparkle' as const },
  { dx: 6, dy: -42, kind: 'sparkle' as const },
  { dx: -28, dy: -22, kind: 'heart' as const },
  { dx: 44, dy: 20, kind: 'heart' as const },
  { dx: 0, dy: 46, kind: 'heart' as const },
  { dx: 28, dy: -66, kind: 'sparkle' as const },
];

const TRAIL_SPARKLE_SPECS = [
  { x: 696, y: 210, delay: 0 },
  { x: 742, y: 235, delay: 0.25 },
  { x: 865, y: 175, delay: 0.45 },
  { x: 1020, y: 158, delay: 0.7 },
  { x: 1075, y: 245, delay: 0.95 },
  { x: 925, y: 385, delay: 1.2 },
];

const LIVING_DUST_MOTES = [
  { left: '14%', top: '32%', delay: 0 },
  { left: '47%', top: '34%', delay: 0.5 },
  { left: '52%', top: '28%', delay: 1.1 },
  { left: '84%', top: '24%', delay: 0.7 },
  { left: '24%', top: '66%', delay: 1.5 },
  { left: '78%', top: '64%', delay: 1.9 },
  { left: '36%', top: '22%', delay: 0.9 },
  { left: '66%', top: '72%', delay: 1.3 },
];

const CHAPTER_ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;
const SCENE_SCALE_1080 = 1920 / 1344;
// Crossfade cleanly over the final 0.35s into the still open-letter image before trailing re-close
const CROSSFADE_TO_STILL_SEC = 7.05;
const OPEN_HOLD_TIMESTAMP_SEC = 7.4;

const SEAMLESS_STAGE_CLASS =
  'relative w-full max-w-[min(1920px,calc(100dvh*16/9))] aspect-video max-h-[100dvh] overflow-hidden bg-[#0B0709]';

const SEAMLESS_EDGE_VIGNETTE = [
  'linear-gradient(to right, #0B0709 0%, rgba(11,7,9,0.58) 4%, transparent 13%, transparent 87%, rgba(11,7,9,0.58) 96%, #0B0709 100%)',
  'linear-gradient(to bottom, #0B0709 0%, rgba(11,7,9,0.52) 4%, transparent 13%, transparent 86%, rgba(11,7,9,0.62) 95%, #0B0709 100%)',
].join(', ');

export const Slide1PaperPlane: React.FC<Slide1PaperPlaneProps> = ({
  onTriggerPetals,
  onBeginClose,
  onContinue,
}) => {
  const [beat, setBeat] = useState<IntroBeat>('ready');
  const [bgError, setBgError] = useState(false);
  const [sealedImgError, setSealedImgError] = useState(false);
  const [stillImgError, setStillImgError] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [isCrossfadingToStill, setIsCrossfadingToStill] = useState(false);
  const [capturedStillDataUrl, setCapturedStillDataUrl] = useState<string | null>(null);

  const [isClosingLetter, setIsClosingLetter] = useState(false);

  const [planeTransform, setPlaneTransform] = useState({
    x: 626,
    y: 402,
    angle: -26,
    trailProgress: 0,
  });
  const [fallingHearts, setFallingHearts] = useState<FallingTrailHeart[]>([]);

  const flightPathRef = useRef<SVGPathElement | null>(null);
  const flightRafRef = useRef<number | null>(null);
  const openMonitorRafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const heartCounterRef = useRef(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const beatRef = useRef<IntroBeat>(beat);
  beatRef.current = beat;
  const openingLockRef = useRef(false);
  const crossfadeTriggeredRef = useRef(false);

  // Preload sealed & still open letter images for zero-flash crossfades
  useEffect(() => {
    ['/images/letter-sealed.png', '/images/letter-open-still.png'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const clearAllTimers = useCallback(() => {
    if (flightRafRef.current !== null) {
      cancelAnimationFrame(flightRafRef.current);
      flightRafRef.current = null;
    }
    if (openMonitorRafRef.current !== null) {
      cancelAnimationFrame(openMonitorRafRef.current);
      openMonitorRafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const pauseAndResetVideos = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      vid.pause();
      vid.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      pauseAndResetVideos();
    };
  }, [clearAllTimers, pauseAndResetVideos]);

  const isLetterStageActive =
    beat === 'sealed' || beat === 'opening' || beat === 'open';

  const isOpenedLivingState = beat === 'opening' || beat === 'open';

  // Pause global keyboard slide navigation while the letter overlay is active
  useEffect(() => {
    if (!isLetterStageActive || isClosingLetter) return;

    const blockSlideKeys = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'Escape' ||
        e.key === ' ' ||
        e.key === 'Spacebar' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener('keydown', blockSlideKeys, { capture: true });
    return () => {
      window.removeEventListener('keydown', blockSlideKeys, { capture: true });
    };
  }, [isLetterStageActive, isClosingLetter]);

  const spawnPlaneHeart = useCallback((x: number, y: number) => {
    const idx = heartCounterRef.current++;
    const color = HEART_COLORS[idx % HEART_COLORS.length];
    const seed = ((idx * 37 + 13) % 100) / 100;
    const duration = 1.25 + seed * 0.45;
    const id = idx + 1;

    const newHeart: FallingTrailHeart = {
      id,
      x,
      y,
      color,
      scale: 0.9 + seed * 0.55,
      swayX: (idx % 2 === 0 ? 1 : -1) * (18 + seed * 28),
      fallDist: Math.max(140, 690 - y),
      rot: (idx % 2 === 0 ? 1 : -1) * (20 + seed * 30),
      duration,
    };

    setFallingHearts((prev) => [...prev.slice(-36), newHeart]);

    const removeTimer = window.setTimeout(() => {
      setFallingHearts((prev) => prev.filter((h) => h.id !== id));
    }, duration * 1000 + 80);
    timersRef.current.push(removeTimer);
  }, []);

  // Beats 1 & 2 intact
  const handleLaunchPlane = () => {
    if (beat !== 'ready') return;

    audioController.playTrack(
      LOVE_STORY.soundtrack.src,
      LOVE_STORY.soundtrack.title,
      true
    );

    const pathEl = flightPathRef.current;
    if (!pathEl) return;

    const totalLen = pathEl.getTotalLength();
    setFallingHearts([]);
    setBeat('flying');

    const durationMs = 4200;
    const startTime = performance.now();
    let lastSpawnTime = startTime - 105;

    const animateFlight = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / durationMs);
      // Gentle sinusoidal ease-in-out so the plane glides slowly through the loop
      const eased = -(Math.cos(Math.PI * rawT) - 1) / 2;

      const dist = totalLen * eased;
      const pt = pathEl.getPointAtLength(dist);
      const ptAhead = pathEl.getPointAtLength(Math.min(totalLen, dist + 3));
      const ptBehind = pathEl.getPointAtLength(Math.max(0, dist - 3));
      const angle =
        (Math.atan2(ptAhead.y - ptBehind.y, ptAhead.x - ptBehind.x) * 180) / Math.PI;

      setPlaneTransform({
        x: pt.x,
        y: pt.y,
        angle,
        trailProgress: eased,
      });

      if (now - lastSpawnTime >= 105 && rawT < 0.98) {
        lastSpawnTime = now;
        spawnPlaneHeart(pt.x, pt.y);
      }

      if (rawT < 1) {
        flightRafRef.current = requestAnimationFrame(animateFlight);
      } else {
        flightRafRef.current = null;
        setBeat('caught');
        const sealedTimer = window.setTimeout(() => {
          setBeat('sealed');
        }, 560);
        timersRef.current.push(sealedTimer);
      }
    };

    flightRafRef.current = requestAnimationFrame(animateFlight);
  };

  // Capture current open frame to an offscreen canvas as a backup if static still image errors
  const captureCanvasBackup = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth <= 0 || vid.videoHeight <= 0) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(vid, 0, 0, 1920, 1080);
      setCapturedStillDataUrl(canvas.toDataURL('image/png'));
    } catch {
      // Ignore canvas capture errors
    }
  }, []);

  // Beat 3 -> Beat 4: Crossfade to still open-letter image, pause & hide video forever
  const finishOpenTransition = useCallback(() => {
    if (beatRef.current !== 'opening') return;

    if (openMonitorRafRef.current !== null) {
      cancelAnimationFrame(openMonitorRafRef.current);
      openMonitorRafRef.current = null;
    }

    if (!crossfadeTriggeredRef.current) {
      crossfadeTriggeredRef.current = true;
      captureCanvasBackup();
      setIsCrossfadingToStill(true);
    }

    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
      } catch {
        // Ignore pause error
      }
    }

    setBeat('open');
  }, [captureCanvasBackup]);

  // Monitor video playback for smooth 0.35s crossfade into the still image at 7.05s -> 7.4s
  useEffect(() => {
    if (beat !== 'opening' || videoError) {
      if (openMonitorRafRef.current !== null) {
        cancelAnimationFrame(openMonitorRafRef.current);
        openMonitorRafRef.current = null;
      }
      return;
    }

    const checkFrame = () => {
      const vid = videoRef.current;
      if (vid) {
        if (!crossfadeTriggeredRef.current && vid.currentTime >= CROSSFADE_TO_STILL_SEC) {
          crossfadeTriggeredRef.current = true;
          captureCanvasBackup();
          setIsCrossfadingToStill(true);
        }
        if (vid.currentTime >= OPEN_HOLD_TIMESTAMP_SEC) {
          finishOpenTransition();
          return;
        }
      }
      openMonitorRafRef.current = requestAnimationFrame(checkFrame);
    };

    openMonitorRafRef.current = requestAnimationFrame(checkFrame);
    return () => {
      if (openMonitorRafRef.current !== null) {
        cancelAnimationFrame(openMonitorRafRef.current);
        openMonitorRafRef.current = null;
      }
    };
  }, [beat, videoError, captureCanvasBackup, finishOpenTransition]);

  const handleTapSealedEnvelope = () => {
    if (beatRef.current !== 'sealed' || openingLockRef.current) return;
    openingLockRef.current = true;
    crossfadeTriggeredRef.current = false;

    const snap = audioController.getSnapshot();
    if (!snap.isPlaying) {
      audioController.playTrack(
        LOVE_STORY.soundtrack.src,
        LOVE_STORY.soundtrack.title,
        true
      );
    }

    setIsClosingLetter(false);
    setIsCrossfadingToStill(false);

    if (videoError || !videoRef.current) {
      setIsCrossfadingToStill(true);
      setBeat('open');
      return;
    }

    setBeat('opening');

    const vid = videoRef.current;

    try {
      vid.muted = true;
      vid.currentTime = 0;

      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setVideoError(true);
          setIsCrossfadingToStill(true);
          setBeat('open');
        });
      }
    } catch {
      setVideoError(true);
      setIsCrossfadingToStill(true);
      setBeat('open');
    }
  };

  // Switch cleanly to still open-letter image if native ended fires
  const handleVideoEnded = () => {
    finishOpenTransition();
  };

  const handleVideoTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const t = e.currentTarget.currentTime;
    if (beatRef.current !== 'opening') return;

    if (!crossfadeTriggeredRef.current && t >= CROSSFADE_TO_STILL_SEC) {
      crossfadeTriggeredRef.current = true;
      captureCanvasBackup();
      setIsCrossfadingToStill(true);
    }
    if (t >= OPEN_HOLD_TIMESTAMP_SEC) {
      finishOpenTransition();
    }
  };

  const handleVideoError = () => {
    setVideoError(true);
    if (beatRef.current === 'opening') {
      setIsCrossfadingToStill(true);
      setBeat('open');
    }
  };

  // Explicit Close only: 450ms fade out with petal sweep, cleanup & advance
  const handleCloseLetter = () => {
    if (isClosingLetter) return;
    setIsClosingLetter(true);
    onTriggerPetals(24);
    onBeginClose?.();

    const closeTimer = window.setTimeout(() => {
      clearAllTimers();
      pauseAndResetVideos();
      openingLockRef.current = false;
      crossfadeTriggeredRef.current = false;
      onContinue();
    }, 450);
    timersRef.current.push(closeTimer);
  };

  const isBgDimmed = beat === 'caught' || isLetterStageActive;

  return (
    <section className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-[#0B0709] select-none">
      {/* ================================================================ */}
      {/* BEATS 1 & 2: 1920x1080 WIDESCREEN SCENE & PAPER PLANE FLIGHT     */}
      {/* ================================================================ */}
      <div
        className="pointer-events-none fixed inset-0 flex items-center justify-center bg-[#0B0709] transition-[filter] duration-500 ease-out"
        style={{
          filter: isBgDimmed ? 'brightness(0.4) blur(4px)' : 'brightness(1) blur(0px)',
        }}
      >
        <div
          className={SEAMLESS_STAGE_CLASS}
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
            maskImage:
              'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
          }}
        >
          <svg
            viewBox="0 0 1920 1080"
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full"
            role="img"
            aria-label="Romantic dark candlelight anime scene of Ashwin sending a glowing paper plane to Angel Nandhu"
          >
            <defs>
              <radialGradient id="amberCornerFlicker" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F5B864" stopOpacity="0.46" />
                <stop offset="50%" stopColor="#D48A42" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#0B0709" stopOpacity="0" />
              </radialGradient>

              <radialGradient id="angelHaloAura" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFF7F2" stopOpacity="0.28" />
                <stop offset="50%" stopColor="#F3D5A5" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#0B0709" stopOpacity="0" />
              </radialGradient>

              <linearGradient id="stardustTrailGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#F3D5A5" stopOpacity="0.32" />
                <stop offset="55%" stopColor="#F7DC94" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#FFF7F2" stopOpacity="0.98" />
              </linearGradient>

              <filter id="stardustGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <rect x="0" y="0" width="1920" height="1080" fill="#0B0709" />

            <g transform={`scale(${SCENE_SCALE_1080})`}>
              {!bgError && (
                <image
                  href="/images/slide1-bg.png"
                  x="0"
                  y="0"
                  width="1344"
                  height="756"
                  preserveAspectRatio="none"
                  onError={() => setBgError(true)}
                />
              )}

          <motion.circle
            cx="148"
            cy="676"
            r="175"
            fill="url(#amberCornerFlicker)"
            animate={{ opacity: [0.45, 0.8, 0.55, 0.78, 0.45] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.circle
            cx="1192"
            cy="680"
            r="175"
            fill="url(#amberCornerFlicker)"
            animate={{ opacity: [0.55, 0.78, 0.45, 0.8, 0.55] }}
            transition={{ duration: 3.8, delay: 0.4, repeat: Infinity, ease: 'easeInOut' }}
          />

          <motion.circle
            cx="1008"
            cy="356"
            r="225"
            fill="url(#angelHaloAura)"
            animate={{ opacity: [0.42, 0.88, 0.42], scale: [0.97, 1.04, 0.97] }}
            transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '1008px 356px' }}
          />

          <path ref={flightPathRef} d={LOOP_PATH_D} fill="none" stroke="none" />

          <path
            d={LOOP_PATH_D}
            fill="none"
            stroke="rgba(243, 213, 165, 0.16)"
            strokeWidth="2.2"
            strokeDasharray="6 10"
          />

          {beat !== 'ready' && (
            <motion.path
              d={LOOP_PATH_D}
              fill="none"
              stroke="url(#stardustTrailGrad)"
              strokeWidth="3.6"
              strokeLinecap="round"
              filter="url(#stardustGlow)"
              initial={{ pathLength: 0, opacity: 0.95 }}
              animate={{
                pathLength: beat === 'flying' ? planeTransform.trailProgress : 1,
                opacity: beat === 'flying' ? 0.95 : 0.36,
              }}
              transition={{ duration: 0.06, ease: 'linear' }}
            />
          )}

          {beat !== 'ready' &&
            TRAIL_SPARKLE_SPECS.map((sp, i) => (
              <motion.circle
                key={i}
                cx={sp.x}
                cy={sp.y}
                r={2.8}
                fill="#FFF7F2"
                filter="url(#stardustGlow)"
                animate={{ opacity: [0, 0.95, 0.25, 0.9, 0], scale: [0.6, 1.35, 0.8] }}
                transition={{
                  duration: 1.9,
                  delay: sp.delay * 0.65,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            ))}

          {fallingHearts.map((heart) => (
            <motion.g
              key={heart.id}
              initial={{
                x: heart.x,
                y: heart.y,
                scale: heart.scale,
                rotate: 0,
                opacity: 0.96,
              }}
              animate={{
                x: [heart.x, heart.x + heart.swayX, heart.x - heart.swayX * 0.45],
                y: [heart.y, heart.y + heart.fallDist],
                rotate: [0, heart.rot],
                scale: [heart.scale, heart.scale * 0.92, heart.scale * 0.7],
                opacity: [0.96, 0.85, 0],
              }}
              transition={{
                duration: heart.duration,
                ease: [0.32, 0.08, 0.45, 1],
                opacity: { duration: heart.duration, times: [0, 0.55, 1] },
              }}
              style={{ willChange: 'transform, opacity' }}
            >
              <path
                d="M 0 7 C 0 7 -7.5 1.8 -7.5 -2.5 C -7.5 -5.1 -5.4 -7 -3.2 -7 C -1.6 -7 -0.4 -5.9 0 -4.6 C 0.4 -5.9 1.6 -7 3.2 -7 C 5.4 -7 7.5 -5.1 7.5 -2.5 C 7.5 1.8 0 7 0 7 Z"
                fill={heart.color}
                filter="url(#stardustGlow)"
              />
            </motion.g>
          ))}

          <AnimatePresence>
            {beat === 'caught' && (
              <g transform="translate(774 466)">
                {CATCH_BURST.map((item, idx) => (
                  <motion.g
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                    animate={{ x: item.dx, y: item.dy, scale: 1.4, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.75, ease: 'easeOut' }}
                  >
                    {item.kind === 'sparkle' ? (
                      <circle cx={0} cy={0} r={4.2} fill="#F3D5A5" filter="url(#stardustGlow)" />
                    ) : (
                      <path
                        d="M 0 6 C 0 6 -6 1.5 -6 -2.2 C -6 -4.4 -4.3 -6 -2.6 -6 C -1.3 -6 -0.3 -5 0 -4 C 0.3 -5 1.3 -6 2.6 -6 C 4.3 -6 6 -4.4 6 -2.2 C 6 1.5 0 6 0 6 Z"
                        fill="#E84A6F"
                        filter="url(#stardustGlow)"
                      />
                    )}
                  </motion.g>
                ))}
              </g>
            )}
          </AnimatePresence>

          {(beat === 'ready' || beat === 'flying' || beat === 'caught') && (
            <g
              transform={`translate(${planeTransform.x} ${planeTransform.y}) rotate(${planeTransform.angle})`}
              onClick={beat === 'ready' ? handleLaunchPlane : undefined}
              style={{ pointerEvents: beat === 'ready' ? 'auto' : 'none' }}
              className={beat === 'ready' ? 'cursor-pointer' : undefined}
            >
              <motion.g
                animate={beat === 'ready' ? { y: [-6, 6, -6] } : { y: 0 }}
                transition={
                  beat === 'ready'
                    ? { duration: 2.3, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.2 }
                }
              >
                {beat === 'ready' && <circle r="54" fill="transparent" />}

                <g filter="url(#stardustGlow)" transform="scale(1.38)">
                  <polygon
                    points="-22,-13 26,0 -13,-2"
                    fill="#FFF9F5"
                    stroke="rgba(243, 213, 165, 0.78)"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points="-13,-2 26,0 -9,8"
                    fill="#E7DDD4"
                    stroke="rgba(160, 140, 130, 0.38)"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                  <polygon
                    points="-13,-2 26,0 -20,15"
                    fill="#F5ECE4"
                    stroke="rgba(243, 213, 165, 0.68)"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  </g>
                </motion.g>
              </g>
            )}
            </g>
          </svg>

          {/* Smooth 4-edge blend so the 1920x1080 background merges organically into #0B0709 */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: SEAMLESS_EDGE_VIGNETTE }}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Soft top/bottom obsidian edge feathering for Beats 1–2 */}
      <div
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          background:
            'linear-gradient(to bottom, rgba(11,7,9,0.58) 0%, transparent 18%, transparent 80%, rgba(11,7,9,0.72) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Top Center Eyebrow & Heading (visible during Beats 1 & 2) */}
      <AnimatePresence>
        {!isLetterStageActive && (
          <motion.header
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: beat === 'caught' ? 0.45 : 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.45 }}
            className="relative z-20 pt-6 sm:pt-9 px-4 flex flex-col items-center text-center"
          >
            <div
              className="mb-3 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[10.5px] sm:text-xs font-semibold tracking-[0.22em] text-[#F3D5A5] uppercase shadow-sm"
              style={{
                background: 'rgba(20, 12, 16, 0.55)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(243, 213, 165, 0.3)',
              }}
            >
              <span>✦ {LOVE_STORY.slide1.eyebrow} ✦</span>
            </div>

            <h1
              className="font-display italic text-2xl sm:text-4xl md:text-[42px] font-medium text-[#FFF7F2] leading-tight"
              style={{
                textShadow:
                  '0 2px 24px rgba(243, 213, 165, 0.35), 0 4px 16px rgba(0, 0, 0, 0.75)',
              }}
            >
              A little note for my angel, {LOVE_STORY.nickname} ♡
            </h1>
          </motion.header>
        )}
      </AnimatePresence>

      {/* ================================================================ */}
      {/* BEAT 3 & BEAT 4: 1920x1080 SEAMLESS STAGE -> STILL OPEN LETTER   */}
      {/* ================================================================ */}
      <AnimatePresence>
        {isLetterStageActive && (
          <motion.div
            key="fullscreen-living-letter"
            initial={{ opacity: 0 }}
            animate={{ opacity: isClosingLetter ? 0 : 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: isClosingLetter ? 0.45 : 0.55, ease: 'easeInOut' }}
            onClick={beat === 'sealed' ? handleTapSealedEnvelope : undefined}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className={`fixed inset-0 z-40 flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#0B0709] ${
              beat === 'sealed' ? 'cursor-pointer' : ''
            }`}
            style={{ willChange: 'opacity' }}
          >
            {/* 1920x1080 widescreen stage melted invisibly into #0B0709 on all 4 edges */}
            <div
              className={SEAMLESS_STAGE_CLASS}
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
                maskImage:
                  'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
              }}
            >
              {/* Preloaded Opening Video (plays ONCE on tap, pauses & hides on transition end) */}
              {!videoError && (
                <video
                  ref={videoRef}
                  src="/videos/letter-open-transition.mp4"
                  preload="auto"
                  muted
                  playsInline
                  loop={false}
                  onTimeUpdate={handleVideoTimeUpdate}
                  onEnded={handleVideoEnded}
                  onError={handleVideoError}
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-[350ms] ${
                    beat === 'opening' ? 'opacity-100 z-[2]' : 'opacity-0 z-[1]'
                  }`}
                />
              )}

              {/* Crisp Still Open-Letter Image (crossfades in over final 0.35s, stays still until Close) */}
              {isOpenedLivingState && !stillImgError && (
                <img
                  src="/images/letter-open-still.png"
                  alt="For My Angel, Nandhu — Happy 19th Birthday"
                  draggable={false}
                  onError={() => setStillImgError(true)}
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none transition-opacity duration-[350ms] ease-out z-[3] ${
                    beat === 'open' || isCrossfadingToStill ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              )}

              {/* Canvas-captured still frame backup if static image file fails */}
              {isOpenedLivingState && stillImgError && capturedStillDataUrl && (
                <img
                  src={capturedStillDataUrl}
                  alt="For My Angel, Nandhu — Happy 19th Birthday"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none z-[3]"
                />
              )}

              {/* Clean dark-candlelight cream stationery fallback ONLY if both still image and video fail */}
              {isOpenedLivingState && stillImgError && !capturedStillDataUrl && (
                <div className="pointer-events-none absolute inset-0 z-[3] flex items-center justify-center p-5 sm:p-10 bg-[radial-gradient(circle_at_50%_42%,rgba(212,138,66,0.22)_0%,rgba(42,20,16,0.6)_42%,#0B0709_85%)]">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    className="relative w-full max-w-2xl rounded-2xl border border-[#D48A42]/35 px-7 py-10 sm:px-12 sm:py-14 text-center shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
                    style={{
                      background:
                        'linear-gradient(155deg, #FBF3E4 0%, #F4E3C9 55%, #EAD3B2 100%)',
                    }}
                  >
                    <div className="pointer-events-none absolute inset-3 rounded-xl border border-[#9E7B4F]/35" />
                    <p className="font-hand text-xl sm:text-2xl text-[#6A452C] mb-2">
                      For My Angel, {LOVE_STORY.nickname} ♡
                    </p>
                    <h2 className="font-display italic text-3xl sm:text-5xl font-semibold text-[#56331C] mb-4">
                      Happy 19th Birthday
                    </h2>
                    <p className="font-hand text-xl sm:text-2xl text-[#6E4930]">
                      A little universe made just for you... 💋
                    </p>
                  </motion.div>
                </div>
              )}

              {/* Beat 3: Sealed Envelope — watermark-free 1920x1080, pointer-events-none & opacity-0 on tap */}
              {!sealedImgError && (
                <img
                  src="/images/letter-sealed.png"
                  alt="For My Angel, Nandhu — Tap to open Ashwin's letter"
                  draggable={false}
                  onError={() => setSealedImgError(true)}
                  className={`absolute inset-0 h-full w-full object-cover object-center select-none transition-opacity duration-200 z-[4] ${
                    beat === 'sealed'
                      ? 'opacity-100 pointer-events-auto'
                      : 'opacity-0 pointer-events-none'
                  }`}
                />
              )}

              {/* Seamless 4-edge #0B0709 vignette + bottom-right corner mask during video playback */}
              <div
                className="pointer-events-none absolute inset-0 z-[5]"
                style={{
                  background:
                    beat === 'opening'
                      ? `radial-gradient(ellipse 13% 17% at 93% 88%, #0B0709 0%, rgba(11,7,9,0.95) 50%, rgba(11,7,9,0.5) 78%, transparent 100%), ${SEAMLESS_EDGE_VIGNETTE}`
                      : SEAMLESS_EDGE_VIGNETTE,
                }}
                aria-hidden="true"
              />

              {/* Breathing golden glow pulsing gently behind the crimson wax heart seal in Beat 3 */}
              {beat === 'sealed' && (
                <motion.div
                  animate={{ opacity: [0.35, 0.85, 0.35], scale: [0.9, 1.15, 0.9] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2 z-[6] w-[11%] aspect-square rounded-full blur-2xl"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(243, 213, 165, 0.65) 0%, rgba(232, 74, 111, 0.28) 55%, transparent 78%)',
                    willChange: 'transform, opacity',
                  }}
                />
              )}
            </div>

            {/* Tap prompt under sealed envelope in Beat 3 */}
            {beat === 'sealed' && (
              <div className="pointer-events-none fixed inset-x-0 bottom-8 sm:bottom-12 z-[6] flex justify-center px-4">
                <motion.p
                  animate={{ opacity: [0.72, 1, 0.72] }}
                  transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                  className="rounded-full border border-[#F3D5A5]/28 bg-[#140C10]/70 backdrop-blur-md px-5 py-2 text-xs sm:text-sm font-semibold tracking-wide text-[#F3D5A5] shadow-lg"
                >
                  Tap to open {LOVE_STORY.senderName}&apos;s letter ♡
                </motion.p>
              </div>
            )}

            {/* Beat 4 Living Ambience (until closed): warm-amber edge halos + drifting golden dust motes */}
            {isOpenedLivingState && (
              <div className="pointer-events-none fixed inset-0 z-50">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0.24, 0.52, 0.28, 0.48, 0.24] }}
                  transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 8% 48%, rgba(212, 138, 66, 0.28) 0%, transparent 34%), radial-gradient(circle at 92% 36%, rgba(212, 138, 66, 0.28) 0%, transparent 34%)',
                    willChange: 'opacity',
                  }}
                />

                {LIVING_DUST_MOTES.map((mote, i) => (
                  <motion.div
                    key={i}
                    animate={{
                      y: [10, -32],
                      x: [0, i % 2 === 0 ? 8 : -8, 0],
                      opacity: [0, 0.85, 0],
                      scale: [0.6, 1.15, 0.75],
                    }}
                    transition={{
                      duration: 3.2,
                      delay: mote.delay,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    style={{
                      position: 'absolute',
                      left: mote.left,
                      top: mote.top,
                      willChange: 'transform, opacity',
                    }}
                  >
                    <div className="h-1.5 w-1.5 rounded-full bg-[#F3D5A5] shadow-[0_0_10px_#F3D5A5]" />
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================ */}
      {/* EXPLICIT CLOSE CONTROLS ONLY (z-[60], appear after 'open')       */}
      {/* ================================================================ */}
      <AnimatePresence>
        {beat === 'open' && !isClosingLetter && (
          <div
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            {/* Top-Right Minimal Circular Smoked-Glass Close Button */}
            <motion.button
              type="button"
              onClick={handleCloseLetter}
              aria-label="Close letter"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              transition={{ duration: 0.4 }}
              className="fixed top-4 right-4 sm:top-6 sm:right-6 z-[60] flex h-10 w-10 items-center justify-center rounded-full text-[#FFF7F2] shadow-lg cursor-pointer"
              style={{
                background: 'rgba(20, 12, 16, 0.64)',
                backdropFilter: 'blur(18px)',
                WebkitBackdropFilter: 'blur(18px)',
                border: '1px solid rgba(243, 213, 165, 0.35)',
              }}
            >
              <X size={18} />
            </motion.button>

            {/* Bottom-Center Glowing Champagne-Gold Smoked-Glass Pill */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-5 sm:bottom-8 inset-x-0 z-[60] flex justify-center px-4"
            >
              <button
                type="button"
                onClick={handleCloseLetter}
                className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs sm:text-sm font-semibold text-[#FFF7F2] transition hover:scale-[1.03] active:scale-95 cursor-pointer"
                style={{
                  background: 'rgba(24, 14, 18, 0.72)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: '1px solid rgba(243, 213, 165, 0.58)',
                  boxShadow:
                    '0 0 30px rgba(243, 213, 165, 0.25), 0 14px 36px rgba(0, 0, 0, 0.7)',
                }}
              >
                <span>Close Letter &amp; Continue</span>
                <ArrowRight size={15} className="text-[#F3D5A5]" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Center CTA & Roman Numeral Indicator (Beats 1 & 2) */}
      {!isLetterStageActive && (
        <footer className="relative z-20 pb-5 sm:pb-8 px-4 flex flex-col items-center gap-3">
          <div className="min-h-[3.1rem] flex items-center justify-center">
            {beat === 'ready' && (
              <motion.button
                type="button"
                onClick={handleLaunchPlane}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.04, y: -1 }}
                whileTap={{ scale: 0.96 }}
                className="inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm sm:text-[15px] font-semibold text-[#FFF7F2] transition cursor-pointer"
                style={{
                  background: 'rgba(28, 17, 14, 0.62)',
                  backdropFilter: 'blur(18px)',
                  WebkitBackdropFilter: 'blur(18px)',
                  border: '1px solid rgba(243, 213, 165, 0.55)',
                  boxShadow:
                    '0 0 28px rgba(243, 213, 165, 0.22), 0 14px 36px rgba(0, 0, 0, 0.55)',
                }}
              >
                <span>Throw the Paper Plane ✈️</span>
              </motion.button>
            )}

            {beat === 'flying' && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.9 }}
                className="text-xs sm:text-sm italic font-display text-[#F3D5A5]"
                style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
              >
                Sending a birthday wish across the candlelight sky...
              </motion.p>
            )}
          </div>

          <div
            aria-label="Chapter progress indicator"
            className="flex items-center gap-2 text-[11px] sm:text-xs font-display tracking-widest"
          >
            {CHAPTER_ROMANS.map((roman, idx) => (
              <React.Fragment key={roman}>
                {idx > 0 && <span className="text-[#FFF7F2]/30">·</span>}
                <span
                  className={
                    idx === 0
                      ? 'font-semibold text-[#F3D5A5]'
                      : 'text-[#FFF7F2]/40'
                  }
                  style={
                    idx === 0
                      ? { textShadow: '0 0 12px rgba(243, 213, 165, 0.8)' }
                      : undefined
                  }
                >
                  {roman}
                </span>
              </React.Fragment>
            ))}
          </div>
        </footer>
      )}
    </section>
  );
};
