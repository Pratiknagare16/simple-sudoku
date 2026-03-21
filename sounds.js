/**
 * SoundManager - Web Audio API sound effects.
 * Generates tones procedurally (no external audio files needed).
 */
export class SoundManager {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch { /* Audio not available */ }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    }

    /** Play a single tone. */
    tone(freq, duration = 0.08, type = 'sine', vol = 0.18) {
        if (!this.enabled || !this.ctx) return;
        this.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        osc.type = type;
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.start(this.ctx.currentTime);
        osc.stop(this.ctx.currentTime + duration);
    }

    click() { this.tone(900, 0.04); }
    place() { this.tone(660, 0.1); }
    error() { this.tone(200, 0.2, 'square', 0.12); }
    erase() { this.tone(440, 0.06, 'triangle', 0.14); }
    pencil() { this.tone(1200, 0.03, 'sine', 0.08); }
    hint() { this.tone(880, 0.08); setTimeout(() => this.tone(1100, 0.12), 100); }

    win() {
        [523, 659, 784, 1047].forEach((f, i) =>
            setTimeout(() => this.tone(f, 0.5, 'sine', 0.2), i * 150)
        );
    }

    toggle() {
        this.enabled = !this.enabled;
        return this.enabled;
    }
}
