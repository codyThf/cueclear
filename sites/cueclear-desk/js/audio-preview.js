/**
 * Procedural Web Audio API Motif Previewer & Cue-Slice Synth.
 *
 * Synthesizes 100% original, royalty-free ambient/electronic/acoustic studio previews
 * directly in the browser with zero external audio files or third-party requests.
 */
export class AudioPreviewer {
  static PROFILES = {
    "TRK-01": {
      name: "Harbor Fog",
      bpm: 88,
      notes: [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63], // D minor Rhodes swell
      wave: "triangle",
      bars: [22, 34, 48, 62, 54, 70, 82, 64, 58, 76, 88, 72, 60, 44, 68, 78, 62, 52, 40, 34, 56, 66, 48, 36],
    },
    "TRK-02": {
      name: "Night Ferry",
      bpm: 96,
      notes: [185.0, 220.0, 277.18, 220.0, 246.94, 277.18, 329.63, 277.18], // F#m nocturnal cello pulse
      wave: "sawtooth",
      bars: [30, 52, 44, 66, 74, 58, 42, 68, 86, 78, 64, 50, 72, 84, 66, 54, 46, 62, 70, 58, 44, 52, 40, 28],
    },
    "TRK-03": {
      name: "Glass Pier",
      bpm: 112,
      notes: [220.0, 261.63, 329.63, 392.0, 440.0, 523.25, 659.25, 523.25], // Am tape arpeggio
      wave: "sine",
      bars: [18, 42, 58, 76, 90, 82, 68, 54, 74, 92, 86, 72, 60, 78, 94, 80, 66, 52, 68, 74, 58, 46, 34, 24],
    },
    "TRK-04": {
      name: "Static Over Kowloon",
      bpm: 124,
      notes: [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 311.13], // Cm neon modular synth
      wave: "square",
      bars: [46, 72, 64, 88, 94, 76, 84, 96, 70, 88, 92, 78, 64, 90, 82, 74, 88, 94, 72, 66, 80, 68, 54, 42],
    },
  };

  constructor() {
    this.ctx = null;
    this.timer = null;
    this.playingTrackId = null;
    this.step = 0;
  }

  getBars(trackId) {
    return AudioPreviewer.PROFILES[trackId]?.bars || AudioPreviewer.PROFILES["TRK-01"].bars;
  }

  isPlaying(trackId) {
    return this.playingTrackId === trackId;
  }

  stop(onStateChange) {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.playingTrackId = null;
    this.step = 0;
    onStateChange?.(null, 0);
  }

  toggle(trackId, onStateChange) {
    if (this.playingTrackId === trackId) {
      this.stop(onStateChange);
      return false;
    }
    this.stop();
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) {
      return false;
    }
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    const profile = AudioPreviewer.PROFILES[trackId] || AudioPreviewer.PROFILES["TRK-01"];
    this.playingTrackId = trackId;
    this.step = 0;
    const stepMs = Math.round((60 / profile.bpm) * 500);

    const playStep = () => {
      if (this.playingTrackId !== trackId) return;
      const freq = profile.notes[this.step % profile.notes.length];
      this.playTone(freq, profile.wave, stepMs / 1000);
      onStateChange?.(trackId, this.step);
      this.step += 1;
      if (this.step >= 16) {
        this.stop(onStateChange);
      }
    };

    playStep();
    this.timer = setInterval(playStep, stepMs);
    return true;
  }

  playTone(freq, waveType, durSec) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = waveType;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(waveType === "square" ? 1100 : 1650, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.065, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.2, durSec * 1.4));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + Math.max(0.22, durSec * 1.5));
  }
}
