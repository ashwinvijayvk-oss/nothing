/**
 * Centralized relative media paths and timing constants (`public/`).
 * All paths use `./...` so Vite builds work cleanly on root domains,
 * subpaths (e.g. GitHub Pages), and local static previews with zero
 * hardcoded `C:\`, `file:///`, or `localhost` URLs.
 */

export const STAGE_DIMENSIONS = {
  width: 1920,
  height: 1080,
} as const;

export const MEDIA_PATHS = {
  /** Audio track for Slide 3 ("Pattuma" in `public/audio/`) */
  soundtrack: './audio/Pattuma (Tamil)(KoshalWorld.Com).mp3',

  /** Background audio track for Slide 4 ("Azhagiye" in `public/audio/`) */
  portraitsSoundtrack: './audio/Azhagiye.mp3',

  /** Slide 1 -> Slide 2 holding-hands transition artwork */
  holdingHandsImage: './images/holding-hands-transition.png',

  /** Slide 2 cake scene artwork */
  cakeSceneImage: './images/cake-blow-cut-scene.png',

  /** Slide 2 -> Slide 3 golden gate transition video (`Video Project 2 (1).mp4`) */
  gateTransitionVideo: './videos/memories-gate-transition.mp4',

  /** Sequential non-repeating uncropped clips for Slide 3 (Clip 1 -> Clip 9) */
  lyricsClips: [
    './videos/clip-1.mp4',
    './videos/clip-2.mp4',
    './videos/clip-3.mp4',
    './videos/clip-4.mp4',
    './videos/clip-5.mp4',
    './videos/clip-6.mp4',
    './videos/clip-7.mp4',
    './videos/clip-8.mp4',
    './videos/clip-9.mp4',
  ] as const,

  /** Interstitial Private Gallery background video (`landing.html`) */
  landingVideo:
    'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260819_212700_3bb9329b-5c50-4257-a09b-ca85cf3654a3.mp4',

  /** Self-contained WebGL2 NANDHANA portrait ring portfolio (`nandhana-portraits.html`) */
  portraitsPortfolio: './nandhana-portraits.html',
} as const;

/** Best-known chorus/pallavi start & end window for Slide 4 "Azhagiye.mp3". */
export const AZHAGIYEE_START_SECONDS = 30;
export const AZHAGIYEE_END_SECONDS = 0; // 0 = loop back to AZHAGIYEE_START_SECONDS at song end

/**
 * Clip-bound audio window for "Pattuma" (Anirudh Ravichander, Ananthakrrishnan).
 * `clipStartSec` = 133.0 (2:13 — start of "Sokka thangamadi...")
 * `clipEndSec`   = 0 to auto-end smoothly when audio finishes.
 */
export const SONG_TIMING = {
  clipStartSec: 133.0,
  clipEndSec: 0,
  fadeOutMs: 1000,
  lyricLeadMs: 400,
} as const;
