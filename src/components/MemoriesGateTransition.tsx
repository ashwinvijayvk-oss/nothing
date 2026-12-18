import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

export type GateTransitionPhase = 'entering' | 'playing' | 'exiting';

interface MemoriesGateTransitionProps {
  phase: GateTransitionPhase;
  onGateComplete: () => void;
}

const GATE_HANDOFF_MS = 9200;

const SEAMLESS_STAGE_CLASS =
  'relative w-full max-w-[min(1920px,calc(100dvh*16/9))] aspect-[16/9] max-h-[100dvh] overflow-hidden bg-[#0B0709]';

const SEAMLESS_EDGE_VIGNETTE = [
  'linear-gradient(to right, #0B0709 0%, rgba(11,7,9,0.58) 4%, transparent 13%, transparent 87%, rgba(11,7,9,0.58) 96%, #0B0709 100%)',
  'linear-gradient(to bottom, #0B0709 0%, rgba(11,7,9,0.52) 4%, transparent 13%, transparent 86%, rgba(11,7,9,0.62) 95%, #0B0709 100%)',
].join(', ');

/**
 * 1920x1080 Golden Arch Gate video transition after Slide 2 cake cutting.
 * Crossfades in smoothly over Slide 2 with no people and no rose petals,
 * lets the gate open and camera glide forward, then crossfades (0.8s ease-out) into Slide 3.
 * Keeps audioController music playing continuously without interruption.
 */
export const MemoriesGateTransition: React.FC<MemoriesGateTransitionProps> = ({
  phase,
  onGateComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const [videoError, setVideoError] = useState(false);

  const triggerGateComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onGateComplete();
  }, [onGateComplete]);

  useEffect(() => {
    const vid = videoRef.current;
    if (vid && !videoError) {
      try {
        vid.currentTime = 0;
        const playPromise = vid.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Fallback timer still completes cleanly if autoplay is blocked
          });
        }
      } catch {
        // Fallback timer handles completion
      }
    }

    timerRef.current = window.setTimeout(() => {
      triggerGateComplete();
    }, GATE_HANDOFF_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [triggerGateComplete, videoError]);

  const isExiting = phase === 'exiting';

  return (
    <motion.section
      aria-label="Golden memories gate transition"
      initial={{ opacity: 0 }}
      animate={{ opacity: isExiting ? 0 : 1 }}
      transition={{
        duration: isExiting ? 0.8 : 5,
        ease: isExiting ? 'easeOut' : [0.22, 1, 0.36, 1],
      }}
      className="pointer-events-none fixed inset-0 z-[65] flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#0B0709]"
      style={{ willChange: 'opacity' }}
    >
      <motion.div
        initial={{ scale: 1.01 }}
        animate={{ scale: isExiting ? 1.04 : 1 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className={SEAMLESS_STAGE_CLASS}
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
          maskImage:
            'radial-gradient(ellipse 98% 96% at 50% 50%, black 70%, rgba(0,0,0,0.68) 88%, transparent 100%)',
          willChange: 'transform',
        }}
      >
        {!videoError ? (
          <video
            ref={videoRef}
            src="/videos/memories-gate-transition.mp4"
            muted
            playsInline
            autoPlay
            preload="auto"
            onEnded={triggerGateComplete}
            onError={() => {
              setVideoError(true);
              triggerGateComplete();
            }}
            className="h-full w-full object-cover object-center select-none"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(229, 201, 154, 0.28) 0%, rgba(92, 56, 28, 0.34) 42%, #0B0709 82%)',
            }}
          />
        )}

        {/* Seamless 4-edge #0B0709 vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: SEAMLESS_EDGE_VIGNETTE }}
          aria-hidden="true"
        />
      </motion.div>
    </motion.section>
  );
};
