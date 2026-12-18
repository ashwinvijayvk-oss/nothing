import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { LOVE_STORY } from '../config/loveStory';
import { audioController } from '../utils/audioController';

const SEAMLESS_STAGE_CLASS =
  'relative w-full max-w-[min(1920px,calc(100dvh*16/9))] aspect-[16/9] max-h-[100dvh] overflow-hidden bg-[#0B0709]';

const SEAMLESS_EDGE_VIGNETTE = [
  'linear-gradient(to right, #0B0709 0%, rgba(11,7,9,0.52) 4%, transparent 13%, transparent 87%, rgba(11,7,9,0.52) 96%, #0B0709 100%)',
  'linear-gradient(to bottom, #0B0709 0%, rgba(11,7,9,0.48) 4%, transparent 13%, transparent 86%, rgba(11,7,9,0.56) 95%, #0B0709 100%)',
].join(', ');

const FALLBACK_START_SEC = 15.5;
const LYRICS_LOOP_END_SEC = 126;

export const Slide3AzhagiyeLyrics: React.FC = () => {
  const lyrics = LOVE_STORY.azhagiyeLyrics;
  const [activeIndex, setActiveIndex] = useState(0);
  const [leftImgError, setLeftImgError] = useState(false);
  const [bgImgError, setBgImgError] = useState(false);
  const [trackOffsetY, setTrackOffsetY] = useState(0);

  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const fallbackClockRef = useRef(FALLBACK_START_SEC);
  const lastRafRef = useRef<number | null>(null);

  const findActiveLineIndex = useCallback(
    (timeSec: number) => {
      if (lyrics.length === 0) return 0;
      const t = Math.max(0, timeSec);
      let matched = 0;
      for (let i = 0; i < lyrics.length; i += 1) {
        if (t >= lyrics[i].time) {
          matched = i;
        } else {
          break;
        }
      }
      return matched;
    },
    [lyrics]
  );

  // Preload both Slide 3 images
  useEffect(() => {
    ['/images/nandhu-left.jpg', '/images/nandhu-bg.jpg'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  // Drive active lyric line from audio.currentTime in real time (smooth fallback if no MP3 loaded)
  useEffect(() => {
    let rafId: number | null = null;
    lastRafRef.current = null;

    const syncFromAudio = (now: number) => {
      if (lastRafRef.current === null) {
        lastRafRef.current = now;
      }
      const dt = Math.min(0.1, Math.max(0, (now - lastRafRef.current) / 1000));
      lastRafRef.current = now;

      const snap = audioController.getSnapshot();
      const audioLive = audioController.isAudioElementPlaying() || snap.isPlaying;

      let effectiveTime: number;
      if (audioLive) {
        effectiveTime = audioController.getCurrentTime();
      } else {
        fallbackClockRef.current += dt;
        if (fallbackClockRef.current > LYRICS_LOOP_END_SEC) {
          fallbackClockRef.current = FALLBACK_START_SEC;
        }
        effectiveTime = fallbackClockRef.current;
      }

      const nextIdx = findActiveLineIndex(effectiveTime);
      setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
      rafId = requestAnimationFrame(syncFromAudio);
    };

    const unsubscribe = audioController.subscribe((snap) => {
      if (snap.isPlaying) {
        const idx = findActiveLineIndex(snap.currentTime);
        setActiveIndex((prev) => (prev === idx ? prev : idx));
      }
    });

    rafId = requestAnimationFrame(syncFromAudio);
    return () => {
      unsubscribe();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [findActiveLineIndex]);

  const recalcTrackOffset = useCallback(() => {
    const activeEl = lineRefs.current[activeIndex];
    if (!activeEl) return;
    const centerY = activeEl.offsetTop + activeEl.offsetHeight / 2;
    setTrackOffsetY(-centerY);
  }, [activeIndex]);

  useLayoutEffect(() => {
    recalcTrackOffset();
  }, [recalcTrackOffset]);

  useEffect(() => {
    const listEl = listRef.current;
    if (!listEl || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', recalcTrackOffset);
      return () => window.removeEventListener('resize', recalcTrackOffset);
    }

    const ro = new ResizeObserver(() => {
      recalcTrackOffset();
    });
    ro.observe(listEl);
    return () => ro.disconnect();
  }, [recalcTrackOffset]);

  const lineStyles = useMemo(
    () =>
      lyrics.map((_, idx) => {
        const distance = Math.abs(idx - activeIndex);
        const isActive = distance === 0;
        const isNear = distance === 1;
        return {
          isActive,
          scale: isActive ? 1.04 : isNear ? 0.96 : 0.92,
          opacity: isActive ? 1 : isNear ? 0.44 : 0.22,
          blurClass: isActive ? '' : isNear ? 'blur-[1.3px]' : 'blur-[2.4px]',
        };
      }),
    [activeIndex, lyrics]
  );

  return (
    <motion.section
      aria-label="Azhagiye synced lyrics"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
      className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-[#0B0709] select-none"
      style={{ willChange: 'opacity' }}
    >
      <div
        className={SEAMLESS_STAGE_CLASS}
        style={{
          WebkitMaskImage:
            'radial-gradient(ellipse 98% 96% at 50% 50%, black 72%, rgba(0,0,0,0.72) 89%, transparent 100%)',
          maskImage:
            'radial-gradient(ellipse 98% 96% at 50% 50%, black 72%, rgba(0,0,0,0.72) 89%, transparent 100%)',
        }}
      >
        {/* Heavily blurred second photo background */}
        {!bgImgError && (
          <img
            src="/images/nandhu-bg.jpg"
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={() => setBgImgError(true)}
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover object-center blur-[54px] saturate-150 brightness-[0.42] select-none"
          />
        )}

        {/* Deep Apple Music espresso-plum atmospheric wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 28% 50%, rgba(229, 201, 154, 0.12) 0%, rgba(22, 8, 13, 0.62) 48%, rgba(11, 7, 9, 0.86) 100%)',
          }}
        />

        {/* Subtle 4-edge seamless vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{ background: SEAMLESS_EDGE_VIGNETTE }}
        />

        {/* Two-column Apple Music stage (1920x1080) */}
        <div className="relative z-10 mx-auto grid h-full w-full max-w-[1520px] grid-cols-1 items-center gap-8 px-10 py-10 md:grid-cols-12 md:gap-12 md:px-20">
          {/* Left Column: Unedited first photo in champagne-gold rounded card + bold title "Azhagiye" only */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center justify-center md:col-span-5"
            style={{ willChange: 'transform, opacity' }}
          >
            <div
              className="relative w-full max-w-[400px] aspect-[4/5] overflow-hidden rounded-[28px] border border-[#E5C99A]/65 bg-[#140C0E]"
              style={{
                boxShadow:
                  '0 28px 72px rgba(0, 0, 0, 0.68), 0 0 44px rgba(229, 201, 154, 0.2)',
              }}
            >
              {!leftImgError && (
                <img
                  src="/images/nandhu-left.jpg"
                  alt="Nandhu"
                  draggable={false}
                  onError={() => setLeftImgError(true)}
                  className="h-full w-full object-cover object-center select-none"
                />
              )}
            </div>

            <h1
              className="mt-7 text-center font-sans text-3xl sm:text-4xl md:text-[42px] font-bold tracking-tight text-[#FFF7F2]"
              style={{
                textShadow:
                  '0 2px 24px rgba(229, 201, 154, 0.26), 0 4px 16px rgba(0, 0, 0, 0.72)',
              }}
            >
              Azhagiye
            </h1>
          </motion.div>

          {/* Right Column: Real-time synced lyrics driven by audio.currentTime */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative h-[56dvh] md:h-[72%] w-full overflow-hidden lyrics-fade-mask md:col-span-7"
            style={{ willChange: 'transform, opacity' }}
          >
            <motion.div
              ref={listRef}
              animate={{ y: trackOffsetY }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-0 top-1/2 flex flex-col items-center px-4 text-center"
              style={{ willChange: 'transform' }}
            >
              {lyrics.map((item, idx) => {
                const st = lineStyles[idx];
                return (
                  <div
                    key={`${item.time}-${idx}`}
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    className="py-3.5 sm:py-4 w-full flex justify-center"
                  >
                    <motion.p
                      animate={{
                        scale: st.scale,
                        opacity: st.opacity,
                      }}
                      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                      className={`max-w-2xl font-sans text-xl sm:text-2xl md:text-[32px] leading-snug tracking-tight ${
                        st.isActive
                          ? 'font-bold text-white'
                          : `font-semibold text-[#FFF7F2]/80 ${st.blurClass}`
                      }`}
                      style={{
                        willChange: 'transform, opacity',
                        textShadow: st.isActive
                          ? '0 0 26px rgba(255, 255, 255, 0.78), 0 0 52px rgba(229, 201, 154, 0.38)'
                          : 'none',
                      }}
                    >
                      {item.line}
                    </motion.p>
                  </div>
                );
              })}
            </motion.div>
          </motion.div>
        </div>
      </div>
    </motion.section>
  );
};
