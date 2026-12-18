import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  HoldingHandsTransition,
  type HoldingHandsBeat,
} from './components/HoldingHandsTransition';
import {
  MemoriesGateTransition,
  type GateTransitionPhase,
} from './components/MemoriesGateTransition';
import { FallingRosePetals } from './components/FallingRosePetals';
import { Slide1PaperPlane } from './chapters/Slide1PaperPlane';
import { Slide2CandleBlow } from './chapters/Slide2CandleBlow';
import { Slide3AzhagiyeLyrics } from './chapters/Slide3AzhagiyeLyrics';
import { LOVE_STORY } from './config/loveStory';

type AppStage = 'slide1' | 'transition1to2' | 'slide2' | 'gate2to3' | 'slide3';

export const App: React.FC = () => {
  const [petalShower, setPetalShower] = useState({ id: 0, count: 22 });
  const [stage, setStage] = useState<AppStage>('slide1');
  const [transitionBeat, setTransitionBeat] = useState<HoldingHandsBeat | null>(null);
  const [gatePhase, setGatePhase] = useState<GateTransitionPhase | null>(null);

  const transitionTimersRef = useRef<number[]>([]);

  const clearTransitionTimers = useCallback(() => {
    transitionTimersRef.current.forEach((id) => window.clearTimeout(id));
    transitionTimersRef.current = [];
  }, []);

  // Preload Phase 2 & Phase 3 images early for zero-flash transitions
  useEffect(() => {
    [
      '/images/holding-hands-transition.png',
      '/images/cake-blow-cut-scene.png',
      '/images/nandhu-left.jpg',
      '/images/nandhu-bg.jpg',
    ].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    return () => {
      clearTransitionTimers();
    };
  }, [clearTransitionTimers]);

  const triggerPetals = useCallback((count = 22) => {
    setPetalShower((prev) => ({ id: prev.id + 1, count }));
  }, []);

  // Beat A (0.0s–0.5s): Soft close + warm champagne-gold mist
  // Beat B (0.5s–2.2s): Holding-hands walk + drifting petals + glowing caption
  // Beat C (2.2s–2.8s): Smooth crossfade reveal into Slide 2 cake scene
  const handleBeginSlide1Close = useCallback(() => {
    clearTransitionTimers();
    setTransitionBeat('mist');

    const beatBTimer = window.setTimeout(() => {
      setTransitionBeat('walk');
      triggerPetals(16);
    }, 500);

    const beatCTimer = window.setTimeout(() => {
      setStage('slide2');
      setTransitionBeat('reveal');
    }, 2200);

    const finishTimer = window.setTimeout(() => {
      setTransitionBeat(null);
    }, 2850);

    transitionTimersRef.current.push(beatBTimer, beatCTimer, finishTimer);
  }, [clearTransitionTimers, triggerPetals]);

  // Slide 2 ("Into Memories ✨") -> smooth 5s crossfade into Golden Gate video (no rose petals)
  const handleEnterMemoriesGate = useCallback(() => {
    if (gatePhase !== null) return;
    clearTransitionTimers();
    setGatePhase('entering');

    const swapTimer = window.setTimeout(() => {
      setStage('gate2to3');
      setGatePhase('playing');
    }, 5050);

    transitionTimersRef.current.push(swapTimer);
  }, [clearTransitionTimers, gatePhase]);

  // Gate finishes -> smooth 0.8s ease-out crossfade straight into Slide 3 ("Azhagiye" synced lyrics)
  const handleGateComplete = useCallback(() => {
    setStage('slide3');
    setGatePhase('exiting');

    const finishTimer = window.setTimeout(() => {
      setGatePhase(null);
    }, 850);

    transitionTimersRef.current.push(finishTimer);
  }, []);

  const activeTheme =
    stage === 'slide3'
      ? LOVE_STORY.slideThemes[2]
      : stage === 'slide2' || stage === 'gate2to3'
        ? LOVE_STORY.slideThemes[1]
        : LOVE_STORY.slideThemes[0];

  const showPetals =
    stage === 'slide3' || (gatePhase === null && stage !== 'gate2to3');

  return (
    <main
      className="relative h-[100dvh] w-screen overflow-hidden"
      style={{
        background: activeTheme.background,
        transition: 'background 1.1s ease',
      }}
    >
      {/* Slide 1: Candlelight Paper Plane & Still Open Letter */}
      {stage === 'slide1' && (
        <Slide1PaperPlane
          onTriggerPetals={triggerPetals}
          onBeginClose={handleBeginSlide1Close}
          onContinue={() => {
            setStage((prev) => (prev === 'slide1' ? 'transition1to2' : prev));
          }}
        />
      )}

      {/* Slide 2: Interactive Hold-to-Blow 19th Birthday Candles & Cake Cutting */}
      {stage === 'slide2' && (
        <>
          <Slide2CandleBlow
            onTriggerPetals={triggerPetals}
            onContinue={handleEnterMemoriesGate}
          />
          {/* Preload Golden Gate transition video silently while on Slide 2 */}
          <video
            src="/videos/memories-gate-transition.mp4"
            preload="auto"
            muted
            playsInline
            className="hidden"
            aria-hidden="true"
          />
        </>
      )}

      {/* Slide 3: Apple Music–style "Azhagiye" Photo & Real-Time Synced Lyrics */}
      {stage === 'slide3' && <Slide3AzhagiyeLyrics />}

      {/* Pretty Holding Hands Transition (Slide 1 -> Slide 2) */}
      {transitionBeat !== null && <HoldingHandsTransition beat={transitionBeat} />}

      {/* Golden Arch Gate Transition Video (Slide 2 -> Slide 3, no people / no petals) */}
      {gatePhase !== null && (
        <MemoriesGateTransition phase={gatePhase} onGateComplete={handleGateComplete} />
      )}

      {/* Continuous 60fps falling velvet love leaves (hidden during gate video, edge-biased on Slide 3) */}
      <FallingRosePetals
        showerTriggerId={petalShower.id}
        showerCount={petalShower.count}
        visible={showPetals}
        edgesOnly={stage === 'slide3'}
      />
    </main>
  );
};
