/**
 * Royale European Roulette — Main Game Controller
 */
class RouletteGame {
  static INITIAL_BALANCE = 100000;
  static STORAGE_KEY = 'royale_roulette_state_v1';

  constructor() {
    this.balance = RouletteGame.INITIAL_BALANCE;
    this.selectedChip = 5;
    this.bets = new Map(); // key: "type:value", val: { type, value, amount }
    this.betHistoryStack = []; // for Undo
    this.lastBets = null; // for Rebet
    this.history = []; // spin logs
    this.recentNumbers = []; // up to 16 latest numbers
    this.spinCount = 0;
    this.isSpinning = false;
    this.autoSpin = false;
    this.autoSpinTimer = null;

    this.sound = new window.SoundFX();
    this.wheel = new window.RouletteWheel(
      document.getElementById('wheel-canvas'),
      { onTick: () => this.sound.playTick() }
    );

    this._cacheDOM();
    this._buildNumbersGrid();
    this._loadState();
    this._bindEvents();
    this._renderAll();
  }

  _cacheDOM() {
    this.el = {
      balance: document.getElementById('balance'),
      totalBet: document.getElementById('total-bet'),
      lastWin: document.getElementById('last-win'),
      soundBtn: document.getElementById('sound-toggle-btn'),
      soundIcon: document.getElementById('sound-icon'),
      resetBtn: document.getElementById('reset-game-btn'),
      recentNumbers: document.getElementById('recent-numbers'),
      statRed: document.getElementById('stat-red'),
      statBlack: document.getElementById('stat-black'),
      statZero: document.getElementById('stat-zero'),
      resultBadge: document.getElementById('result-badge'),
      resultNum: document.getElementById('result-num'),
      resultMeta: document.getElementById('result-meta'),
      spinStatus: document.getElementById('spin-status'),
      table: document.getElementById('roulette-table'),
      numbersGrid: document.getElementById('numbers-grid'),
      chipRack: document.getElementById('chip-rack'),
      undoBtn: document.getElementById('undo-btn'),
      clearBtn: document.getElementById('clear-btn'),
      rebetBtn: document.getElementById('rebet-btn'),
      doubleBtn: document.getElementById('double-btn'),
      autoBetBtn: document.getElementById('auto-bet-btn'),
      selectAllBtn: document.getElementById('select-all-btn'),
      autoSpinBtn: document.getElementById('auto-spin-btn'),
      spinBtn: document.getElementById('spin-btn'),
      logBody: document.getElementById('log-body'),
      spinCountLabel: document.getElementById('spin-count-label'),
      toastContainer: document.getElementById('toast-container'),
      modal: document.getElementById('confirm-modal'),
      modalCancel: document.getElementById('modal-cancel'),
      modalConfirm: document.getElementById('modal-confirm')
    };
  }

