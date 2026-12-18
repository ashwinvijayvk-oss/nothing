export interface AudioControllerSnapshot {
  currentSrc: string | null;
  currentTitle: string;
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  missingNote: string | null;
}

type AudioListener = (snapshot: AudioControllerSnapshot) => void;

/**
 * Direct, single-instance native HTML5 Audio controller (zero Web Audio gain-node routing).
 * Ensures only one track ever plays at a time and reports clear inline status if an MP3 404s.
 */
class AudioController {
  private audio: HTMLAudioElement;
  private listeners = new Set<AudioListener>();
  private progressRaf: number | null = null;
  private playToken = 0;

  private state: AudioControllerSnapshot = {
    currentSrc: null,
    currentTitle: '',
    isPlaying: false,
    isMuted: false,
    currentTime: 0,
    duration: 0,
    missingNote: null,
  };

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.volume = 0.85;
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

  private emit() {
    const snap = { ...this.state };
    this.listeners.forEach((fn) => fn(snap));
  }

  /**
   * Plays a track immediately inside a user gesture or slide/photo change.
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
      if (!isSameTrack || !this.audio.src) {
        this.audio.src = src;
        this.audio.loop = loop;
        this.audio.volume = this.state.isMuted ? 0 : 0.85;
        this.audio.load();
      } else {
        this.audio.loop = loop;
        this.audio.volume = this.state.isMuted ? 0 : 0.85;
      }

      const playPromise = this.audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (token !== this.playToken) return;
          this.state.isPlaying = false;
          this.stopRaf();
          // Verify whether the file actually exists or is missing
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

  togglePlayPause(): void {
    if (!this.state.currentSrc) return;
    if (this.audio.paused) {
      this.playTrack(this.state.currentSrc, this.state.currentTitle, this.audio.loop);
    } else {
      try {
        this.audio.pause();
      } catch {
        // Ignore pause error
      }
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
    const maxDur = Number.isFinite(this.audio.duration) && this.audio.duration > 0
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

  toggleMute(): void {
    this.state.isMuted = !this.state.isMuted;
    this.audio.volume = this.state.isMuted ? 0 : 0.85;
    this.emit();
  }
}

export const audioController = new AudioController();
