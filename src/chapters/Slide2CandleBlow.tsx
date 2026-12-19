import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LOVE_STORY } from '../config/loveStory';

interface Slide2CandleBlowProps {
  onTriggerPetals: (count?: number) => void;
  onContinue: () => void;
}

interface CandleSpec {
  id: string;
  xPct: number;
  yPct: number;
  extinguishAt: number;
  scale: number;
  phase: number;
}

interface BreathWispSpec {
  id: number;
  dx: number;
  dy: number;
  duration: number;
  delay: number;
  scale: number;
}

// Calibrated directly to the candle wicks in /images/cake-blow-cut-scene.png (1920x1080)
const CAKE_CANDLES: CandleSpec[] = [
  {
    id: 'center-taper',
    xPct: 49.74,
    yPct: 58.89,
    extinguishAt: 45,
    scale: 0.92,
    phase: 0.4,
  },
  {
    id: 'num-1',
    xPct: 49.01,
    yPct: 62.41,
    extinguishAt: 75,
    scale: 1.24,
    phase: 1.6,
  },
  {
    id: 'num-9',
    xPct: 51.04,
    yPct: 61.85,
    extinguishAt: 100,
    scale: 1.28,
    phase: 2.7,
  },
];

// Breath stream from Nandhu's pout (1094, 516) down-left toward the 19 candles (~955, 650)
const BREATH_WISPS: BreathWispSpec[] = [
  { id: 0, dx: -145, dy: 126, duration: 0.85, delay: 0, scale: 1.0 },
  { id: 1, dx: -165, dy: 142, duration: 0.92, delay: 0.17, scale: 1.12 },
  { id: 2, dx: -132, dy: 112, duration: 0.8, delay: 0.34, scale: 0.9 },
  { id: 3, dx: -158, dy: 134, duration: 0.88, delay: 0.51, scale: 1.05 },
  { id: 4, dx: -175, dy: 148, duration: 0.96, delay: 0.68, scale: 1.18 },
];

const CELEBRATION_SPARKLES = [
  { dx: -110, dy: -85, delay: 0, size: 7 },
  { dx: -68, dy: -125, delay: 0.08, size: 9 },
  { dx: -24, dy: -145, delay: 0.14, size: 6 },
  { dx: 18, dy: -140, delay: 0.05, size: 8 },
  { dx: 64, dy: -120, delay: 0.12, size: 9 },
  { dx: 108, dy: -80, delay: 0.18, size: 7 },
  { dx: -138, dy: -32, delay: 0.1, size: 6 },
  { dx: 136, dy: -28, delay: 0.15, size: 6 },
  { dx: -85, dy: -55, delay: 0.22, size: 5 },
  { dx: 88, dy: -52, delay: 0.24, size: 5 },
  { dx: 0, dy: -165, delay: 0.2, size: 8 },
  { dx: -44, dy: -96, delay: 0.26, size: 6 },
  { dx: 46, dy: -92, delay: 0.28, size: 6 },
];

const CHAPTER_ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;
const BLOW_FILL_DURATION_SEC = 2.2;
const EARLY_RELEASE_DECAY_PER_SEC = 14;

const SEAMLESS_STAGE_CLASS =
  'relative h-full w-full overflow-hidden bg-[#0B0709]';

const SEAMLESS_EDGE_VIGNETTE = [
  'linear-gradient(to right, #0B0709 0%, rgba(11,7,9,0.58) 4%, transparent 13%, transparent 87%, rgba(11,7,9,0.58) 96%, #0B0709 100%)',
  'linear-gradient(to bottom, #0B0709 0%, rgba(11,7,9,0.52) 4%, transparent 13%, transparent 86%, rgba(11,7,9,0.62) 95%, #0B0709 100%)',
].join(', ');

function getCheckpointFloor(extinguishedIds: Set<string>): number {
  let floor = 0;
  for (const candle of CAKE_CANDLES) {
    if (extinguishedIds.has(candle.id) && candle.extinguishAt > floor) {
      floor = candle.extinguishAt;
    }
  }
  return floor >= 100 ? 100 : floor;
}

