/**
 * GameState - Central game state with undo/redo, events, and serialization.
 */
import { SudokuEngine } from './engine.js';

export class GameState {
    constructor() {
        this.listeners = {};
        this.reset();
    }

    reset() {
        this.board = Array.from({ length: 9 }, () => Array(9).fill(0));
        this.solution = Array.from({ length: 9 }, () => Array(9).fill(0));
        this.puzzle = Array.from({ length: 9 }, () => Array(9).fill(0));
        this.pencilMarks = Array.from({ length: 9 }, () =>
            Array.from({ length: 9 }, () => new Set())
        );
        this.selectedCell = null;
        this.difficulty = 'medium';
        this.mistakes = 0;
        this.maxMistakes = 3;
        this.hintsUsed = 0;
        this.undoStack = [];
        this.redoStack = [];
        this.isComplete = false;
        this.isGameOver = false;
        this.isPencilMode = false;
        this.elapsedTime = 0;
    }

    /* ---- New Game ---- */

    newGame(difficulty = 'medium') {
        this.reset();
        this.difficulty = difficulty;
        const { puzzle, solution } = SudokuEngine.generatePuzzle(difficulty);
        this.puzzle = puzzle;
        this.solution = solution;
        this.board = SudokuEngine.copy(puzzle);
        this.emit('newGame');
    }

    /* ---- Selection ---- */

    isGiven(r, c) { return this.puzzle[r][c] !== 0; }

    selectCell(r, c) {
        this.selectedCell = { row: r, col: c };
        this.emit('cellSelected', { row: r, col: c });
    }

    deselectCell() {
        this.selectedCell = null;
        this.emit('cellDeselected');
    }

    /* ---- Cell Value ---- */

    setCellValue(r, c, val) {
        if (this.isGiven(r, c) || this.isComplete || this.isGameOver) return false;

        const oldVal = this.board[r][c];
        const oldMarks = new Set(this.pencilMarks[r][c]);

        this.undoStack.push({ type: 'value', r, c, oldVal, newVal: val, oldMarks });
        this.redoStack = [];

        this.board[r][c] = val;
        this.pencilMarks[r][c].clear();

        let correct = true;
        if (val !== 0 && val !== this.solution[r][c]) {
            this.mistakes++;
            correct = false;
            this.emit('mistake', { r, c, mistakes: this.mistakes });
            if (this.mistakes >= this.maxMistakes) {
                this.isGameOver = true;
                this.emit('gameOver');
            }
        }

        if (val !== 0) this._clearRelatedMarks(r, c, val);

        this.emit('cellChanged', { r, c, val, correct });

        if (this._checkCompletion()) {
            this.isComplete = true;
            this.emit('gameComplete', { score: this.calculateScore() });
        }
        return correct;
    }

    /* ---- Pencil Marks ---- */

    togglePencilMark(r, c, num) {
        if (this.isGiven(r, c) || this.board[r][c] !== 0 || this.isComplete || this.isGameOver) return;
        const oldMarks = new Set(this.pencilMarks[r][c]);
        if (this.pencilMarks[r][c].has(num)) {
            this.pencilMarks[r][c].delete(num);
        } else {
            this.pencilMarks[r][c].add(num);
        }
        this.undoStack.push({
            type: 'pencil', r, c,
            oldMarks, newMarks: new Set(this.pencilMarks[r][c])
        });
        this.redoStack = [];
        this.emit('pencilChanged', { r, c });
    }

    _clearRelatedMarks(r, c, num) {
        for (let i = 0; i < 9; i++) {
            this.pencilMarks[r][i].delete(num);
            this.pencilMarks[i][c].delete(num);
        }
        const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
        for (let rr = br; rr < br + 3; rr++)
            for (let cc = bc; cc < bc + 3; cc++)
                this.pencilMarks[rr][cc].delete(num);
    }

    /* ---- Erase ---- */

    erase(r, c) {
        if (this.isGiven(r, c) || this.isComplete || this.isGameOver) return;
        if (this.board[r][c] !== 0) {
            this.setCellValue(r, c, 0);
        } else if (this.pencilMarks[r][c].size > 0) {
            const oldMarks = new Set(this.pencilMarks[r][c]);
            this.pencilMarks[r][c].clear();
            this.undoStack.push({ type: 'pencil', r, c, oldMarks, newMarks: new Set() });
            this.redoStack = [];
            this.emit('pencilChanged', { r, c });
        }
    }

    /* ---- Undo / Redo ---- */

