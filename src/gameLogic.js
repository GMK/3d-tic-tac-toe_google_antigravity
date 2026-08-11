/**
 * 3D Tic-Tac-Toe Game Logic & AI Algorithm
 */

export class GameLogic {
  constructor(size = 3) {
    this.size = size; // 3 or 4
    this.board = []; // Array of length size^3, stores null, 1 (P1), or 2 (P2)
    this.winningLines = [];
    this.scores = { 1: 0, 2: 0, draw: 0 };
    this.currentPlayer = 1; // 1 or 2
    this.isGameOver = false;
    this.winningLine = null; // Stored when someone wins
    
    this.initBoard();
  }

  initBoard() {
    const totalCells = Math.pow(this.size, 3);
    this.board = new Array(totalCells).fill(null);
    this.currentPlayer = 1;
    this.isGameOver = false;
    this.winningLine = null;
    this.generateWinningLines();
  }

  setSize(newSize) {
    this.size = newSize;
    this.initBoard();
  }

  // Convert (x, y, z) to 1D index
  getIndex(x, y, z) {
    return x + y * this.size + z * this.size * this.size;
  }

  // Convert 1D index to (x, y, z)
  getCoords(index) {
    const s = this.size;
    const x = index % s;
    const y = Math.floor((index / s) % s);
    const z = Math.floor(index / (s * s));
    return { x, y, z };
  }

