/**
 * Procedural Web Audio SFX Engine for AGENT 0-1 v2
 * สร้างเสียงเอฟเฟกต์การ์ดเกมแบบเรียลไทม์ ไม่ต้องโหลดไฟล์ MP3 ภายนอก
 */
const MUTE_KEY = "agent01_sfx_muted_v2";

class SfxEngine {
  constructor() {
    this.ctx = null;
    this.muted = this._loadMute();
  }

  _loadMute() {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      // ignore
    }
    if (!this.muted) this.click();
    return this.muted;
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = "sine", gainVal = 0.12, delay = 0, slideTo = null) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this._tone(680, 0.045, "triangle", 0.07, 0, 420);
  }

  cardHover() {
    this._tone(520, 0.03, "sine", 0.035, 0, 620);
  }

  cardPlay() {
    this._tone(240, 0.14, "triangle", 0.12, 0, 680);
    this._tone(540, 0.09, "sine", 0.07, 0.04, 880);
  }

  snapSlam() {
    // Dramatic bass drop + metallic spy sting
    this._tone(135, 0.38, "sawtooth", 0.16, 0, 42);
    this._tone(440, 0.16, "triangle", 0.11, 0.05, 880);
    this._tone(660, 0.24, "sine", 0.10, 0.11, 990);
  }

  bluffAlert() {
    this._tone(740, 0.12, "square", 0.07, 0);
    this._tone(580, 0.16, "square", 0.07, 0.13);
  }

  lockSuccess() {
    this._tone(523.25, 0.11, "triangle", 0.11, 0);
    this._tone(659.25, 0.12, "triangle", 0.11, 0.08);
    this._tone(783.99, 0.18, "triangle", 0.12, 0.16);
    this._tone(1046.5, 0.28, "sine", 0.11, 0.24);
  }

  lockFail() {
    this._tone(260, 0.16, "sawtooth", 0.09, 0, 170);
    this._tone(170, 0.26, "sawtooth", 0.09, 0.14, 110);
  }

  rollSuspense() {
    for (let i = 0; i < 7; i++) {
      this._tone(320 + i * 45, 0.045, "triangle", 0.06, i * 0.11);
    }
  }

  cardFlip() {
    this._tone(380, 0.11, "sine", 0.09, 0, 760);
  }

  winRound() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this._tone(n, 0.22, "triangle", 0.11, idx * 0.09));
  }

  loseRound() {
    this._tone(310, 0.18, "triangle", 0.09, 0, 240);
    this._tone(220, 0.30, "triangle", 0.09, 0.16, 150);
  }

  chipClink() {
    this._tone(1480, 0.06, "sine", 0.06, 0, 1760);
    this._tone(1860, 0.07, "sine", 0.05, 0.05, 2090);
  }
}

export const sfx = new SfxEngine();
