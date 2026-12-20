import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AZHAGIYEE_END_SECONDS,
  AZHAGIYEE_START_SECONDS,
  MEDIA_PATHS,
} from '../config/mediaPaths';
import { audioController } from '../utils/audioController';

/**
 * Slide 4: "NANDHANA" WebGL2 Portrait Ring Portfolio (1920x1080).
 *
 * Renders the updated self-contained `nandhana-portraits.html` (served from
 * `./nandhana-portraits.html`) inside a full-bleed 1920x1080 isolated frame so:
 *  - Global WebGL canvas, reactive ambient backdrop layers (`#ambA` / `#ambB`),
 *    floating flirt quotes (`.flirt-wrap`), keepsake reverse notes (`#keepsakeWrap`),
 *    and CSS resets remain completely isolated from Slides 1–3 and LandingGallery.
 *  - All embedded `Roboto`, `Arvo`, `KS Serif`, and `KS Script` `@font-face` rules,
 *    photo-reactive ambient colors, dark/light theme transitions, and ring controls
 *    (`Light`, `Front view`, `Load photos`, `Other side`, `Return to prints`) work
 *    identically to the standalone experience under both root and `/nothing/` subpaths.
 */
export const Slide4NandhanaPortraits: React.FC = () => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const focusRingCanvas = useCallback(() => {
    const frame = iframeRef.current;
    if (!frame) return;
    try {
      frame.focus();
      const canvas = frame.contentDocument?.getElementById('stage') as HTMLElement | null;
      canvas?.focus({ preventScroll: true });
    } catch {
      // Safe fallback if focus is blocked
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const timer = window.setTimeout(focusRingCanvas, 120);
    return () => window.clearTimeout(timer);
  }, [focusRingCanvas, isLoaded]);

  // Play "Azhagiye" best section in the background on Slide 4 entry (fade out Pattuma first if playing)
  useEffect(() => {
    let cancelled = false;
    let startTimer: number | null = null;
    let hasSeekedInitial = false;
    const audio = new Audio(MEDIA_PATHS.portraitsSoundtrack);
    audio.preload = 'auto';
    audio.loop = false;
    audio.muted = false;
    audio.volume = 0;

    let fadeRaf: number | null = null;
    const cancelFade = () => {
      if (fadeRaf !== null) {
        cancelAnimationFrame(fadeRaf);
        fadeRaf = null;
      }
    };

    const fadeIn = (durationMs = 1500) => {
      cancelFade();
      const startTime = performance.now();
      const step = (now: number) => {
        if (cancelled) return;
        const t = Math.min(1, (now - startTime) / durationMs);
        audio.volume = Math.max(0, Math.min(1, t));
        if (t < 1) {
          fadeRaf = requestAnimationFrame(step);
        } else {
          fadeRaf = null;
        }
      };
      fadeRaf = requestAnimationFrame(step);
    };

    const seekToBestSection = () => {
      try {
        audio.currentTime = AZHAGIYEE_START_SECONDS;
        hasSeekedInitial = true;
      } catch {
        // Metadata may not be ready yet; retried on loadedmetadata
      }
    };

    const tryPlay = () => {
      if (cancelled) return;
      audio.muted = false;
      if (audio.readyState < 1) {
        const onMeta = () => {
          audio.removeEventListener('loadedmetadata', onMeta);
          if (cancelled) return;
          if (!hasSeekedInitial) seekToBestSection();
          tryPlay();
        };
        audio.addEventListener('loadedmetadata', onMeta);
        return;
      }
      if (!hasSeekedInitial) seekToBestSection();
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          fadeIn(1500);
        }).catch(() => {
          // Autoplay blocked — unlock listeners below will retry on first user gesture
        });
      }
    };

    // Loop back to AZHAGIYEE_START_SECONDS when reaching AZHAGIYEE_END_SECONDS or song end
    const onTimeUpdate = () => {
      if (cancelled) return;
      if (
        AZHAGIYEE_END_SECONDS > AZHAGIYEE_START_SECONDS &&
        audio.currentTime >= AZHAGIYEE_END_SECONDS
      ) {
        seekToBestSection();
        void audio.play().catch(() => undefined);
      }
    };
    const onEnded = () => {
      if (cancelled) return;
      seekToBestSection();
      void audio.play().catch(() => undefined);
    };

    // Fade out Pattuma (or any shared controller track) over ~1s, then start Azhagiye
    const prevPlaying = audioController.isAudioElementPlaying();
    if (prevPlaying) {
      audioController.fadeOutAndPause(1000);
      startTimer = window.setTimeout(tryPlay, 1050);
    } else {
      audioController.pause();
      tryPlay();
    }

    const onCanPlay = () => {
      if (audio.paused && !cancelled) tryPlay();
    };
    const unlock = () => {
      if (audio.paused && !cancelled) tryPlay();
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('canplaythrough', onCanPlay);
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });

    return () => {
      cancelled = true;
      if (startTimer !== null) window.clearTimeout(startTimer);
      cancelFade();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('canplaythrough', onCanPlay);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore cleanup failure
      }
    };
  }, []);

  return (
    <motion.section
      aria-label="NANDHANA — Portrait Ring Portfolio"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className="relative h-full w-full overflow-hidden bg-[#181210]"
      style={{ willChange: 'opacity' }}
    >
      <iframe
        ref={iframeRef}
        src={MEDIA_PATHS.portraitsPortfolio}
        title="NANDHANA, portraits"
        onLoad={() => setIsLoaded(true)}
        allow="fullscreen"
        className="block h-full w-full border-0 bg-[#181210]"
        style={{
          opacity: isLoaded ? 1 : 0,
          transition: 'opacity 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'opacity',
        }}
      />
    </motion.section>
  );
};