  // Pre-generate all 49 (size 3) or 76 (size 4) winning line combinations
  generateWinningLines() {
    this.winningLines = [];
    const N = this.size;

    // 1. Parallel to axes (X, Y, Z)
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) {
        // Along X-axis (fixed y=a, z=b)
        const lineX = [];
        for (let x = 0; x < N; x++) lineX.push(this.getIndex(x, a, b));
        this.winningLines.push(lineX);

        // Along Y-axis (fixed x=a, z=b)
        const lineY = [];
        for (let y = 0; y < N; y++) lineY.push(this.getIndex(a, y, b));
        this.winningLines.push(lineY);

        // Along Z-axis (fixed x=a, y=b)
        const lineZ = [];
        for (let z = 0; z < N; z++) lineZ.push(this.getIndex(a, b, z));
        this.winningLines.push(lineZ);
      }
    }

    // 2. 2D Diagonals on planes
    for (let k = 0; k < N; k++) {
      // XY plane at fixed z=k
      const xyDiag1 = [], xyDiag2 = [];
      // YZ plane at fixed x=k
      const yzDiag1 = [], yzDiag2 = [];
      // ZX plane at fixed y=k
      const zxDiag1 = [], zxDiag2 = [];

      for (let i = 0; i < N; i++) {
        xyDiag1.push(this.getIndex(i, i, k));
        xyDiag2.push(this.getIndex(i, N - 1 - i, k));

        yzDiag1.push(this.getIndex(k, i, i));
        yzDiag2.push(this.getIndex(k, i, N - 1 - i));

        zxDiag1.push(this.getIndex(i, k, i));
        zxDiag2.push(this.getIndex(N - 1 - i, k, i));
      }
      this.winningLines.push(xyDiag1, xyDiag2, yzDiag1, yzDiag2, zxDiag1, zxDiag2);
    }

    // 3. 3D Main Space Diagonals
    const d1 = [], d2 = [], d3 = [], d4 = [];
    for (let i = 0; i < N; i++) {
      d1.push(this.getIndex(i, i, i));
      d2.push(this.getIndex(N - 1 - i, i, i));
      d3.push(this.getIndex(i, N - 1 - i, i));
      d4.push(this.getIndex(i, i, N - 1 - i));
    }
    this.winningLines.push(d1, d2, d3, d4);
  }

  // Attempt move
  makeMove(index) {
    if (this.isGameOver || this.board[index] !== null) {
      return false;
    }

    this.board[index] = this.currentPlayer;

    // Check win condition
    const win = this.checkWin(this.currentPlayer);
    if (win) {
      this.isGameOver = true;
      this.winningLine = win;
      this.scores[this.currentPlayer]++;
      return { status: 'win', winner: this.currentPlayer, line: win };
    }

    // Check draw
    if (this.board.every(cell => cell !== null)) {
      this.isGameOver = true;
      this.scores.draw++;
      return { status: 'draw' };
    }

    // Switch turn
    this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
    return { status: 'ongoing', nextPlayer: this.currentPlayer };
  }

  checkWin(player) {
    for (const line of this.winningLines) {
      if (line.every(idx => this.board[idx] === player)) {
        return line;
      }
    }
    return null;
  }

  getEmptyIndices() {
    const empty = [];
    for (let i = 0; i < this.board.length; i++) {
      if (this.board[i] === null) empty.push(i);
    }
    return empty;
  }

  // AI Move Generator
  getAIMove(difficulty = 'medium', aiPlayer = 2) {
    const emptyIndices = this.getEmptyIndices();
    if (emptyIndices.length === 0) return null;

    const humanPlayer = aiPlayer === 1 ? 2 : 1;
    const N = this.size;

    // 1. Easy Mode: Pure Random
    if (difficulty === 'easy') {
      return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }

    // 2. Medium & Hard: Immediate Win Check
    for (const idx of emptyIndices) {
      this.board[idx] = aiPlayer;
      if (this.checkWin(aiPlayer)) {
        this.board[idx] = null;
        return idx; // Win immediately
      }
      this.board[idx] = null;
    }

    // 3. Medium & Hard: Immediate Block Check
    for (const idx of emptyIndices) {
      this.board[idx] = humanPlayer;
      if (this.checkWin(humanPlayer)) {
        this.board[idx] = null;
        return idx; // Block human win
      }
      this.board[idx] = null;
    }

    if (difficulty === 'medium') {
      // Prefer center or corners, otherwise random
      const preferred = this.getStrategicIndices();
      const validPreferred = preferred.filter(idx => this.board[idx] === null);
      if (validPreferred.length > 0 && Math.random() < 0.7) {
        return validPreferred[Math.floor(Math.random() * validPreferred.length)];
      }
      return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }

    // 4. Hard Mode: Evaluated Heuristic Positioning
    let bestScore = -Infinity;
    let bestMove = emptyIndices[0];

    for (const idx of emptyIndices) {
      this.board[idx] = aiPlayer;
      let score = this.evaluateMove(idx, aiPlayer, humanPlayer);
      this.board[idx] = null;

      if (score > bestScore) {
        bestScore = score;
        bestMove = idx;
      }
    }

    return bestMove;
  }

  getStrategicIndices() {
    const N = this.size;
    const center = [];
    if (N % 2 === 1) {
      const mid = Math.floor(N / 2);
      center.push(this.getIndex(mid, mid, mid));
    } else {
      // 4x4x4 center 8 cells
      const m1 = 1, m2 = 2;
      for (const x of [m1, m2]) {
        for (const y of [m1, m2]) {
          for (const z of [m1, m2]) {
            center.push(this.getIndex(x, y, z));
          }
        }
      }
    }
    return center;
  }

  evaluateMove(idx, aiPlayer, humanPlayer) {
    let score = 0;

    // Count how many winning lines pass through this cell
    for (const line of this.winningLines) {
      if (!line.includes(idx)) continue;

      let aiCount = 0;
      let humanCount = 0;

      for (const cell of line) {
        if (this.board[cell] === aiPlayer) aiCount++;
        else if (this.board[cell] === humanPlayer) humanCount++;
      }

      // If line contains both players, it's blocked for both
      if (aiCount > 0 && humanCount > 0) continue;

      if (aiCount > 0) {
        score += Math.pow(10, aiCount); // Creates 2-in-a-row or 3-in-a-row
      } else if (humanCount === 0) {
        score += 1; // Open line
      }
    }

    // Bonus for center and main diagonal positions
    const { x, y, z } = this.getCoords(idx);
    const N = this.size;
    const mid = (N - 1) / 2;
    const distFromCenter = Math.abs(x - mid) + Math.abs(y - mid) + Math.abs(z - mid);
    score += (N * 3 - distFromCenter) * 2;

    return score;
  }
}
