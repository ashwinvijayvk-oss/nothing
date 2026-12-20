import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MEDIA_PATHS } from '../config/mediaPaths';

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
