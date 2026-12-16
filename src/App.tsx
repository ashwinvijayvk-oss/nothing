import React, { useState } from 'react';
import { FallingRosePetals } from './components/FallingRosePetals';
import { Slide1PaperPlane } from './chapters/Slide1PaperPlane';
import { LOVE_STORY } from './config/loveStory';

export const App: React.FC = () => {
  const [petalShower, setPetalShower] = useState({ id: 0, count: 22 });
  const [slideKey, setSlideKey] = useState(0);
  const [readyNotice, setReadyNotice] = useState(false);

  const obsidianTheme = LOVE_STORY.slideThemes[0];

  const triggerPetals = (count = 22) => {
    setPetalShower((prev) => ({ id: prev.id + 1, count }));
  };

  return (
    <main
      className="relative h-[100dvh] w-screen overflow-hidden"
      style={{
        background: obsidianTheme.background,
        transition: 'background 1.1s ease',
      }}
    >
      {/* Slide 1: Cute Anime Candlelight Paper Plane & Full-Screen Living Letter */}
      <Slide1PaperPlane
        key={slideKey}
        onTriggerPetals={triggerPetals}
        onContinue={() => {
          setSlideKey((k) => k + 1);
          setReadyNotice(true);
          window.setTimeout(() => setReadyNotice(false), 3200);
        }}
      />

      {/* Continuous 60fps falling velvet love leaves + shower bursts (z-50 above full-screen letter) */}
      <FallingRosePetals
        showerTriggerId={petalShower.id}
        showerCount={petalShower.count}
      />

      {/* Subtle status toast when testing close during Slide 1 preview */}
      {readyNotice && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-[70] rounded-full border border-[#F3D5A5]/35 bg-[#140C10]/85 backdrop-blur-md px-4 py-1.5 text-xs font-medium text-[#F3D5A5] shadow-lg">
          Letter closed cleanly — ready for Phase 2 whenever you give the go ahead ♡
        </div>
      )}
    </main>
  );
};
