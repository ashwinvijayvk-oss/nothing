import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MEDIA_PATHS } from '../config/mediaPaths';

/**
 * Slide 4: "NANDHANA" WebGL2 Portrait Ring Portfolio.
 *
 * Renders the self-contained `ombry-portraits-dark_2.html` (served from
 * `/nandhana-portraits.html`) inside a full-bleed 1920x1080 isolated frame so:
 *  - Every global ID (`#stage`, `#numbers`, `#project`, `#thumbs`, `#picker`, etc.)
 *    and CSS reset (`*`, `html`, `body`, `button`, `.ink`, `.muted`) is completely
 *    isolated from Slides 1–3.
 *  - All embedded `Roboto` & `Arvo` `@font-face` rules, dark/light theme variables
 *    (`--bg: #181210`, `--ambient-1: #5E2819`, `--ambient-2: #3B1E18`), WebGL2 ring
 *    of 16 prints, controls (`Light`, `Front view`, `Load photos`, `Return to prints`),
 *    and `prefers-reduced-motion` handling work identically to the original.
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
