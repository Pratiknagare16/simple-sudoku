/**
 * StorageManager - localStorage wrapper for game state, settings, and leaderboard.
 */
export class StorageManager {
    constructor(prefix = 'sudoku_pro_') {
        this.prefix = prefix;
    }

    _key(name) { return this.prefix + name; }

    /* ---- Game Save / Load ---- */

    saveGame(state) {
        try {
            localStorage.setItem(this._key('game'), JSON.stringify(state));
        } catch { /* quota exceeded – silently fail */ }
    }

    loadGame() {
        try {
            const raw = localStorage.getItem(this._key('game'));
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    }

    hasSavedGame() {
        return localStorage.getItem(this._key('game')) !== null;
    }

    clearGame() {
        localStorage.removeItem(this._key('game'));
    }

    /* ---- Settings ---- */

    saveSettings(settings) {
        try {
            localStorage.setItem(this._key('settings'), JSON.stringify(settings));
        } catch { /* ignore */ }
    }

    loadSettings() {
        try {
            const raw = localStorage.getItem(this._key('settings'));
            return raw ? JSON.parse(raw) : { theme: 'dark', sound: true };
        } catch { return { theme: 'dark', sound: true }; }
    }

    /* ---- Leaderboard ---- */

    getLeaderboard() {
        try {
            const raw = localStorage.getItem(this._key('leaderboard'));
            return raw ? JSON.parse(raw) : { easy: [], medium: [], hard: [] };
        } catch { return { easy: [], medium: [], hard: [] }; }
    }

    addScore(difficulty, entry) {
        const lb = this.getLeaderboard();
        if (!lb[difficulty]) lb[difficulty] = [];
        lb[difficulty].push(entry);
        lb[difficulty].sort((a, b) => b.score - a.score);
        lb[difficulty] = lb[difficulty].slice(0, 10); // keep top 10
        try {
            localStorage.setItem(this._key('leaderboard'), JSON.stringify(lb));
        } catch { /* ignore */ }
        return lb;
    }
}