    undo() {
        if (!this.undoStack.length || this.isComplete || this.isGameOver) return;
        const a = this.undoStack.pop();
        this.redoStack.push(a);
        if (a.type === 'value') {
            this.board[a.r][a.c] = a.oldVal;
            this.pencilMarks[a.r][a.c] = new Set(a.oldMarks);
            this.emit('cellChanged', { r: a.r, c: a.c, val: a.oldVal, correct: true });
        } else {
            this.pencilMarks[a.r][a.c] = new Set(a.oldMarks);
            this.emit('pencilChanged', { r: a.r, c: a.c });
        }
    }

    redo() {
        if (!this.redoStack.length || this.isComplete || this.isGameOver) return;
        const a = this.redoStack.pop();
        this.undoStack.push(a);
        if (a.type === 'value') {
            this.board[a.r][a.c] = a.newVal;
            this.pencilMarks[a.r][a.c] = new Set();
            this.emit('cellChanged', { r: a.r, c: a.c, val: a.newVal, correct: true });
        } else {
            this.pencilMarks[a.r][a.c] = new Set(a.newMarks);
            this.emit('pencilChanged', { r: a.r, c: a.c });
        }
    }

    /* ---- Hint ---- */

    getHint() {
        if (this.isComplete || this.isGameOver) return null;
        const empties = [];
        for (let r = 0; r < 9; r++)
            for (let c = 0; c < 9; c++)
                if (this.board[r][c] === 0) empties.push([r, c]);
        if (!empties.length) return null;
        const [r, c] = empties[Math.floor(Math.random() * empties.length)];
        const val = this.solution[r][c];
        this.hintsUsed++;
        this.setCellValue(r, c, val);
        this.emit('hintUsed', { r, c, val, hintsUsed: this.hintsUsed });
        return { r, c, val };
    }

    /* ---- Solve / Check ---- */

    solvePuzzle() {
        for (let r = 0; r < 9; r++)
            for (let c = 0; c < 9; c++)
                if (!this.isGiven(r, c)) {
                    this.board[r][c] = this.solution[r][c];
                    this.pencilMarks[r][c].clear();
                }
        this.isComplete = true;
        this.emit('puzzleSolved');
    }

    checkSolution() {
        const errors = [];
        let allFilled = true;
        for (let r = 0; r < 9; r++)
            for (let c = 0; c < 9; c++) {
                if (this.board[r][c] === 0) allFilled = false;
                else if (this.board[r][c] !== this.solution[r][c]) errors.push([r, c]);
            }
        this.emit('solutionChecked', { errors, complete: allFilled && !errors.length });
        return { errors, complete: allFilled && !errors.length };
    }

    _checkCompletion() {
        for (let r = 0; r < 9; r++)
            for (let c = 0; c < 9; c++)
                if (this.board[r][c] !== this.solution[r][c]) return false;
        return true;
    }

    /* ---- Score ---- */

    calculateScore() {
        const base = { easy: 1000, medium: 2000, hard: 3000 }[this.difficulty] || 2000;
        const timePen = Math.floor(this.elapsedTime / 1000);
        return Math.max(0, base - timePen - this.mistakes * 100 - this.hintsUsed * 150);
    }

    /* ---- Number Counts ---- */

    getNumberCounts() {
        const counts = {};
        for (let n = 1; n <= 9; n++) counts[n] = 0;
        for (let r = 0; r < 9; r++)
            for (let c = 0; c < 9; c++)
                if (this.board[r][c]) counts[this.board[r][c]]++;
        return counts;
    }

    /* ---- Events ---- */

    on(evt, cb) { (this.listeners[evt] ||= []).push(cb); }
    off(evt, cb) { if (this.listeners[evt]) this.listeners[evt] = this.listeners[evt].filter(f => f !== cb); }
    emit(evt, data = {}) { (this.listeners[evt] || []).forEach(cb => cb(data)); }

    /* ---- Serialization ---- */

    serialize() {
        return {
            board: this.board.map(r => [...r]),
            solution: this.solution.map(r => [...r]),
            puzzle: this.puzzle.map(r => [...r]),
            pencilMarks: this.pencilMarks.map(row => row.map(s => [...s])),
            difficulty: this.difficulty,
            mistakes: this.mistakes,
            hintsUsed: this.hintsUsed,
            elapsedTime: this.elapsedTime,
            isPencilMode: this.isPencilMode,
        };
    }

    deserialize(d) {
        this.board = d.board;
        this.solution = d.solution;
        this.puzzle = d.puzzle;
        this.pencilMarks = d.pencilMarks.map(row => row.map(a => new Set(a)));
        this.difficulty = d.difficulty;
        this.mistakes = d.mistakes;
        this.hintsUsed = d.hintsUsed;
        this.elapsedTime = d.elapsedTime;
        this.isPencilMode = d.isPencilMode || false;
        this.undoStack = [];
        this.redoStack = [];
        this.isComplete = false;
        this.isGameOver = false;
        this.selectedCell = null;
    }
}
