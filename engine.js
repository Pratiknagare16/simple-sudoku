/**
 * SudokuEngine - Core puzzle generation and solving using backtracking.
 * Generates valid 9×9 puzzles with guaranteed unique solutions.
 */
export class SudokuEngine {

    /**
     * Check if placing `num` at (row, col) is valid.
     */
    static isValid(board, row, col, num) {
        for (let c = 0; c < 9; c++) {
            if (board[row][c] === num) return false;
        }
        for (let r = 0; r < 9; r++) {
            if (board[r][col] === num) return false;
        }
        const br = Math.floor(row / 3) * 3;
        const bc = Math.floor(col / 3) * 3;
        for (let r = br; r < br + 3; r++) {
            for (let c = bc; c < bc + 3; c++) {
                if (board[r][c] === num) return false;
            }
        }
        return true;
    }

    /**
     * Find the next empty cell (value === 0).
     */
    static findEmpty(board) {
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                if (board[r][c] === 0) return [r, c];
            }
        }
        return null;
    }

    /**
     * Solve the board in-place using backtracking with randomized candidates.
     * Returns true if a solution was found.
     */
    static solve(board) {
        const empty = this.findEmpty(board);
        if (!empty) return true;
        const [row, col] = empty;
        const nums = this.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const n of nums) {
            if (this.isValid(board, row, col, n)) {
                board[row][col] = n;
                if (this.solve(board)) return true;
                board[row][col] = 0;
            }
        }
        return false;
    }

    /**
     * Count solutions up to `limit` (default 2 for uniqueness check).
     */
    static countSolutions(board, limit = 2) {
        let count = 0;
        const recurse = () => {
            if (count >= limit) return;
            const empty = this.findEmpty(board);
            if (!empty) { count++; return; }
            const [r, c] = empty;
            for (let n = 1; n <= 9; n++) {
                if (this.isValid(board, r, c, n)) {
                    board[r][c] = n;
                    recurse();
                    board[r][c] = 0;
                    if (count >= limit) return;
                }
            }
        };
        recurse();
        return count;
    }

    /**
     * Generate a complete valid 9×9 grid.
     */
    static generateCompleteGrid() {
        const board = Array.from({ length: 9 }, () => Array(9).fill(0));
        /* Fill the three diagonal 3×3 boxes first (they are independent). */
        for (let box = 0; box < 3; box++) {
            const nums = this.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
            let idx = 0;
            for (let r = box * 3; r < box * 3 + 3; r++) {
                for (let c = box * 3; c < box * 3 + 3; c++) {
                    board[r][c] = nums[idx++];
                }
            }
        }
        this.solve(board);
        return board;
    }

    /**
     * Generate a puzzle with a unique solution.
     * @param {'easy'|'medium'|'hard'} difficulty
     * @returns {{ puzzle: number[][], solution: number[][] }}
     */
    static generatePuzzle(difficulty = 'medium') {
        const solution = this.generateCompleteGrid();
        const puzzle = this.copy(solution);
        const targets = { easy: 36, medium: 46, hard: 54 };
        const target = targets[difficulty] || 46;

        const positions = this.shuffle(
            Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9])
        );

        let removed = 0;
        for (const [r, c] of positions) {
            if (removed >= target) break;
            const backup = puzzle[r][c];
            puzzle[r][c] = 0;
            if (this.countSolutions(this.copy(puzzle), 2) !== 1) {
                puzzle[r][c] = backup;
            } else {
                removed++;
            }
        }
        return { puzzle, solution };
    }

    /**
     * Get cells that conflict with placing `num` at (row, col).
     */
    static getConflicts(board, row, col, num) {
        const conflicts = [];
        if (!num) return conflicts;
        for (let c = 0; c < 9; c++) {
            if (c !== col && board[row][c] === num) conflicts.push([row, c]);
        }
        for (let r = 0; r < 9; r++) {
            if (r !== row && board[r][col] === num) conflicts.push([r, col]);
        }
        const br = Math.floor(row / 3) * 3;
        const bc = Math.floor(col / 3) * 3;
        for (let r = br; r < br + 3; r++) {
            for (let c = bc; c < bc + 3; c++) {
                if ((r !== row || c !== col) && board[r][c] === num) conflicts.push([r, c]);
            }
        }
        return conflicts;
    }

    /** Fisher-Yates shuffle (returns new array). */
    static shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    /** Deep-copy a 2-D board. */
    static copy(board) {
        return board.map(r => [...r]);
    }
}
