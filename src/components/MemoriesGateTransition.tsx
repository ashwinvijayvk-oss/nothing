import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MEDIA_PATHS } from '../config/mediaPaths';

export type GateTransitionPhase = 'entering' | 'playing' | 'exiting';

interface MemoriesGateTransitionProps {
  phase: GateTransitionPhase;
  onGateComplete: () => void;
}

const FALLBACK_TIMEOUT_MS = 3200;

/**
 * 1920x1080 transition video (public/videos/memories-gate-transition.mp4 / video_1.mp4)
 * triggered by clicking "Into Memories ✨" on Slide 2.
 * Plays cleanly with no overlay text, no rose petals, and without starting
 * Slide 3's "Annakiliye" audio prematurely. Hands off to Slide 3 with a crisp cut on ended.
 */
export const MemoriesGateTransition: React.FC<MemoriesGateTransitionProps> = ({
  phase,
  onGateComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const [videoError, setVideoError] = useState(false);

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onGateComplete();
  }, [onGateComplete]);

  const scheduleSafetyTimeout = useCallback(
    (ms: number) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        triggerComplete();
      }, ms);
    },
    [triggerComplete]
  );

  useEffect(() => {
    const vid = videoRef.current;
    if (vid && !videoError) {
      try {
        vid.currentTime = 0;
        const playPromise = vid.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            scheduleSafetyTimeout(FALLBACK_TIMEOUT_MS);
          });
        }
      } catch {
        scheduleSafetyTimeout(FALLBACK_TIMEOUT_MS);
      }
    }

    if (vid && !videoError && Number.isFinite(vid.duration) && vid.duration > 0) {
      scheduleSafetyTimeout(Math.round(vid.duration * 1000) + 500);
    }

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [scheduleSafetyTimeout, videoError]);

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
      scheduleSafetyTimeout(Math.round(vid.duration * 1000) + 500);
    }
  };

  const isExiting = phase === 'exiting';

  return (
    <motion.section
      aria-label="Memories transition video"
      initial={{ opacity: 0 }}
      animate={{ opacity: isExiting ? 0 : 1 }}
      transition={{
        duration: isExiting ? 0 : 0.45,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="pointer-events-none fixed inset-0 z-[65] h-full w-full overflow-hidden bg-[#0B0709]"
      style={{ willChange: 'opacity' }}
    >
      {!videoError ? (
        <video
          ref={videoRef}
          src={MEDIA_PATHS.gateTransitionVideo}
          muted
          playsInline
          autoPlay
          loop={false}
          preload="auto"
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={triggerComplete}
          onError={() => {
            setVideoError(true);
            triggerComplete();
          }}
          className="h-full w-full object-cover object-center select-none"
          style={{
            transform: 'scale(1.04)',
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
        />
      ) : (
        <div className="h-full w-full bg-[#0B0709]" />
      )}

      {/* Seamless corner color-matching blur + soft ambient vignette to remove any baked-in bottom-right/bottom-left corner watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 30% 28% at 100% 100%, rgba(11, 7, 9, 0.72) 0%, rgba(11, 7, 9, 0.28) 46%, transparent 78%), radial-gradient(ellipse 26% 24% at 0% 100%, rgba(11, 7, 9, 0.56) 0%, rgba(11, 7, 9, 0.18) 48%, transparent 80%)',
          willChange: 'opacity',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-[210px] w-[280px]"
        style={{
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          WebkitMaskImage:
            'radial-gradient(ellipse 92% 92% at 96% 96%, black 0%, black 42%, transparent 82%)',
          maskImage:
            'radial-gradient(ellipse 92% 92% at 96% 96%, black 0%, black 42%, transparent 82%)',
          willChange: 'opacity',
        }}
      />
    </motion.section>
  );
};
