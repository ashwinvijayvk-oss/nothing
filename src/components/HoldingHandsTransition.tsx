import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export type HoldingHandsBeat = 'mist' | 'walk' | 'reveal';

interface HoldingHandsTransitionProps {
  beat: HoldingHandsBeat;
}

const SEAMLESS_STAGE_CLASS =
  'relative w-full max-w-[min(1920px,calc(100dvh*16/9))] aspect-video max-h-[100dvh] overflow-hidden bg-[#0B0709]';

const SEAMLESS_EDGE_VIGNETTE = [
  'linear-gradient(to right, #0B0709 0%, rgba(11,7,9,0.58) 4%, transparent 13%, transparent 87%, rgba(11,7,9,0.58) 96%, #0B0709 100%)',
  'linear-gradient(to bottom, #0B0709 0%, rgba(11,7,9,0.52) 4%, transparent 13%, transparent 86%, rgba(11,7,9,0.62) 95%, #0B0709 100%)',
].join(', ');

const MIST_PARTICLES = [
  { left: '22%', top: '62%', delay: 0.05 },
  { left: '38%', top: '44%', delay: 0.15 },
  { left: '49%', top: '56%', delay: 0.08 },
  { left: '58%', top: '40%', delay: 0.2 },
  { left: '72%', top: '58%', delay: 0.12 },
];

export const HoldingHandsTransition: React.FC<HoldingHandsTransitionProps> = ({
  beat,
}) => {
  const [imgError, setImgError] = useState(false);

  // Preload both transition and destination images
  useEffect(() => {
    ['/images/holding-hands-transition.png', '/images/cake-blow-cut-scene.png'].forEach(
      (src) => {
        const img = new Image();
        img.src = src;
      }
    );
  }, []);

  const isWalking = beat === 'walk';
  const isRevealing = beat === 'reveal';

  return (
    <motion.div
      aria-live="polite"
      aria-label="Holding your hand into nineteen"
      initial={{ opacity: 0 }}
      animate={{ opacity: isRevealing ? 0 : 1 }}
      transition={{
        duration: isRevealing ? 0.6 : 0.45,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="pointer-events-none fixed inset-0 z-[55] flex h-[100dvh] w-screen items-center justify-center overflow-hidden"
      style={{ willChange: 'opacity' }}
    >
      {/* Beat A: Warm champagne-gold mist softening the close of Slide 1 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: beat === 'mist' ? 0.92 : isWalking ? 0.25 : 0 }}
        transition={{ duration: 0.48, ease: 'easeInOut' }}
        className="absolute inset-0 bg-[#0B0709]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 48%, rgba(243, 213, 165, 0.36) 0%, rgba(212, 138, 66, 0.2) 38%, rgba(11, 7, 9, 0.96) 76%)',
          willChange: 'opacity',
        }}
      />

      {/* Beat B: 1920x1080 Holding-Hands Walk seamlessly feathered into #0B0709 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isWalking ? 1 : 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className={SEAMLESS_STAGE_CLASS}
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse 98% 96% at 50% 50%, black 68%, rgba(0,0,0,0.68) 88%, transparent 100%)',
          maskImage:
            'radial-gradient(ellipse 98% 96% at 50% 50%, black 68%, rgba(0,0,0,0.68) 88%, transparent 100%)',
          willChange: 'opacity',
        }}
      >
        {!imgError && (
          <motion.img
            src="/images/holding-hands-transition.png"
            alt="Ashwin and Angel Nandhu walking side-by-side holding hands"
            draggable={false}
            onError={() => setImgError(true)}
            initial={{ scale: 1 }}
            animate={{ scale: isWalking || isRevealing ? 1.06 : 1 }}
            transition={{ duration: 2.3, ease: 'easeOut' }}
            className="h-full w-full object-cover object-center select-none"
            style={{ willChange: 'transform' }}
          />
        )}

        {/* Gentle warm champagne aura breathing over their intertwined hands */}
        <motion.div
          animate={{ opacity: [0.35, 0.78, 0.35], scale: [0.92, 1.12, 0.92] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-1/2 top-[76%] -translate-x-1/2 -translate-y-1/2 w-[14%] aspect-square rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(243, 213, 165, 0.72) 0%, rgba(217, 74, 106, 0.24) 58%, transparent 80%)',
            willChange: 'transform, opacity',
          }}
        />

        {/* Seamless 4-edge #0B0709 vignette */}
        <div
          className="absolute inset-0"
          style={{ background: SEAMLESS_EDGE_VIGNETTE }}
          aria-hidden="true"
        />
      </motion.div>

      {/* Subtle golden champagne mist motes floating across Beat A & Beat B */}
      {MIST_PARTICLES.map((p, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 12, scale: 0.7 }}
          animate={{
            opacity: isRevealing ? 0 : [0, 0.8, 0.2],
            y: -26,
            scale: 1.15,
          }}
          transition={{
            duration: 1.9,
            delay: p.delay,
            ease: 'easeOut',
          }}
          style={{
            position: 'absolute',
            left: p.left,
            top: p.top,
            willChange: 'transform, opacity',
          }}
        >
          <div className="h-2 w-2 rounded-full bg-[#F3D5A5] shadow-[0_0_12px_#F3D5A5]" />
        </motion.div>
      ))}

      {/* Glowing italic Playfair Display caption during Beat B */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{
          opacity: isWalking ? 1 : 0,
          y: isWalking ? 0 : -6,
        }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 bottom-10 sm:bottom-14 flex justify-center px-4"
        style={{ willChange: 'transform, opacity' }}
      >
        <p
          className="font-display italic text-xl sm:text-3xl md:text-[34px] font-medium text-[#FFF7F2] text-center tracking-wide px-6 py-2.5 rounded-full"
          style={{
            background: 'rgba(11, 7, 9, 0.55)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(243, 213, 165, 0.26)',
            textShadow:
              '0 2px 22px rgba(243, 213, 165, 0.55), 0 4px 16px rgba(0, 0, 0, 0.9)',
          }}
        >
          Holding your hand into nineteen... ♡
        </p>
      </motion.div>
    </motion.div>
  );
};
