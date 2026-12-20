export interface AudioControllerSnapshot {
  currentSrc: string | null;
  currentTitle: string;
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  missingNote: string | null;
}

type AudioListener = (snapshot: AudioControllerSnapshot) => void;

/**
 * Single-instance HTML5 Audio controller with optional Web Audio AnalyserNode
 * for real-time bass energy sampling. Ensures only one track plays at a time
 * and degrades gracefully if an MP3 asset is missing.
 */
class AudioController {
  private audio: HTMLAudioElement;
  private listeners = new Set<AudioListener>();
  private progressRaf: number | null = null;
  private playToken = 0;
  private fadeRaf: number | null = null;

  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private mediaSourceConnected = false;
  private smoothedBass = 0;

  private state: AudioControllerSnapshot = {
    currentSrc: null,
    currentTitle: '',
    isPlaying: false,
    isMuted: false,
    volume: 1.0,
    currentTime: 0,
    duration: 0,
    missingNote: null,
  };

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.volume = this.state.volume;
    this.attachEvents();
  }

  private attachEvents() {
    this.audio.addEventListener('loadedmetadata', () => {
      this.state.duration = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
      this.emit();
    });

    this.audio.addEventListener('timeupdate', () => {
      this.state.currentTime = this.audio.currentTime || 0;
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this.state.duration = this.audio.duration;
      }
      this.emit();
    });

    this.audio.addEventListener('play', () => {
      this.state.isPlaying = true;
      this.state.missingNote = null;
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => undefined);
      }
      this.startRaf();
      this.emit();
    });

    this.audio.addEventListener('pause', () => {
      this.state.isPlaying = false;
      this.stopRaf();
      this.emit();
    });

    this.audio.addEventListener('ended', () => {
      if (!this.audio.loop) {
        this.state.isPlaying = false;
        this.stopRaf();
        this.emit();
      }
    });

    this.audio.addEventListener('error', () => {
      if (!this.state.currentSrc) return;
      this.state.isPlaying = false;
      this.stopRaf();
      this.state.missingNote = `Add ${this.state.currentSrc} to hear ${this.state.currentTitle || 'this track'}`;
      this.emit();
    });
  }

  private ensureAnalyser(): boolean {
    if (this.analyser) {
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => undefined);
      }
      return true;
    }
    if (this.mediaSourceConnected) return false;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      source.connect(analyser);
      analyser.connect(ctx.destination);

      this.audioCtx = ctx;
      this.analyser = analyser;
      this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.mediaSourceConnected = true;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      return true;
    } catch {
      this.mediaSourceConnected = true;
      return false;
    }
  }

  /**
   * Returns normalized bass energy [0..1] via Web Audio API AnalyserNode.
   * Safe no-op (returns 0) when audio is paused or unavailable.
   */
  getBassLevel(): number {
    if (!this.isAudioElementPlaying()) {
      this.smoothedBass *= 0.88;
      return this.smoothedBass;
    }
    if (!this.ensureAnalyser() || !this.analyser || !this.freqBins) {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    const binCount = Math.min(10, this.freqBins.length);
    if (binCount === 0) return 0;

    let sum = 0;
    for (let i = 0; i < binCount; i += 1) {
      sum += this.freqBins[i];
    }
    const raw = sum / (binCount * 255);
    this.smoothedBass = this.smoothedBass * 0.72 + raw * 0.28;
    return this.smoothedBass;
  }

  private startRaf() {
    if (this.progressRaf !== null) return;
    const tick = () => {
      if (this.audio.paused) {
        this.progressRaf = null;
        return;
      }
      this.state.currentTime = this.audio.currentTime || 0;
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this.state.duration = this.audio.duration;
      }
      this.emit();
      this.progressRaf = requestAnimationFrame(tick);
    };
    this.progressRaf = requestAnimationFrame(tick);
  }

  private stopRaf() {
    if (this.progressRaf !== null) {
      cancelAnimationFrame(this.progressRaf);
      this.progressRaf = null;
    }
  }

  subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AudioControllerSnapshot {
    return { ...this.state };
  }

  getCurrentTime(): number {
    return Number.isFinite(this.audio.currentTime) ? this.audio.currentTime : this.state.currentTime;
  }

  isAudioElementPlaying(): boolean {
    return !this.audio.paused && !this.audio.ended && this.audio.readyState >= 2;
  }

  hasLoadedAudio(): boolean {
    return Number.isFinite(this.audio.duration) && this.audio.duration > 0;
  }

  private emit() {
    const snap = { ...this.state };
    this.listeners.forEach((fn) => fn(snap));
  }

  /**
   * Plays a track immediately inside a user gesture or slide change.
   * Stops and resets any previous track first so two songs never overlap.
   */
  playTrack(src: string, title: string, loop = true): void {
    this.playToken += 1;
    const token = this.playToken;

    const isSameTrack = this.state.currentSrc === src;
    if (!isSameTrack) {
      try {
        this.audio.pause();
        this.audio.currentTime = 0;
      } catch {
        // Ignore reset failure
      }
    }

    this.state.currentSrc = src;
    this.state.currentTitle = title;
    this.state.missingNote = null;
    if (!isSameTrack) {
      this.state.currentTime = 0;
      this.state.duration = 0;
    }

    try {
      const effectiveVol = this.state.isMuted ? 0 : this.state.volume;
      if (!isSameTrack || !this.audio.src) {
        this.audio.src = src;
        this.audio.loop = loop;
        this.audio.volume = effectiveVol;
        this.audio.load();
      } else {
        this.audio.loop = loop;
        this.audio.volume = effectiveVol;
      }

      const playPromise = this.audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (token !== this.playToken) return;
          this.state.isPlaying = false;
          this.stopRaf();
          void this.verifyTrackExists(src, title, token);
          this.emit();
        });
      }
    } catch {
      this.state.isPlaying = false;
      this.stopRaf();
      this.state.missingNote = `Add ${src} to hear ${title}`;
      this.emit();
    }
  }

  private async verifyTrackExists(src: string, title: string, token: number) {
    try {
      if (src.startsWith('blob:')) return;
      const res = await fetch(src, { method: 'HEAD' });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      const missing = !res.ok || ct.includes('text/html') || ct.includes('application/json');
      if (token === this.playToken && missing) {
        this.state.missingNote = `Add ${src} to hear ${title}`;
        this.emit();
      }
    } catch {
      if (token === this.playToken) {
        this.state.missingNote = `Add ${src} to hear ${title}`;
        this.emit();
      }
    }
  }

  private cancelFade() {
    if (this.fadeRaf !== null) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }
  }

  /**
   * Starts a track from a specific offset (e.g. SONG_CLIP_START) with optional looping.
   * Cancels any in-flight fade-out and restores target volume immediately.
   */
  playTrackFrom(src: string, title: string, startTimeSec: number, loop = false): void {
    this.cancelFade();
    this.playToken += 1;
    const token = this.playToken;

    const targetStart = Math.max(0, Number.isFinite(startTimeSec) ? startTimeSec : 0);
    const effectiveVol = this.state.isMuted ? 0 : this.state.volume;
    const isSameTrack = this.state.currentSrc === src;

    this.state.currentSrc = src;
    this.state.currentTitle = title;
    this.state.missingNote = null;

    try {
      this.audio.muted = false;
      this.audio.loop = loop;
      this.audio.volume = 0;
      if (!isSameTrack || !this.audio.src) {
        this.audio.src = src;
        this.audio.load();
      }

      const rampIn = () => {
        if (token !== this.playToken) return;
        const targetVol = this.state.isMuted ? 0 : (this.state.volume || 1.0);
        this.audio.muted = this.state.isMuted;
        const startTime = performance.now();
        const durationMs = 450;
        const step = (now: number) => {
          if (token !== this.playToken || this.audio.paused) return;
          const t = Math.min(1, (now - startTime) / durationMs);
          this.audio.volume = Math.max(0, Math.min(1, targetVol * t));
          if (t < 1) {
            this.fadeRaf = requestAnimationFrame(step);
          } else {
            this.fadeRaf = null;
          }
        };
        this.cancelFade();
        this.fadeRaf = requestAnimationFrame(step);
      };

      const doPlay = () => {
        try {
          this.audio.currentTime = targetStart;
        } catch {
          // Metadata may not be ready yet; handled on loadedmetadata below
        }
        this.state.currentTime = targetStart;
        const playPromise = this.audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              rampIn();
            })
            .catch(() => {
              if (token !== this.playToken) return;
              this.state.isPlaying = false;
              this.audio.volume = effectiveVol;
              this.stopRaf();
              void this.verifyTrackExists(src, title, token);
              this.emit();
            });
        }
      };

      if (this.audio.readyState >= 1) {
        doPlay();
      } else {
        const onReady = () => {
          this.audio.removeEventListener('loadedmetadata', onReady);
          if (token !== this.playToken) return;
          doPlay();
        };
        this.audio.addEventListener('loadedmetadata', onReady);
      }
    } catch {
      this.state.isPlaying = false;
      this.stopRaf();
      this.state.missingNote = `Add ${src} to hear ${title}`;
      this.emit();
    }
  }

  /**
   * Smoothly ramps audio.volume down to 0 over durationMs, pauses playback,
   * and restores the user's saved volume afterward for future replays.
   */
  fadeOutAndPause(durationMs = 800): void {
    this.cancelFade();
    if (this.audio.paused || this.state.isMuted) {
      this.pause();
      return;
    }

    const startVol = this.audio.volume;
    const savedVol = this.state.volume;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / Math.max(1, durationMs));
      this.audio.volume = Math.max(0, startVol * (1 - t));
      if (t < 1) {
        this.fadeRaf = requestAnimationFrame(step);
      } else {
        this.fadeRaf = null;
        this.pause();
        this.audio.volume = this.state.isMuted ? 0 : savedVol;
      }
    };

    this.fadeRaf = requestAnimationFrame(step);
  }

  pause(): void {
    this.cancelFade();
    try {
      this.audio.pause();
    } catch {
      // Ignore pause error
    }
  }

  togglePlayPause(): void {
    if (!this.state.currentSrc) return;
    if (this.audio.paused) {
      this.playTrack(this.state.currentSrc, this.state.currentTitle, this.audio.loop);
    } else {
      this.pause();
    }
  }

  stop(): void {
    this.playToken += 1;
    try {
      this.audio.pause();
      this.audio.currentTime = 0;
    } catch {
      // Ignore stop error
    }
    this.state.isPlaying = false;
    this.state.currentTime = 0;
    this.stopRaf();
    this.emit();
  }

  seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    const maxDur =
      Number.isFinite(this.audio.duration) && this.audio.duration > 0
        ? this.audio.duration
        : this.state.duration;
    const clamped = Math.max(0, Math.min(maxDur || seconds, seconds));
    try {
      this.audio.currentTime = clamped;
      this.state.currentTime = clamped;
      this.emit();
    } catch {
      // Ignore seek when metadata unavailable
    }
  }

  setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.state.volume = clamped;
    this.state.isMuted = clamped === 0;
    this.audio.muted = this.state.isMuted;
    this.audio.volume = clamped;
    this.emit();
  }

  getVolume(): number {
    return this.state.volume;
  }

  toggleMute(): void {
    this.state.isMuted = !this.state.isMuted;
    this.audio.muted = this.state.isMuted;
    this.audio.volume = this.state.isMuted ? 0 : this.state.volume || 1.0;
    this.emit();
  }
}

export const audioController = new AudioController();