  _buildNumbersGrid() {
    const frag = document.createDocumentFragment();
    // Standard 3 rows x 12 cols: top row 3,6..36; mid 2,5..35; bot 1,4..34
    for (let row = 3; row >= 1; row--) {
      for (let col = 0; col < 12; col++) {
        const num = col * 3 + row;
        const color = window.RouletteWheel.getColor(num);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cell cell-num is-${color}`;
        btn.dataset.betType = 'straight';
        btn.dataset.betValue = String(num);
        btn.textContent = String(num);
        frag.appendChild(btn);
      }
    }
    this.el.numbersGrid.appendChild(frag);
  }

  _bindEvents() {
    // Chip selection
    this.el.chipRack.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      this.selectedChip = Number(chip.dataset.value);
      this.el.chipRack.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      this.sound.playChip();
    });

    // Place bet (left click)
    this.el.table.addEventListener('click', (e) => {
      const cell = e.target.closest('.cell');
      if (!cell || this.isSpinning) return;
      this._placeBet(cell.dataset.betType, cell.dataset.betValue, this.selectedChip);
    });

    // Remove bet (right click)
    this.el.table.addEventListener('contextmenu', (e) => {
      const cell = e.target.closest('.cell');
      if (!cell) return;
      e.preventDefault();
      if (this.isSpinning) return;
      this._removeBet(cell.dataset.betType, cell.dataset.betValue);
    });

    // Action buttons
    this.el.undoBtn.addEventListener('click', () => this._undoBet());
    this.el.clearBtn.addEventListener('click', () => this._clearBets());
    this.el.rebetBtn.addEventListener('click', () => this._rebet());
    this.el.doubleBtn.addEventListener('click', () => this._doubleBets());
    this.el.autoBetBtn.addEventListener('click', () => this._autoBetRandom());
    this.el.selectAllBtn.addEventListener('click', () => this._selectAllNumbers());
    this.el.spinBtn.addEventListener('click', () => this.spin());
    this.el.autoSpinBtn.addEventListener('click', () => this._toggleAutoSpin());

    // Sound toggle
    this.el.soundBtn.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      this.el.soundIcon.textContent = muted ? '🔇' : '🔊';
    });

    // Reset modal
    this.el.resetBtn.addEventListener('click', () => {
      if (this.isSpinning) return;
      this.el.modal.hidden = false;
    });
    this.el.modalCancel.addEventListener('click', () => {
      this.el.modal.hidden = true;
    });
    this.el.modalConfirm.addEventListener('click', () => {
      this.el.modal.hidden = true;
      this._resetGame();
    });
  }

  _betKey(type, value) {
    return `${type}:${value}`;
  }

  _getTotalBet() {
    let total = 0;
    for (const bet of this.bets.values()) total += bet.amount;
    return total;
  }

  _snapshotBets() {
    return Array.from(this.bets.entries()).map(([k, v]) => [k, { ...v }]);
  }

  _placeBet(type, value, amount) {
    if (this._getTotalBet() + amount > this.balance) {
      this._toast('Saldo tidak cukup untuk taruhan ini!', 'error');
      return false;
    }

    this.betHistoryStack.push(this._snapshotBets());
    const key = this._betKey(type, value);
    const existing = this.bets.get(key);
    if (existing) {
      existing.amount += amount;
    } else {
      this.bets.set(key, { type, value, amount });
    }

    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
    return true;
  }

  _removeBet(type, value) {
    const key = this._betKey(type, value);
    if (!this.bets.has(key)) return;
    this.betHistoryStack.push(this._snapshotBets());
    this.bets.delete(key);
    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
  }

  _undoBet() {
    if (this.isSpinning || this.betHistoryStack.length === 0) return;
    const prev = this.betHistoryStack.pop();
    this.bets = new Map(prev);
    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
  }

  _clearBets() {
    if (this.isSpinning || this.bets.size === 0) return;
    this.betHistoryStack.push(this._snapshotBets());
    this.bets.clear();
    this._renderTableBets();
    this._renderHUD();
  }

  _rebet() {
    if (this.isSpinning || !this.lastBets || this.lastBets.length === 0) {
      this._toast('Belum ada taruhan sebelumnya untuk diulang.', 'error');
      return;
    }
    const needed = this.lastBets.reduce((s, [, b]) => s + b.amount, 0);
    if (needed > this.balance) {
      this._toast('Saldo tidak cukup untuk Rebet!', 'error');
      return;
    }
    this.betHistoryStack.push(this._snapshotBets());
    this.bets = new Map(this.lastBets.map(([k, v]) => [k, { ...v }]));
    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
  }

  _doubleBets() {
    if (this.isSpinning || this.bets.size === 0) return;
    const currentTotal = this._getTotalBet();
    if (currentTotal * 2 > this.balance) {
      this._toast('Saldo tidak cukup untuk menggandakan taruhan!', 'error');
      return;
    }
    this.betHistoryStack.push(this._snapshotBets());
    for (const bet of this.bets.values()) {
      bet.amount *= 2;
    }
    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
  }

  _autoBetRandom() {
    if (this.isSpinning) return;
    const count = Math.floor(Math.random() * 6) + 5; // 5-10 numbers
    const needed = count * this.selectedChip;
    if (needed > this.balance) {
      this._toast('Saldo tidak cukup untuk Auto Bet Random!', 'error');
      return;
    }

    const pool = [...window.RouletteWheel.NUMBERS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    this.betHistoryStack.push(this._snapshotBets());
    this.bets.clear();
    pool.slice(0, count).forEach((num) => {
      const key = this._betKey('straight', num);
      this.bets.set(key, { type: 'straight', value: String(num), amount: this.selectedChip });
    });

    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
    this._toast(`Taruhan acak dipasang di ${count} angka (${this._formatCurrency(this.selectedChip)}/angka).`, 'success');
  }

  _selectAllNumbers() {
    if (this.isSpinning) return;
    const needed = 37 * this.selectedChip;
    if (needed > this.balance) {
      this._toast(`Butuh ${this._formatCurrency(needed)} untuk pasang di semua 37 angka!`, 'error');
      return;
    }
    this.betHistoryStack.push(this._snapshotBets());
    this.bets.clear();
    for (let i = 0; i <= 36; i++) {
      const key = this._betKey('straight', i);
      this.bets.set(key, { type: 'straight', value: String(i), amount: this.selectedChip });
    }
    this.sound.playChip();
    this._renderTableBets();
    this._renderHUD();
  }

  _toggleAutoSpin() {
    this.autoSpin = !this.autoSpin;
    this.el.autoSpinBtn.classList.toggle('is-active', this.autoSpin);
    this.el.autoSpinBtn.textContent = this.autoSpin ? 'STOP AUTO' : 'AUTO SPIN';

    if (this.autoSpin && !this.isSpinning) {
      this._scheduleNextAutoSpin(300);
    } else if (!this.autoSpin && this.autoSpinTimer) {
      clearTimeout(this.autoSpinTimer);
      this.autoSpinTimer = null;
    }
  }

  _scheduleNextAutoSpin(delayMs = 1800) {
    if (!this.autoSpin) return;
    if (this.autoSpinTimer) clearTimeout(this.autoSpinTimer);
    this.autoSpinTimer = setTimeout(() => {
      if (!this.autoSpin) return;
      if (this.bets.size === 0 && this.lastBets && this.lastBets.length > 0) {
        const needed = this.lastBets.reduce((s, [, b]) => s + b.amount, 0);
        if (needed <= this.balance) {
          this.bets = new Map(this.lastBets.map(([k, v]) => [k, { ...v }]));
          this._renderTableBets();
          this._renderHUD();
        }
      }
      if (this.bets.size > 0) {
        this.spin();
      } else {
        this._toggleAutoSpin();
        this._toast('Auto Spin berhenti: tidak ada taruhan aktif.', 'error');
      }
    }, delayMs);
  }

  async spin() {
    if (this.isSpinning) return;

    const totalBet = this._getTotalBet();
    if (totalBet === 0) {
      this._toast('Pilih chip dan pasang minimal 1 taruhan!', 'error');
      return;
    }
    if (totalBet > this.balance) {
      this._toast('Saldo tidak mencukupi!', 'error');
      return;
    }

    this.isSpinning = true;
    this.lastBets = this._snapshotBets();
    this._setControlsDisabled(true);
    this._clearWinnerHighlight();
    this._setStatus('Roda berputar... Semoga beruntung!', '');

    // Pick random winning pocket
    const nums = window.RouletteWheel.NUMBERS;
    const resultNumber = nums[Math.floor(Math.random() * nums.length)];

    await this.wheel.spinTo(resultNumber, 4600);

    // Evaluate payouts
    let totalReturn = 0;
    for (const bet of this.bets.values()) {
      totalReturn += this._evaluateBet(bet, resultNumber);
    }

    const netProfit = totalReturn - totalBet;
    this.balance = this.balance - totalBet + totalReturn;
    this.spinCount += 1;

    this.recentNumbers.unshift(resultNumber);
    if (this.recentNumbers.length > 18) this.recentNumbers.pop();

    const betSummary = this._formatBetSummary(this.bets);
    this.history.unshift({
      spin: this.spinCount,
      betSummary,
      totalBet,
      resultNumber,
      totalReturn,
      netProfit,
      balanceAfter: this.balance
    });
    if (this.history.length > 50) this.history.pop();

    this._showResult(resultNumber, totalReturn, netProfit);
    this._highlightWinningCells(resultNumber);

    if (totalReturn > 0) {
      this.sound.playWin();
      this._setStatus(
        `MENANG! Kembali ${this._formatCurrency(totalReturn)} (${netProfit >= 0 ? '+' : ''}${this._formatCurrency(netProfit)})`,
        'win'
      );
    } else {
      this.sound.playLose();
      this._setStatus(`Belum beruntung. Angka keluar: ${resultNumber}`, 'lose');
    }

    // Clear board for next round
    this.bets.clear();
    this.betHistoryStack = [];
    this.isSpinning = false;
    this._setControlsDisabled(false);

    this._saveState();
    this._renderAll(totalReturn);

    if (this.autoSpin) {
      this._scheduleNextAutoSpin(1800);
    }
  }

  _evaluateBet(bet, result) {
    const color = window.RouletteWheel.getColor(result);
    switch (bet.type) {
      case 'straight':
        return Number(bet.value) === result ? bet.amount * 36 : 0;
      case 'column': {
        if (result === 0) return 0;
        const col = Number(bet.value);
        const mod = col === 3 ? 0 : col;
        return result % 3 === mod ? bet.amount * 3 : 0;
      }
      case 'dozen': {
        if (result === 0) return 0;
        const doz = Number(bet.value);
        const min = (doz - 1) * 12 + 1;
        const max = doz * 12;
        return result >= min && result <= max ? bet.amount * 3 : 0;
      }
      case 'low':
        return result >= 1 && result <= 18 ? bet.amount * 2 : 0;
      case 'high':
        return result >= 19 && result <= 36 ? bet.amount * 2 : 0;
      case 'even':
        return result > 0 && result % 2 === 0 ? bet.amount * 2 : 0;
      case 'odd':
        return result > 0 && result % 2 === 1 ? bet.amount * 2 : 0;
      case 'red':
        return color === 'red' ? bet.amount * 2 : 0;
      case 'black':
        return color === 'black' ? bet.amount * 2 : 0;
      default:
        return 0;
    }
  }

  _showResult(num) {
    const color = window.RouletteWheel.getColor(num);
    const colorLabel = color === 'green' ? 'ZERO' : color === 'red' ? 'MERAH' : 'HITAM';
    const parity = num === 0 ? '' : num % 2 === 0 ? ' • GENAP' : ' • GANJIL';

    this.el.resultNum.textContent = String(num);
    this.el.resultMeta.textContent = `${colorLabel}${parity}`;
    this.el.resultBadge.className = `result-badge is-${color}`;
  }

  _highlightWinningCells(result) {
    const cells = this.el.table.querySelectorAll('.cell');
    cells.forEach((cell) => {
      const dummyBet = { type: cell.dataset.betType, value: cell.dataset.betValue, amount: 1 };
      if (this._evaluateBet(dummyBet, result) > 0) {
        cell.classList.add('is-winner');
      }
    });
  }

  _clearWinnerHighlight() {
    this.el.table.querySelectorAll('.cell.is-winner').forEach((c) => c.classList.remove('is-winner'));
  }

  _setControlsDisabled(disabled) {
    const buttons = [
      this.el.undoBtn,
      this.el.clearBtn,
      this.el.rebetBtn,
      this.el.doubleBtn,
      this.el.autoBetBtn,
      this.el.selectAllBtn,
      this.el.spinBtn
    ];
    buttons.forEach((b) => {
      b.disabled = disabled;
    });
    this.el.table.querySelectorAll('.cell').forEach((c) => {
      c.disabled = disabled;
    });
  }

  _setStatus(text, tone) {
    this.el.spinStatus.textContent = text;
    this.el.spinStatus.className = `spin-status-bar ${tone}`.trim();
  }

  _formatBetSummary(betsMap) {
    const entries = Array.from(betsMap.values());
    if (entries.length <= 3) {
      return entries.map((b) => `${this._betLabel(b)} (${this._formatShort(b.amount)})`).join(', ');
    }
    const total = entries.reduce((s, b) => s + b.amount, 0);
    return `${entries.length} posisi (${this._formatCurrency(total)})`;
  }

  _betLabel(bet) {
    switch (bet.type) {
      case 'straight': return `#${bet.value}`;
      case 'column': return `Col ${bet.value}`;
      case 'dozen': return `${bet.value}st 12`.replace('2st', '2nd').replace('3st', '3rd');
      case 'low': return '1-18';
      case 'high': return '19-36';
      case 'even': return 'Genap';
      case 'odd': return 'Ganjil';
      case 'red': return 'Merah';
      case 'black': return 'Hitam';
      default: return bet.value;
    }
  }

  _formatCurrency(val) {
    return `$${Number(val).toLocaleString('en-US')}`;
  }

  _formatShort(val) {
    if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `$${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}K`;
    return `$${val}`;
  }

  _renderAll(lastWin = 0) {
    this._renderHUD(lastWin);
    this._renderTableBets();
    this._renderRecentNumbers();
    this._renderLog();
    this.el.soundIcon.textContent = this.sound.muted ? '🔇' : '🔊';
  }

  _renderHUD(lastWin = null) {
    this.el.balance.textContent = this._formatCurrency(this.balance);
    this.el.totalBet.textContent = this._formatCurrency(this._getTotalBet());
    if (lastWin !== null) {
      this.el.lastWin.textContent = this._formatCurrency(lastWin);
    }
  }

  _renderTableBets() {
    this.el.table.querySelectorAll('.bet-chip-badge').forEach((b) => b.remove());
    for (const bet of this.bets.values()) {
      const cell = this.el.table.querySelector(
        `.cell[data-bet-type="${bet.type}"][data-bet-value="${bet.value}"]`
      );
      if (!cell) continue;
      const badge = document.createElement('span');
      badge.className = 'bet-chip-badge';
      badge.textContent = this._formatShort(bet.amount);
      cell.appendChild(badge);
    }
  }

  _renderRecentNumbers() {
    if (this.recentNumbers.length === 0) {
      this.el.recentNumbers.innerHTML = '<span class="empty-hint">Belum ada putaran</span>';
      this.el.statRed.textContent = '0%';
      this.el.statBlack.textContent = '0%';
      this.el.statZero.textContent = '0%';
      return;
    }

    this.el.recentNumbers.innerHTML = this.recentNumbers
      .map((num, idx) => {
        const color = window.RouletteWheel.getColor(num);
        return `<span class="num-pill num-${color} ${idx === 0 ? 'is-latest' : ''}">${num}</span>`;
      })
      .join('');

    const total = this.recentNumbers.length;
    let r = 0; let b = 0; let g = 0;
    this.recentNumbers.forEach((n) => {
      const c = window.RouletteWheel.getColor(n);
      if (c === 'red') r++;
      else if (c === 'black') b++;
      else g++;
    });

    this.el.statRed.textContent = `${Math.round((r / total) * 100)}%`;
    this.el.statBlack.textContent = `${Math.round((b / total) * 100)}%`;
    this.el.statZero.textContent = `${Math.round((g / total) * 100)}%`;
  }

  _renderLog() {
    this.el.spinCountLabel.textContent = `${this.spinCount} Putaran`;
    if (this.history.length === 0) {
      this.el.logBody.innerHTML = '<tr class="empty-row"><td colspan="5">Belum ada riwayat putaran.</td></tr>';
      return;
    }

    this.el.logBody.innerHTML = this.history
      .map((item) => {
        const color = window.RouletteWheel.getColor(item.resultNumber);
        const winClass = item.totalReturn > 0 ? 'status-win' : 'status-lose';
        const statusText =
          item.totalReturn > 0
            ? `MENANG +${this._formatCurrency(item.totalReturn)}`
            : `KALAH -${this._formatCurrency(item.totalBet)}`;

        return `
          <tr>
            <td class="mono">${item.spin}</td>
            <td>${item.betSummary}</td>
            <td><span class="num-pill num-${color}">${item.resultNumber}</span></td>
            <td class="${winClass} mono">${statusText}</td>
            <td class="mono">${this._formatCurrency(item.balanceAfter)}</td>
          </tr>
        `;
      })
      .join('');
  }

  _toast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    this.el.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  _saveState() {
    try {
      localStorage.setItem(
        RouletteGame.STORAGE_KEY,
        JSON.stringify({
          balance: this.balance,
          spinCount: this.spinCount,
          recentNumbers: this.recentNumbers,
          history: this.history
        })
      );
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(RouletteGame.STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.balance === 'number') this.balance = data.balance;
      if (typeof data.spinCount === 'number') this.spinCount = data.spinCount;
      if (Array.isArray(data.recentNumbers)) this.recentNumbers = data.recentNumbers;
      if (Array.isArray(data.history)) this.history = data.history;
    } catch (_) {
      // Ignore corrupted localStorage
    }
  }

  _resetGame() {
    if (this.autoSpin) this._toggleAutoSpin();
    this.balance = RouletteGame.INITIAL_BALANCE;
    this.bets.clear();
    this.betHistoryStack = [];
    this.lastBets = null;
    this.history = [];
    this.recentNumbers = [];
    this.spinCount = 0;

    this.el.resultNum.textContent = '-';
    this.el.resultMeta.textContent = 'SIAP';
    this.el.resultBadge.className = 'result-badge';
    this._clearWinnerHighlight();
    this._setStatus('Game di-reset. Silakan pasang taruhan!', '');
    localStorage.removeItem(RouletteGame.STORAGE_KEY);
    this._renderAll(0);
    this._toast('Game berhasil di-reset ke $100,000.', 'success');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.rouletteGame = new RouletteGame();
});
