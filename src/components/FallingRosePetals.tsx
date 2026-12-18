import React, { useEffect, useId, useState } from 'react';
import { motion } from 'framer-motion';

interface AmbientLeaf {
  id: number;
  leftPercent: number;
  size: number;
  duration: number;
  delay: number;
  swayAmp: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  blurPx: number;
  opacity: number;
}

interface BurstLeaf {
  id: number;
  leftPercent: number;
  size: number;
  duration: number;
  delay: number;
  swayAmp: number;
  rotZ: number;
  blurPx: number;
  opacity: number;
}

interface ShowerBurst {
  id: number;
  leaves: BurstLeaf[];
}

// 25 continuous ambient Love Leaves with varied sizes, depths, and 3D tumble angles
const AMBIENT_LEAVES: AmbientLeaf[] = Array.from({ length: 25 }, (_, i) => {
  const s1 = ((i * 733 + 19) % 100) / 100;
  const s2 = ((i * 419 + 47) % 100) / 100;
  const isForeground = i % 3 !== 0;

  return {
    id: i,
    leftPercent: 2 + ((i * 4.1 + s1 * 5) % 96),
    size: isForeground ? 17 + s2 * 10 : 12 + s2 * 6,
    duration: isForeground ? 11.5 + s1 * 5.2 : 14.5 + s1 * 5.5,
    delay: -(s2 * 15),
    swayAmp: (i % 2 === 0 ? 1 : -1) * (24 + s1 * 34),
    rotX: 38 + s2 * 120,
    rotY: 54 + s1 * 150,
    rotZ: (i % 2 === 0 ? 1 : -1) * (160 + s2 * 200),
    blurPx: isForeground ? 0 : 1.3 + s1 * 1.4,
    opacity: isForeground ? 0.86 : 0.5,
  };
});

function createShowerBurst(burstId: number, count = 22): BurstLeaf[] {
  return Array.from({ length: count }, (_, i) => {
    const s1 = ((burstId * 9301 + i * 49297 + 233280) % 233280) / 233280;
    const s2 = ((burstId * 4391 + i * 19393 + 91823) % 100000) / 100000;
    const isForeground = i % 3 !== 0;

    return {
      id: i,
      leftPercent: 3 + ((i / count) * 94 + s1 * 5) % 95,
      size: isForeground ? 19 + s2 * 10 : 13 + s2 * 6,
      duration: 1.1 + s1 * 0.45,
      delay: (i % 7) * 0.04,
      swayAmp: (s1 > 0.5 ? 1 : -1) * (24 + s2 * 38),
      rotZ: (s1 > 0.5 ? 1 : -1) * (180 + s2 * 190),
      blurPx: isForeground ? 0 : 1.5,
      opacity: isForeground ? 0.92 : 0.56,
    };
  });
}

/**
 * Crisp heart-shaped Love Leaf silhouette with velvet-crimson to rose-gold gradient
 * and a delicate center leaf vein highlight.
 */
const LoveLeafShape: React.FC<{ size: number; gradId: string }> = ({ size, gradId }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    style={{ filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.36))' }}
    aria-hidden="true"
  >
    <path
      d="M 16 29.5 C 16 29.5 3.5 20.5 3.5 11.2 C 3.5 5.6 7.8 2.6 12.1 4.2 C 14.3 5 15.4 6.6 16 8.4 C 16.6 6.6 17.7 5 19.9 4.2 C 24.2 2.6 28.5 5.6 28.5 11.2 C 28.5 20.5 16 29.5 16 29.5 Z"
      fill={`url(#${gradId})`}
      stroke="rgba(243, 213, 165, 0.28)"
      strokeWidth="0.7"
    />
    {/* Subtle center leaf vein highlight */}
    <path
      d="M 16 9.2 Q 15.4 17.5 16 27.2"
      stroke="rgba(255, 224, 216, 0.42)"
      strokeWidth="0.85"
      strokeLinecap="round"
    />
    <path
      d="M 15.8 14.5 Q 12.5 12.6 10.6 10.8 M 16.1 17.5 Q 19.4 15.4 21.4 13.4"
      stroke="rgba(255, 224, 216, 0.26)"
      strokeWidth="0.65"
      strokeLinecap="round"
    />
  </svg>
);

interface FallingRosePetalsProps {
  showerTriggerId?: number;
  showerCount?: number;
  visible?: boolean;
  edgesOnly?: boolean;
}

/**
 * Always-present, 60fps GPU-composited falling Love Leaves (heart-shaped rose petals)
 * with 3D tumbling, depth-of-field blur, and slide-transition showers.
 */