export const Slide2CandleBlow: React.FC<Slide2CandleBlowProps> = ({
  onTriggerPetals,
  onContinue,
}) => {
  const [bgError, setBgError] = useState(false);
  const [isBlowing, setIsBlowing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [extinguishedIds, setExtinguishedIds] = useState<string[]>([]);
  const [smokeMap, setSmokeMap] = useState<Record<string, number>>({});
  const [isCompleted, setIsCompleted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  const isBlowingRef = useRef(false);
  const progressRef = useRef(0);
  const extinguishedSetRef = useRef<Set<string>>(new Set());
  const completedRef = useRef(false);
  const continueTriggeredRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  // Per-candle DOM refs for zero-GC 60fps wind flutter & upright spring bounce
  const flameRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const flameGlowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const tiltRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const img = new Image();
    img.src = './images/cake-blow-cut-scene.png';
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const triggerSmokeForCandles = useCallback((ids: string[], nowStamp: number) => {
    if (ids.length === 0) return;
    setSmokeMap((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        next[id] = nowStamp;
      });
      return next;
    });

    const clearTimer = window.setTimeout(() => {
      setSmokeMap((prev) => {
        const next = { ...prev };
        ids.forEach((id) => {
          if (next[id] === nowStamp) {
            delete next[id];
          }
        });
        return next;
      });
    }, 2650);
    timersRef.current.push(clearTimer);
  }, []);

  const stopBlowing = useCallback(() => {
    if (!isBlowingRef.current) return;
    isBlowingRef.current = false;
    setIsBlowing(false);
  }, []);

  // Stop blowing cleanly if pointer is released outside button or window loses focus
  useEffect(() => {
    if (!isBlowing) return;

    const handleWindowRelease = () => {
      stopBlowing();
    };

    window.addEventListener('pointerup', handleWindowRelease);
    window.addEventListener('pointercancel', handleWindowRelease);
    window.addEventListener('blur', handleWindowRelease);
    return () => {
      window.removeEventListener('pointerup', handleWindowRelease);
      window.removeEventListener('pointercancel', handleWindowRelease);
      window.removeEventListener('blur', handleWindowRelease);
    };
  }, [isBlowing, stopBlowing]);

  // Continuous 60fps physics loop driving blow progress, flame tilt/flutter, and smoke triggers
  useEffect(() => {
    const step = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = now;

      let curr = progressRef.current;

      if (!completedRef.current) {
        if (isBlowingRef.current) {
          curr = Math.min(100, curr + (dtSec * 100) / BLOW_FILL_DURATION_SEC);
        } else if (curr > 0) {
          const floor = getCheckpointFloor(extinguishedSetRef.current);
          curr = Math.max(floor, curr - dtSec * EARLY_RELEASE_DECAY_PER_SEC);
        }
        progressRef.current = curr;

        // Extinguish candles sequentially by threshold (45% -> 75% -> 100%)
        const newlyOut: string[] = [];
        for (const candle of CAKE_CANDLES) {
          if (curr >= candle.extinguishAt && !extinguishedSetRef.current.has(candle.id)) {
            extinguishedSetRef.current.add(candle.id);
            newlyOut.push(candle.id);
          }
        }

        if (newlyOut.length > 0) {
          setExtinguishedIds(Array.from(extinguishedSetRef.current));
          triggerSmokeForCandles(newlyOut, now);
        }

        if (curr >= 100 && !completedRef.current) {
          completedRef.current = true;
          isBlowingRef.current = false;
          setIsBlowing(false);
          setIsCompleted(true);
          setShowCelebration(true);
          setProgress(100);
          onTriggerPetals(28);

          // Re-curl celebratory smoke wisps gently across all wicks on final completion
          triggerSmokeForCandles(
            CAKE_CANDLES.map((c) => c.id),
            now + 1
          );
        } else if (now - lastUiSyncRef.current >= 32) {
          lastUiSyncRef.current = now;
          setProgress(curr);
        }
      }

      // Live GPU-composited flame physics for every still-lit candle
      const tSec = now / 1000;
      for (const candle of CAKE_CANDLES) {
        const el = flameRefs.current[candle.id];
        const glowEl = flameGlowRefs.current[candle.id];
        if (!el) continue;

        if (extinguishedSetRef.current.has(candle.id)) {
          el.style.opacity = '0';
          if (glowEl) glowEl.style.opacity = '0';
          continue;
        }

        const localRatio = Math.min(1, curr / candle.extinguishAt);
        const idleFlicker = Math.sin(tSec * 7.5 + candle.phase * 3.1) * 2.2;
        const windFlutter = isBlowingRef.current
          ? Math.sin(tSec * 36 + candle.phase * 7.4) * 5.8 +
            Math.cos(tSec * 23 + candle.phase * 4.2) * 3.2
          : 0;

        // Negative rotation tilts flame tip down-left (away from Nandhu's breath on the right)
        const targetAngle = isBlowingRef.current
          ? -(22 + localRatio * 15) + windFlutter
          : idleFlicker;

        const prevAngle = tiltRef.current[candle.id] ?? 0;
        const springLerp = isBlowingRef.current ? 0.28 : 0.14;
        const angle = prevAngle + (targetAngle - prevAngle) * springLerp;
        tiltRef.current[candle.id] = angle;

        const stretchY = isBlowingRef.current
          ? (1.16 - localRatio * 0.56) * (0.94 + Math.sin(tSec * 30 + candle.phase) * 0.08)
          : 1 + Math.sin(tSec * 9.2 + candle.phase) * 0.06;
        const squeezeX = isBlowingRef.current
          ? Math.max(0.55, 0.9 - localRatio * 0.28)
          : 1 - Math.sin(tSec * 9.2 + candle.phase) * 0.04;

        const flameOpacity = Math.max(0.28, 1 - localRatio * 0.68);
        const baseScale = candle.scale;

        el.style.transform = `translate(-50%, -100%) rotate(${angle.toFixed(2)}deg) scale(${(
          baseScale * squeezeX
        ).toFixed(3)}, ${(baseScale * stretchY).toFixed(3)})`;
        el.style.opacity = flameOpacity.toFixed(3);

        if (glowEl) {
          const glowScale = baseScale * (1 - localRatio * 0.45);
          glowEl.style.transform = `translate(-50%, -65%) scale(${glowScale.toFixed(3)})`;
          glowEl.style.opacity = (0.85 * flameOpacity).toFixed(3);
        }
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [onTriggerPetals, triggerSmokeForCandles]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (completedRef.current) return;
    e.preventDefault();
    isBlowingRef.current = true;
    setIsBlowing(true);
  };

  const handleIntoMemories = useCallback(() => {
    if (continueTriggeredRef.current) return;
    continueTriggeredRef.current = true;
    onContinue();
  }, [onContinue]);

  const handleIntoMemoriesPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      handleIntoMemories();
    },
    [handleIntoMemories]
  );

  const progressFraction = Math.min(1, Math.max(0, progress / 100));
  const ringRadius = 11;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressFraction);

  return (
    <section className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-[#0B0709] select-none">
      {/* ================================================================ */}
      {/* 1920x1080 WIDESCREEN STANDING CAKE-BLOW & CUTTING STAGE          */}
      {/* ================================================================ */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-[#0B0709]">
        <div
          className={SEAMLESS_STAGE_CLASS}
          style={{
            WebkitMaskImage:
              'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
            maskImage:
              'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
          }}
        >
          {!bgError && (
            <img
              src="./images/cake-blow-cut-scene.png"
              alt="Ashwin holding the birthday knife beside Angel Nandhu making a wish over their 19th cake"
              draggable={false}
              onError={() => setBgError(true)}
              className="h-full w-full object-cover object-center select-none"
            />
          )}

          {/* Warm ambient candlelight aura over cake while flames are lit */}
          <motion.div
            animate={{
              opacity: isCompleted ? 0.14 : isBlowing ? 0.65 : 0.92,
            }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="absolute left-1/2 top-[60%] -translate-x-1/2 -translate-y-1/2 w-[26%] aspect-square rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(245, 184, 100, 0.34) 0%, rgba(212, 138, 66, 0.14) 48%, transparent 76%)',
              willChange: 'opacity',
            }}
          />

          {/* Cake-cutting spotlight & subtle knife shimmer highlight after candles are blown out */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{
              opacity: isCompleted ? 1 : 0,
              scale: isCompleted ? 1 : 0.92,
            }}
            transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 pointer-events-none"
            style={{ willChange: 'transform, opacity' }}
          >
            <div
              className="absolute left-[48.5%] top-[65%] -translate-x-1/2 -translate-y-1/2 w-[28%] aspect-square rounded-full blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(243, 213, 165, 0.32) 0%, rgba(212, 138, 66, 0.16) 44%, transparent 76%)',
              }}
            />

            {/* Gentle traveling glint along Ashwin's silver knife blade */}
            {isCompleted && (
              <motion.div
                initial={{ opacity: 0, x: -24, y: -8, scale: 0.7 }}
                animate={{
                  opacity: [0, 0.95, 0],
                  x: [-24, 18, 42],
                  y: [-8, 4, 12],
                  scale: [0.7, 1.25, 0.75],
                }}
                transition={{
                  duration: 2.2,
                  delay: 0.35,
                  repeat: Infinity,
                  repeatDelay: 1.4,
                  ease: 'easeInOut',
                }}
                className="absolute left-[47.5%] top-[64.5%] h-3 w-3 rounded-full bg-[#FFFDF5] shadow-[0_0_14px_#F3D5A5]"
                style={{ willChange: 'transform, opacity' }}
              />
            )}
          </motion.div>

          {/* Live 60fps Candle Flames, Extinguished Wick Covers & Translucent Smoke Wisps */}
          {CAKE_CANDLES.map((candle) => {
            const isOut = extinguishedIds.includes(candle.id);
            const smokeKey = smokeMap[candle.id];

            return (
              <React.Fragment key={candle.id}>
                {/* Soft golden halo behind each live flame */}
                <div
                  ref={(el) => {
                    flameGlowRefs.current[candle.id] = el;
                  }}
                  style={{
                    left: `${candle.xPct}%`,
                    top: `${candle.yPct}%`,
                    willChange: 'transform, opacity',
                  }}
                  className="pointer-events-none absolute h-10 w-10 sm:h-12 sm:w-12 rounded-full blur-md"
                  aria-hidden="true"
                >
                  <div
                    className="h-full w-full rounded-full"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255, 224, 148, 0.68) 0%, rgba(245, 160, 66, 0.3) 52%, transparent 78%)',
                    }}
                  />
                </div>

                {/* Animated teardrop candle flame anchored at wick bottom */}
                <div
                  ref={(el) => {
                    flameRefs.current[candle.id] = el;
                  }}
                  style={{
                    left: `${candle.xPct}%`,
                    top: `${candle.yPct}%`,
                    transformOrigin: '50% 100%',
                    willChange: 'transform, opacity',
                  }}
                  className={`pointer-events-none absolute w-[14px] h-[24px] sm:w-[16px] sm:h-[28px] transition-opacity duration-150 ${
                    isOut ? 'opacity-0' : 'opacity-100'
                  }`}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 20 34" className="h-full w-full overflow-visible">
                    <defs>
                      <radialGradient id={`flameOuter-${candle.id}`} cx="50%" cy="68%" r="55%">
                        <stop offset="0%" stopColor="#FFFCE6" />
                        <stop offset="38%" stopColor="#FFD166" />
                        <stop offset="78%" stopColor="#F57F29" />
                        <stop offset="100%" stopColor="#D94A2B" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <path
                      d="M 10 1 C 14.5 9 18 16 17.2 22.5 C 16.4 28.5 13.6 32.5 10 32.5 C 6.4 32.5 3.6 28.5 2.8 22.5 C 2 16 5.5 9 10 1 Z"
                      fill={`url(#flameOuter-${candle.id})`}
                    />
                    <path
                      d="M 10 11 C 12.2 15.5 13.6 19.5 13.2 23.8 C 12.8 27.6 11.5 29.8 10 29.8 C 8.5 29.8 7.2 27.6 6.8 23.8 C 6.4 19.5 7.8 15.5 10 11 Z"
                      fill="#FFFDF5"
                    />
                  </svg>
                </div>

                {/* Delicate translucent ivory smoke wisp curling upward for ~2.5s when blown out */}
                <AnimatePresence>
                  {smokeKey !== undefined && (
                    <motion.div
                      key={`${candle.id}-smoke-${smokeKey}`}
                      initial={{ opacity: 0, y: 0, x: 0, scale: 0.55 }}
                      animate={{
                        opacity: [0, 0.72, 0.45, 0],
                        y: [0, -28, -60, -94],
                        x: [0, -8, 10, -5],
                        scale: [0.55, 1.0, 1.38, 1.72],
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 2.5, ease: 'easeOut' }}
                      style={{
                        left: `${candle.xPct}%`,
                        top: `${candle.yPct}%`,
                        marginLeft: '-10px',
                        marginTop: '-22px',
                        willChange: 'transform, opacity',
                      }}
                      className="pointer-events-none absolute w-5 h-10"
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 24 48" className="h-full w-full overflow-visible">
                        <path
                          d="M 12 46 C 7 35 17 26 11 16 C 7 9 14 4 12 1"
                          fill="none"
                          stroke="rgba(255, 247, 240, 0.65)"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                        <circle
                          cx="11.5"
                          cy="14"
                          r="4.5"
                          fill="rgba(255, 247, 240, 0.22)"
                        />
                      </svg>
                    </motion.div>
                  )}
                </AnimatePresence>
              </React.Fragment>
            );
          })}

          {/* Proportional 1920x1080 breath stream from Nandhu's pout (1094, 516) down-left to cake */}
          <AnimatePresence>
            {isBlowing && !isCompleted && (
              <motion.svg
                key="nandhu-breath-stream"
                viewBox="0 0 1920 1080"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="pointer-events-none absolute inset-0 z-[6] h-full w-full"
                style={{ willChange: 'opacity' }}
                aria-hidden="true"
              >
                {BREATH_WISPS.map((wisp) => (
                  <motion.g
                    key={wisp.id}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0.55 }}
                    animate={{
                      x: [0, wisp.dx * 0.52, wisp.dx],
                      y: [0, wisp.dy * 0.5, wisp.dy],
                      opacity: [0, 0.72, 0],
                      scale: [0.55, wisp.scale, wisp.scale * 1.25],
                    }}
                    transition={{
                      duration: wisp.duration,
                      delay: wisp.delay,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    style={{
                      transformOrigin: '1094px 516px',
                      willChange: 'transform, opacity',
                    }}
                  >
                    <path
                      d="M 1094 516 Q 1054 534 1020 558"
                      fill="none"
                      stroke="rgba(255, 250, 245, 0.55)"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 1084 524 Q 1046 544 1014 564"
                      fill="none"
                      stroke="rgba(243, 213, 165, 0.36)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </motion.g>
                ))}
              </motion.svg>
            )}
          </AnimatePresence>

          {/* Celebratory golden sparkles bursting gently around the cake at 100% */}
          <AnimatePresence>
            {showCelebration && (
              <div
                className="pointer-events-none absolute left-1/2 top-[60%] z-[7]"
                aria-hidden="true"
              >
                {CELEBRATION_SPARKLES.map((sp, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
                    animate={{
                      x: sp.dx,
                      y: sp.dy,
                      scale: [0.4, 1.25, 0.7],
                      opacity: [0, 0.95, 0],
                    }}
                    transition={{
                      duration: 1.75,
                      delay: sp.delay,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      position: 'absolute',
                      width: `${sp.size}px`,
                      height: `${sp.size}px`,
                      willChange: 'transform, opacity',
                    }}
                  >
                    <div className="h-full w-full rounded-full bg-[#F7DC94] shadow-[0_0_12px_#F3D5A5]" />
                  </motion.div>
                ))}
              </div>
            )}
          </AnimatePresence>

          {/* Seamless 4-edge #0B0709 vignette */}
          <div
            className="pointer-events-none absolute inset-0 z-[8]"
            style={{ background: SEAMLESS_EDGE_VIGNETTE }}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Top Center Eyebrow, Heading & Subtitle */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="relative z-20 pt-5 sm:pt-8 px-4 flex flex-col items-center text-center"
      >
        <div
          className="mb-2.5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[10.5px] sm:text-xs font-semibold tracking-[0.22em] text-[#F3D5A5] uppercase shadow-sm"
          style={{
            background: 'rgba(20, 12, 16, 0.55)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid rgba(243, 213, 165, 0.3)',
          }}
        >
          <span>✦ {LOVE_STORY.slide2.eyebrow} ✦</span>
        </div>

        <AnimatePresence mode="wait">
          <motion.h1
            key={isCompleted ? 'wish-made-heading' : 'birthday-heading'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.45 }}
            className="font-display italic text-2xl sm:text-4xl md:text-[42px] font-medium text-[#FFF7F2] leading-tight"
            style={{
              textShadow:
                '0 2px 24px rgba(243, 213, 165, 0.35), 0 4px 16px rgba(0, 0, 0, 0.78)',
            }}
          >
            {isCompleted ? 'Wish made, my angel ♡' : LOVE_STORY.slide2.heading}
          </motion.h1>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.p
            key={isCompleted ? 'wish-made-sub' : 'birthday-sub'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.9 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="mt-1.5 max-w-xl text-xs sm:text-sm text-[#FFF7F2]/80"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
          >
            {isCompleted
              ? LOVE_STORY.slide2.subtitleAfter
              : LOVE_STORY.slide2.subtitleBefore}
          </motion.p>
        </AnimatePresence>
      </motion.header>

      {/* Bottom Center Hold-to-Blow / Cake-Cutting Continue CTA & Chapter Progress */}
      <footer className="relative z-[60] pb-5 sm:pb-8 px-4 flex flex-col items-center gap-3">
        <div className="min-h-[3.5rem] flex flex-col items-center justify-center gap-1.5">
          <AnimatePresence mode="wait">
            {!isCompleted ? (
              <motion.div
                key="hold-blow-wrapper"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center gap-1.5"
              >
                <button
                  type="button"
                  onPointerDown={handlePointerDown}
                  onPointerUp={stopBlowing}
                  onPointerLeave={stopBlowing}
                  onPointerCancel={stopBlowing}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{
                    touchAction: 'none',
                    userSelect: 'none',
                    background: 'rgba(24, 14, 18, 0.72)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    border: isBlowing
                      ? '1px solid rgba(243, 213, 165, 0.85)'
                      : '1px solid rgba(243, 213, 165, 0.55)',
                    boxShadow: isBlowing
                      ? '0 0 38px rgba(243, 213, 165, 0.42), 0 14px 36px rgba(0, 0, 0, 0.75)'
                      : '0 0 26px rgba(243, 213, 165, 0.22), 0 14px 36px rgba(0, 0, 0, 0.6)',
                    transform: isBlowing ? 'scale(0.97)' : 'scale(1)',
                  }}
                  className="relative overflow-hidden inline-flex items-center gap-3 rounded-full px-6 py-3 text-sm sm:text-[15px] font-semibold text-[#FFF7F2] transition-transform duration-150 cursor-pointer"
                >
                  {/* GPU-composited progress glow sweep */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 origin-left"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(212, 138, 66, 0.32) 0%, rgba(243, 213, 165, 0.44) 100%)',
                      transform: `scaleX(${progressFraction.toFixed(4)})`,
                      willChange: 'transform',
                    }}
                  />

                  {/* Integrated circular progress ring */}
                  <span className="relative z-10 flex h-7 w-7 items-center justify-center">
                    <svg className="h-7 w-7 -rotate-90" viewBox="0 0 28 28" aria-hidden="true">
                      <circle
                        cx="14"
                        cy="14"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(243, 213, 165, 0.22)"
                        strokeWidth="2.4"
                      />
                      <circle
                        cx="14"
                        cy="14"
                        r={ringRadius}
                        fill="none"
                        stroke="#F3D5A5"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="absolute text-xs leading-none" aria-hidden="true">
                      🕯️
                    </span>
                  </span>

                  <span className="relative z-10">{LOVE_STORY.slide2.holdButtonLabel}</span>
                </button>

                <span
                  className="text-[11px] font-medium tracking-wide text-[#F3D5A5]/80"
                  style={{ textShadow: '0 2px 8px rgba(0,0,0,0.85)' }}
                >
                  {isBlowing
                    ? `Keep holding... ${Math.round(progress)}%`
                    : 'Press and hold continuously to blow out the candles'}
                </span>
              </motion.div>
            ) : (
              <motion.button
                key="next-memories-btn"
                type="button"
                onPointerDown={handleIntoMemoriesPointerDown}
                onClick={handleIntoMemories}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ scale: 1.04, opacity: 1 }}
                whileTap={{ scale: 0.96, opacity: 0.9 }}
                className="relative inline-flex items-center justify-center rounded-full border border-[#E5C99A]/65 bg-[#160D0B]/78 px-8 py-3.5 font-display text-base sm:text-lg font-medium tracking-[0.04em] text-[#FFF7F2] backdrop-blur-xl cursor-pointer select-none"
                style={{
                  touchAction: 'manipulation',
                  willChange: 'transform, opacity',
                  border: '1px solid rgba(229, 201, 154, 0.65)',
                  boxShadow:
                    '0 0 34px rgba(229, 201, 154, 0.34), 0 14px 38px rgba(0, 0, 0, 0.72)',
                }}
              >
                <span
                  style={{
                    textShadow: '0 1px 14px rgba(229, 201, 154, 0.45)',
                  }}
                >
                  {LOVE_STORY.slide2.nextButtonLabel}
                </span>
              </motion.button>
            )}
          </AnimatePresence>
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
                  idx === 1 ? 'font-semibold text-[#F3D5A5]' : 'text-[#FFF7F2]/40'
                }
                style={
                  idx === 1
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
    </section>
  );
};
