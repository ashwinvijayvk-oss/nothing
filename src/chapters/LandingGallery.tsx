import React, { useCallback, useEffect, useRef, useState } from 'react';

const LANDING_VIDEO_SRC =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260819_212700_3bb9329b-5c50-4257-a09b-ca85cf3654a3.mp4';

const EXIT_DURATION_MS = 600;

export interface LandingGalleryProps {
  onEnter: () => void;
}

/**
 * Interstitial "Private Gallery" landing stage (from `landing.html`),
 * placed between Slide 3 ("Annakiliye" lyrics) and Slide 4 ("NANDHANA" portrait ring).
 *
 * Scoped strictly to this component with GPU-composited animations (`transform`, `opacity`)
 * so there are zero CSS collisions with Slides 1–3 or the WebGL2 portrait ring.
 */
export const LandingGallery: React.FC<LandingGalleryProps> = ({ onEnter }) => {
  const [mounted, setMounted] = useState(false);
  const [exiting, setExiting] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const enteredRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  const stopAndReleaseVideo = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    try {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
    } catch {
      // Safe cleanup ignore
    }
  }, []);

  useEffect(() => {
    const mountTimer = window.setTimeout(() => {
      setMounted(true);
    }, 100);

    // Focus hero so Enter/Space works immediately
    heroRef.current?.focus({ preventScroll: true });

    const vid = videoRef.current;
    if (vid) {
      const p = vid.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => undefined);
      }
    }

    return () => {
      window.clearTimeout(mountTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      stopAndReleaseVideo();
    };
  }, [stopAndReleaseVideo]);

  const handleProceed = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setExiting(true);

    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      stopAndReleaseVideo();
      onEnterRef.current();
    }, EXIT_DURATION_MS);
  }, [stopAndReleaseVideo]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleProceed();
      }
    },
    [handleProceed]
  );

  const showReveal = mounted && !exiting;

  return (
    <section
      ref={heroRef}
      id="hero"
      role="button"
      tabIndex={0}
      aria-label="A carefully curated collection beyond compare. Click, tap, or press Enter to enter the gallery."
      onPointerDown={handleProceed}
      onClick={handleProceed}
      onKeyDown={handleKeyDown}
      className={mounted ? 'hero hero-mounted' : 'hero'}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        backgroundColor: '#000000',
        cursor: 'pointer',
        userSelect: 'none',
        outline: 'none',
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        opacity: exiting ? 0 : 1,
        transform: exiting ? 'scale(1.02)' : 'scale(1)',
        transition: `opacity ${EXIT_DURATION_MS}ms ease-out, transform ${EXIT_DURATION_MS}ms ease-out`,
        willChange: 'opacity, transform',
      }}
    >
      {/* Full-bleed background video with .hero-mounted scale (1.05 -> 1) and opacity (0 -> 1) reveal */}
      <div
        className="hero-video-wrap"
        style={{
          position: 'absolute',
          inset: 0,
          transform: mounted ? 'scale(1)' : 'scale(1.05)',
          opacity: mounted ? 1 : 0,
          transition:
            'transform 1400ms cubic-bezier(0.16, 1, 0.3, 1), opacity 1400ms cubic-bezier(0.16, 1, 0.3, 1)',
          willChange: 'transform, opacity',
        }}
      >
        <video
          ref={videoRef}
          src={LANDING_VIDEO_SRC}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="pointer-events-none block h-full w-full"
          style={{ objectFit: 'cover' }}
        />
      </div>

      {/* Centered bottom editorial copy with staggered translateY(2rem) -> 0 & opacity fade-in */}
      <div
        className="hero-content"
        style={{
          position: 'relative',
          zIndex: 10,
          textAlign: 'center',
          padding: '0 1.5rem 6rem',
          maxWidth: '56rem',
          margin: '0 auto',
          pointerEvents: 'none',
        }}
      >
        <h1
          style={{
            fontFamily: '"Instrument Serif", serif',
            color: '#FFFFFF',
            fontSize: '4.5rem',
            lineHeight: 0.95,
            fontWeight: 400,
            margin: '0 0 1.5rem',
            opacity: showReveal ? 1 : 0,
            transform: showReveal ? 'translateY(0)' : 'translateY(2rem)',
            transition:
              'opacity 900ms cubic-bezier(0.16, 1, 0.3, 1), transform 900ms cubic-bezier(0.16, 1, 0.3, 1)',
            transitionDelay: showReveal ? '400ms' : '0ms',
            willChange: 'opacity, transform',
          }}
        >
          A carefully curated
          <br className="hero-br" /> collection beyond compare
        </h1>
        <p
          style={{
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: '1.125rem',
            lineHeight: 1.5,
            margin: '0 auto',
            maxWidth: '28rem',
            opacity: showReveal ? 1 : 0,
            transform: showReveal ? 'translateY(0)' : 'translateY(2rem)',
            transition:
              'opacity 900ms cubic-bezier(0.16, 1, 0.3, 1), transform 900ms cubic-bezier(0.16, 1, 0.3, 1)',
            transitionDelay: showReveal ? '600ms' : '0ms',
            willChange: 'opacity, transform',
          }}
        >
          Reserve your place in our private gallery.
        </p>
      </div>
    </section>
  );
};
