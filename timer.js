/**
 * Timer - Tracks elapsed time with start/stop/reset.
 */
export class Timer {
    constructor(onTick) {
        this.elapsed = 0;        // milliseconds
        this.intervalId = null;
        this.lastTick = null;
        this.onTick = onTick || (() => { });
    }

    start() {
        if (this.intervalId) return;
        this.lastTick = Date.now();
        this.intervalId = setInterval(() => {
            const now = Date.now();
            this.elapsed += now - this.lastTick;
            this.lastTick = now;
            this.onTick(this.getFormatted());
        }, 1000);
    }

    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    reset() {
        this.stop();
        this.elapsed = 0;
        this.onTick(this.getFormatted());
    }

    setElapsed(ms) {
        this.elapsed = ms;
        this.onTick(this.getFormatted());
    }

    getFormatted() {
        const totalSec = Math.floor(this.elapsed / 1000);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
}