export const FallingRosePetals: React.FC<FallingRosePetalsProps> = ({
  showerTriggerId = 0,
  showerCount = 22,
  visible = true,
  edgesOnly = false,
}) => {
  const gradId = useId().replace(/:/g, '');
  const [bursts, setBursts] = useState<ShowerBurst[]>([]);

  useEffect(() => {
    if (!visible || showerTriggerId <= 0) return;

    const newBurst: ShowerBurst = {
      id: showerTriggerId,
      leaves: createShowerBurst(showerTriggerId, showerCount),
    };
    setBursts((prev) => [...prev.slice(-1), newBurst]);

    const timer = window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== showerTriggerId));
    }, 1750);

    return () => window.clearTimeout(timer);
  }, [showerTriggerId, showerCount, visible]);

  if (!visible) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.65, ease: 'easeOut' }}
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      style={{ perspective: '800px', willChange: 'opacity' }}
      aria-hidden="true"
    >
      {/* Shared gradient definition */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="15%" y1="10%" x2="88%" y2="95%">
            <stop offset="0%" stopColor="#F28BA0" />
            <stop offset="48%" stopColor="#D43B5C" />
            <stop offset="100%" stopColor="#7D142C" />
          </linearGradient>
        </defs>
      </svg>

      {/* Continuous ambient falling Love Leaves */}
      {AMBIENT_LEAVES.map((leaf) => {
        const edgeLeft =
          leaf.id % 2 === 0
            ? 1.5 + (leaf.leftPercent % 11)
            : 87.5 + (leaf.leftPercent % 11);
        const resolvedLeft = edgesOnly ? edgeLeft : leaf.leftPercent;

        return (
          <motion.div
            key={`amb-${leaf.id}`}
            initial={{
              y: '-10vh',
              x: 0,
              rotateX: 0,
              rotateY: 0,
              rotateZ: 0,
              opacity: 0,
            }}
            animate={{
              y: '112vh',
              x: [0, leaf.swayAmp, -leaf.swayAmp * 0.65, leaf.swayAmp * 0.45, 0],
              rotateX: [0, leaf.rotX, leaf.rotX * 2],
              rotateY: [0, leaf.rotY, leaf.rotY * 1.8],
              rotateZ: [0, leaf.rotZ * 0.5, leaf.rotZ],
              opacity: [0, leaf.opacity, leaf.opacity, 0],
            }}
            transition={{
              duration: leaf.duration,
              delay: leaf.delay,
              repeat: Infinity,
              ease: 'linear',
              opacity: {
                duration: leaf.duration,
                delay: leaf.delay,
                repeat: Infinity,
                times: [0, 0.08, 0.88, 1],
              },
            }}
            style={{
              position: 'absolute',
              left: `${resolvedLeft}%`,
              top: 0,
              filter: leaf.blurPx > 0 ? `blur(${leaf.blurPx}px)` : undefined,
              willChange: 'transform, opacity',
            }}
          >
            <LoveLeafShape size={leaf.size} gradId={gradId} />
          </motion.div>
        );
      })}

      {/* Extra lush shower bursts on slide changes & paper unfold */}
      {bursts.map((burst) => (
        <React.Fragment key={burst.id}>
          {burst.leaves.map((leaf) => (
            <motion.div
              key={`burst-${burst.id}-${leaf.id}`}
              initial={{
                y: '-10vh',
                x: 0,
                rotateZ: 0,
                rotateX: 0,
                scale: 0.9,
                opacity: 0,
              }}
              animate={{
                y: '112vh',
                x: [0, leaf.swayAmp, -leaf.swayAmp * 0.6, leaf.swayAmp * 0.35, 0],
                rotateZ: leaf.rotZ,
                rotateX: 155,
                scale: [0.95, 1.12, 0.95],
                opacity: [0, leaf.opacity, leaf.opacity, 0],
              }}
              transition={{
                duration: leaf.duration,
                delay: leaf.delay,
                ease: [0.22, 1, 0.36, 1],
                opacity: {
                  duration: leaf.duration,
                  delay: leaf.delay,
                  times: [0, 0.14, 0.82, 1],
                },
              }}
              style={{
                position: 'absolute',
                left: `${leaf.leftPercent}%`,
                top: 0,
                filter: leaf.blurPx > 0 ? `blur(${leaf.blurPx}px)` : undefined,
                willChange: 'transform, opacity',
              }}
            >
              <LoveLeafShape size={leaf.size} gradId={gradId} />
            </motion.div>
          ))}
        </React.Fragment>
      ))}
    </motion.div>
  );
};
