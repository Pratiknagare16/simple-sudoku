/**
 * UIController - Renders the board, handles interactions, manages modals.
 */
import { SudokuEngine } from './engine.js';

export class UIController {
    /**
     * @param {import('./game.js').GameState} game
     * @param {import('./sounds.js').SoundManager} sounds
     */
    constructor(game, sounds) {
        this.game = game;
        this.sounds = sounds;
        this.cells = [];  // 9×9 DOM elements
    }

    /* ================================================================
       Board Rendering
       ================================================================ */

    buildBoard() {
        const board = document.getElementById('gameBoard');
        board.innerHTML = '';
        this.cells = [];
        for (let r = 0; r < 9; r++) {
            const row = [];
            for (let c = 0; c < 9; c++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.row = r;
                cell.dataset.col = c;

                /* Thick-border classes for 3×3-box separation */
                if (c % 3 === 0 && c !== 0) cell.classList.add('box-left');
                if (r % 3 === 0 && r !== 0) cell.classList.add('box-top');

                /* Value container */
                const valEl = document.createElement('span');
                valEl.className = 'cell-value';
                cell.appendChild(valEl);

                /* Pencil-marks 3×3 grid */
                const pencilGrid = document.createElement('div');
                pencilGrid.className = 'pencil-grid';
                for (let n = 1; n <= 9; n++) {
                    const pm = document.createElement('span');
                    pm.className = 'pencil-mark';
                    pm.dataset.num = n;
                    pencilGrid.appendChild(pm);
                }
                cell.appendChild(pencilGrid);

                /* Click handler */
                cell.addEventListener('click', () => this._onCellClick(r, c));

                board.appendChild(cell);
                row.push(cell);
            }
            this.cells.push(row);
        }
        this.buildNumberPad();
    }

    buildNumberPad() {
        const pad = document.getElementById('numberPad');
        pad.innerHTML = '';
        for (let n = 1; n <= 9; n++) {
            const btn = document.createElement('button');
            btn.className = 'num-btn';
            btn.dataset.number = n;
            btn.innerHTML = `<span class="num-value">${n}</span><span class="num-remaining" id="remaining-${n}"></span>`;
            btn.addEventListener('click', () => this._onNumberClick(n));
            pad.appendChild(btn);
        }
    }

    /* ================================================================
       Refresh helpers
       ================================================================ */

