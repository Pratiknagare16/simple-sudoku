/**
 * App - Entry point. Wires modules, handles keyboard, auto-save.
 */
import { GameState } from './game.js';
import { UIController } from './ui.js';
import { Timer } from './timer.js';
import { SoundManager } from './sounds.js';
import { StorageManager } from './storage.js';

/* ---- Instantiate ---- */
const storage = new StorageManager();
const sounds = new SoundManager();
const game = new GameState();
const ui = new UIController(game, sounds);
const timer = new Timer(formatted => {
    document.getElementById('timerDisplay').textContent = formatted;
});

/* ---- Settings ---- */
const settings = storage.loadSettings();
sounds.enabled = settings.sound;
ui.setTheme(settings.theme);
ui.setSoundIcon(sounds.enabled);

/* ---- Game Events ---- */
game.on('newGame', () => {
    timer.reset();
    timer.start();
    ui.buildBoard();
    ui.refreshBoard();
    autoSave();
});

game.on('cellSelected', () => {
    ui.updateHighlights();
});

game.on('cellDeselected', () => {
    ui.updateHighlights();
});

game.on('cellChanged', () => {
    ui.refreshBoard();
    autoSave();
});

game.on('pencilChanged', () => {
    ui.refreshBoard();
    autoSave();
});

game.on('mistake', ({ r, c }) => {
    ui.animateCellShake(r, c);
    ui.updateStats();
});

game.on('gameComplete', ({ score }) => {
    timer.stop();
    game.elapsedTime = timer.elapsed;
    sounds.win();
    ui.celebrate();
    const time = timer.getFormatted();
    storage.addScore(game.difficulty, { score, time, date: new Date().toLocaleDateString() });
    storage.clearGame();
    setTimeout(() => ui.showWinModal(score, time, game.difficulty), 1200);
});

game.on('gameOver', () => {
    timer.stop();
    sounds.error();
    storage.clearGame();
    setTimeout(() => ui.showGameOverModal(), 600);
});

game.on('puzzleSolved', () => {
    timer.stop();
    ui.refreshBoard();
    storage.clearGame();
});

game.on('solutionChecked', ({ errors }) => {
    if (errors.length) {
        sounds.error();
        ui.animateCheckErrors(errors);
    } else {
        sounds.place();
    }
});

game.on('hintUsed', ({ r, c }) => {
    sounds.hint();
    ui.animateCellPop(r, c);
    ui.refreshBoard();
});

/* ---- UI Button Wiring ---- */
document.getElementById('undoBtn').addEventListener('click', () => { sounds.click(); game.undo(); });
document.getElementById('redoBtn').addEventListener('click', () => { sounds.click(); game.redo(); });
document.getElementById('eraseBtn').addEventListener('click', () => {
    sounds.erase();
    const sel = game.selectedCell;
    if (sel) game.erase(sel.row, sel.col);
});
document.getElementById('pencilBtn').addEventListener('click', () => {
    sounds.click();
    game.isPencilMode = !game.isPencilMode;
    ui.updatePencilBtnState();
});
document.getElementById('hintBtn').addEventListener('click', () => game.getHint());

document.getElementById('newGameBtn').addEventListener('click', () => {
    sounds.click();
    ui.showConfirmModal('Start a new game? Current progress will be lost.', () => {
        game.newGame(game.difficulty);
    });
});
document.getElementById('checkBtn').addEventListener('click', () => { sounds.click(); game.checkSolution(); });
document.getElementById('solveBtn').addEventListener('click', () => {
    sounds.click();
    ui.showConfirmModal('Reveal the solution?', () => game.solvePuzzle());
});

/* Difficulty selector */
document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        sounds.click();
        const diff = btn.dataset.difficulty;
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        ui.showConfirmModal(`Start a new ${diff} game?`, () => game.newGame(diff));
    });
});

/* Theme toggle */
document.getElementById('themeToggle').addEventListener('click', () => {
    sounds.click();
    const newTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    ui.setTheme(newTheme);
    settings.theme = newTheme;
    storage.saveSettings(settings);
});

/* Sound toggle */
document.getElementById('soundToggle').addEventListener('click', () => {
    const enabled = sounds.toggle();
    ui.setSoundIcon(enabled);
    settings.sound = enabled;
    storage.saveSettings(settings);
});

/* Leaderboard */
document.getElementById('leaderboardBtn').addEventListener('click', () => {
    sounds.click();
    ui.showLeaderboard(storage.getLeaderboard());
});

/* Modal close */
document.getElementById('modalClose').addEventListener('click', () => ui.hideModal());
document.getElementById('modalOverlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modalOverlay')) ui.hideModal();
});

/* ---- Keyboard Navigation ---- */
document.addEventListener('keydown', (e) => {
    /* Initialize audio context on first user interaction */
    if (!sounds.ctx) sounds.init();

    const sel = game.selectedCell;

    /* Arrow keys to move selection */
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        let r = sel ? sel.row : 4;
        let c = sel ? sel.col : 4;
        if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
        if (e.key === 'ArrowDown') r = Math.min(8, r + 1);
        if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
        if (e.key === 'ArrowRight') c = Math.min(8, c + 1);
        sounds.click();
        game.selectCell(r, c);
        return;
    }

    /* Number keys 1-9 */
    if (sel && e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const num = parseInt(e.key);
        if (game.isPencilMode) {
            sounds.pencil();
            game.togglePencilMark(sel.row, sel.col, num);
        } else {
            const correct = game.setCellValue(sel.row, sel.col, num);
            if (correct) { sounds.place(); ui.animateCellPop(sel.row, sel.col); }
            else { sounds.error(); ui.animateCellShake(sel.row, sel.col); }
        }
        return;
    }

    /* Backspace / Delete to erase */
    if (sel && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault();
        sounds.erase();
        game.erase(sel.row, sel.col);
        return;
    }

    /* Shortcuts */
    if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        game.isPencilMode = !game.isPencilMode;
        ui.updatePencilBtnState();
    }
    if (e.key === 'h' || e.key === 'H') { e.preventDefault(); game.getHint(); }
    if (e.key === 'Escape') { e.preventDefault(); game.deselectCell(); }
    if (e.ctrlKey && e.key === 'z') { e.preventDefault(); game.undo(); }
    if (e.ctrlKey && e.key === 'y') { e.preventDefault(); game.redo(); }
});

/* ---- Auto-Save ---- */
function autoSave() {
    game.elapsedTime = timer.elapsed;
    storage.saveGame(game.serialize());
}

/* ---- Initialize ---- */
function init() {
    /* Try to load saved game */
    const saved = storage.loadGame();
    if (saved) {
        game.deserialize(saved);
        timer.setElapsed(saved.elapsedTime || 0);
        timer.start();
        ui.buildBoard();
        ui.refreshBoard();
        /* Set active difficulty button */
        document.querySelectorAll('.diff-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.difficulty === game.difficulty);
        });
    } else {
        game.newGame('medium');
    }
}

/* Ensure AudioContext is created on first user interaction */
document.addEventListener('click', () => { if (!sounds.ctx) sounds.init(); }, { once: true });

init();