    refreshBoard() {
        const g = this.game;
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                this._renderCell(r, c);
            }
        }
        this.updateHighlights();
        this.updateNumberCounts();
        this.updateStats();
        this.updatePencilBtnState();
    }

    _renderCell(r, c) {
        const cell = this.cells[r][c];
        const val = this.game.board[r][c];
        const given = this.game.isGiven(r, c);
        const valEl = cell.querySelector('.cell-value');
        const pencilGrid = cell.querySelector('.pencil-grid');

        /* Reset classes */
        cell.classList.remove('given', 'user-value', 'error-cell', 'hint-cell', 'completed');

        if (val !== 0) {
            valEl.textContent = val;
            pencilGrid.style.display = 'none';
            valEl.style.display = '';
            cell.classList.add(given ? 'given' : 'user-value');

            /* Check if value is wrong */
            if (!given && val !== this.game.solution[r][c]) {
                cell.classList.add('error-cell');
            }
        } else {
            valEl.textContent = '';
            valEl.style.display = 'none';
            pencilGrid.style.display = '';
            /* Render pencil marks */
            const marks = this.game.pencilMarks[r][c];
            pencilGrid.querySelectorAll('.pencil-mark').forEach(pm => {
                const n = parseInt(pm.dataset.num);
                pm.textContent = marks.has(n) ? n : '';
            });
        }
    }

    /* ================================================================
       Highlighting
       ================================================================ */

    updateHighlights() {
        /* Clear all highlights */
        for (let r = 0; r < 9; r++)
            for (let c = 0; c < 9; c++)
                this.cells[r][c].classList.remove(
                    'selected', 'hl-row', 'hl-col', 'hl-box', 'hl-same', 'hl-conflict'
                );

        const sel = this.game.selectedCell;
        if (!sel) return;

        const { row, col } = sel;
        const selVal = this.game.board[row][col];
        const br = Math.floor(row / 3) * 3;
        const bc = Math.floor(col / 3) * 3;

        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const cell = this.cells[r][c];
                if (r === row && c === col) {
                    cell.classList.add('selected');
                } else if (r === row) {
                    cell.classList.add('hl-row');
                } else if (c === col) {
                    cell.classList.add('hl-col');
                }
                /* Same 3×3 box */
                if (r >= br && r < br + 3 && c >= bc && c < bc + 3 && !(r === row && c === col)) {
                    cell.classList.add('hl-box');
                }
                /* Same number highlight */
                if (selVal && this.game.board[r][c] === selVal && !(r === row && c === col)) {
                    cell.classList.add('hl-same');
                }
            }
        }

        /* Conflict highlights */
        if (selVal) {
            const conflicts = SudokuEngine.getConflicts(this.game.board, row, col, selVal);
            /* If the selected cell is wrong, show conflicts */
            if (selVal !== this.game.solution[row][col]) {
                conflicts.forEach(([r, c]) => this.cells[r][c].classList.add('hl-conflict'));
            }
        }
    }

    /* ================================================================
       Stats & Counts
       ================================================================ */

    updateStats() {
        const g = this.game;
        document.getElementById('mistakesDisplay').textContent = `${g.mistakes}/${g.maxMistakes}`;
        document.getElementById('scoreDisplay').textContent = g.calculateScore();

        /* Highlight mistakes in red when nearing limit */
        const el = document.getElementById('mistakesDisplay');
        el.classList.toggle('danger', g.mistakes >= g.maxMistakes - 1);
    }

    updateNumberCounts() {
        const counts = this.game.getNumberCounts();
        for (let n = 1; n <= 9; n++) {
            const el = document.getElementById(`remaining-${n}`);
            if (el) {
                const remaining = 9 - (counts[n] || 0);
                el.textContent = remaining > 0 ? remaining : '';
                el.parentElement.classList.toggle('num-complete', remaining <= 0);
            }
        }
    }

    updatePencilBtnState() {
        const btn = document.getElementById('pencilBtn');
        btn.classList.toggle('active', this.game.isPencilMode);
    }

    /* ================================================================
       Cell animations
       ================================================================ */

    animateCellPop(r, c) {
        const cell = this.cells[r][c];
        cell.classList.remove('pop');
        void cell.offsetWidth;           // force reflow
        cell.classList.add('pop');
    }

    animateCellShake(r, c) {
        const cell = this.cells[r][c];
        cell.classList.remove('shake');
        void cell.offsetWidth;
        cell.classList.add('shake');
    }

    animateCheckErrors(errors) {
        errors.forEach(([r, c]) => {
            this.cells[r][c].classList.add('check-error');
            setTimeout(() => this.cells[r][c].classList.remove('check-error'), 1500);
        });
    }

    /* ================================================================
       Modals
       ================================================================ */

    showModal(title, bodyHTML) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = bodyHTML;
        document.getElementById('modalOverlay').classList.add('open');
    }

    hideModal() {
        document.getElementById('modalOverlay').classList.remove('open');
    }

    showWinModal(score, time, difficulty) {
        const stars = score > 2000 ? '⭐⭐⭐' : score > 1000 ? '⭐⭐' : '⭐';
        this.showModal('🎉 Congratulations!', `
            <div class="win-content">
                <div class="win-stars">${stars}</div>
                <p class="win-message">You completed the ${difficulty} puzzle!</p>
                <div class="win-stats">
                    <div class="win-stat"><span class="win-stat-label">Time</span><span class="win-stat-value">${time}</span></div>
                    <div class="win-stat"><span class="win-stat-label">Score</span><span class="win-stat-value">${score}</span></div>
                </div>
                <button class="game-btn primary modal-action-btn" id="winNewGameBtn">New Game</button>
            </div>
        `);
        setTimeout(() => {
            document.getElementById('winNewGameBtn')?.addEventListener('click', () => {
                this.hideModal();
                this.game.newGame(this.game.difficulty);
            });
        }, 50);
    }

    showGameOverModal() {
        this.showModal('💀 Game Over', `
            <div class="win-content">
                <p class="win-message">Too many mistakes!</p>
                <button class="game-btn primary modal-action-btn" id="overNewGameBtn">Try Again</button>
            </div>
        `);
        setTimeout(() => {
            document.getElementById('overNewGameBtn')?.addEventListener('click', () => {
                this.hideModal();
                this.game.newGame(this.game.difficulty);
            });
        }, 50);
    }

    showConfirmModal(message, onConfirm) {
        this.showModal('Confirm', `
            <div class="win-content">
                <p class="win-message">${message}</p>
                <div class="modal-actions">
                    <button class="game-btn" id="confirmCancel">Cancel</button>
                    <button class="game-btn primary" id="confirmOk">Confirm</button>
                </div>
            </div>
        `);
        setTimeout(() => {
            document.getElementById('confirmCancel')?.addEventListener('click', () => this.hideModal());
            document.getElementById('confirmOk')?.addEventListener('click', () => { this.hideModal(); onConfirm(); });
        }, 50);
    }

    showLeaderboard(leaderboard) {
        const tabs = ['easy', 'medium', 'hard'];
        let html = '<div class="lb-tabs">';
        tabs.forEach(t => { html += `<button class="lb-tab" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`; });
        html += '</div>';
        tabs.forEach(t => {
            const entries = leaderboard[t] || [];
            html += `<div class="lb-panel" data-panel="${t}" style="display:none"><table class="lb-table">
                <tr><th>#</th><th>Score</th><th>Time</th><th>Date</th></tr>`;
            if (entries.length === 0) {
                html += '<tr><td colspan="4" class="lb-empty">No scores yet</td></tr>';
            } else {
                entries.forEach((e, i) => {
                    html += `<tr><td>${i + 1}</td><td>${e.score}</td><td>${e.time}</td><td>${e.date}</td></tr>`;
                });
            }
            html += '</table></div>';
        });
        this.showModal('🏆 Leaderboard', html);
        setTimeout(() => {
            const tabBtns = document.querySelectorAll('.lb-tab');
            const panels = document.querySelectorAll('.lb-panel');
            const activate = (tab) => {
                tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
                panels.forEach(p => p.style.display = p.dataset.panel === tab ? '' : 'none');
            };
            tabBtns.forEach(b => b.addEventListener('click', () => activate(b.dataset.tab)));
            activate('easy');
        }, 50);
    }

    /* ================================================================
       Celebration effect
       ================================================================ */

    celebrate() {
        const overlay = document.getElementById('celebrationOverlay');
        overlay.innerHTML = '';
        overlay.classList.add('active');
        const emojis = ['🎉', '⭐', '🏆', '✨', '🎊'];
        for (let i = 0; i < 40; i++) {
            const span = document.createElement('span');
            span.className = 'confetti';
            span.textContent = emojis[Math.floor(Math.random() * emojis.length)];
            span.style.left = Math.random() * 100 + '%';
            span.style.animationDelay = Math.random() * 1.5 + 's';
            span.style.animationDuration = (1.5 + Math.random() * 2) + 's';
            overlay.appendChild(span);
        }
        setTimeout(() => { overlay.classList.remove('active'); overlay.innerHTML = ''; }, 4000);
    }

    /* ================================================================
       Event handlers (called by app.js wiring)
       ================================================================ */

    _onCellClick(r, c) {
        this.sounds.click();
        this.game.selectCell(r, c);
    }

    _onNumberClick(num) {
        const sel = this.game.selectedCell;
        if (!sel) return;
        const { row, col } = sel;
        if (this.game.isGiven(row, col)) return;

        if (this.game.isPencilMode) {
            this.sounds.pencil();
            this.game.togglePencilMark(row, col, num);
        } else {
            const correct = this.game.setCellValue(row, col, num);
            if (correct) { this.sounds.place(); this.animateCellPop(row, col); }
            else { this.sounds.error(); this.animateCellShake(row, col); }
        }
    }

    /* ================================================================
       Theme
       ================================================================ */

    setTheme(theme) {
        document.documentElement.dataset.theme = theme;
        const icon = document.querySelector('#themeToggle .icon');
        if (icon) icon.textContent = theme === 'dark' ? '🌙' : '☀️';
    }

    setSoundIcon(enabled) {
        const icon = document.querySelector('#soundToggle .icon');
        if (icon) icon.textContent = enabled ? '🔊' : '🔇';
    }
}
