import confetti from 'canvas-confetti';
import { GameLogic } from './gameLogic.js';
import { ThreeScene } from './threeScene.js';

class App {
  constructor() {
    this.mode = 'pvp'; // 'pvp' or 'ai'
    this.aiDifficulty = 'medium'; // 'easy', 'medium', 'hard'
    
    this.gameLogic = new GameLogic(3);
    this.threeScene = null;

    // DOM Element Cache
    this.dom = {
      container: document.getElementById('canvas-container'),
      turnIndicator: document.getElementById('turn-indicator'),
      statusText: document.getElementById('status-text'),
      scoreP1: document.getElementById('score-p1'),
      scoreP2: document.getElementById('score-p2'),
      scoreDraw: document.getElementById('score-draw'),
      p2Label: document.getElementById('p2-label'),
      layerSelector: document.getElementById('layer-selector'),
      aiDiffGroup: document.getElementById('ai-diff-group'),
      
      // Buttons
      btnRestart: document.getElementById('btn-restart'),
      btnResetCam: document.getElementById('btn-reset-cam'),
      btnHelp: document.getElementById('btn-help'),
      btnCloseHelp: document.getElementById('btn-close-help'),
      btnModalRestart: document.getElementById('btn-modal-restart'),
      
      // Modals
      modalWinner: document.getElementById('modal-winner'),
      modalHelp: document.getElementById('modal-help'),
      winnerTitle: document.getElementById('winner-title'),
      winnerSub: document.getElementById('winner-sub'),
      winnerIcon: document.getElementById('winner-icon')
    };

    this.init();
  }

  init() {
    // Initialize 3D Scene
    this.threeScene = new ThreeScene(
      this.dom.container,
      this.gameLogic,
      (index) => this.handleCellClick(index)
    );

    this.renderLayerSelector();
    this.setupUIEventListeners();
    this.updateStatusUI();
  }

  setupUIEventListeners() {
    // Restart Button
    this.dom.btnRestart.addEventListener('click', () => this.restartGame());
    this.dom.btnModalRestart.addEventListener('click', () => {
      this.dom.modalWinner.classList.add('hidden');
      this.restartGame();
    });

    // Reset Camera Button
    this.dom.btnResetCam.addEventListener('click', () => {
      this.threeScene.resetCamera();
    });

    // Help Modal
    this.dom.btnHelp.addEventListener('click', () => {
      this.dom.modalHelp.classList.remove('hidden');
    });
    this.dom.btnCloseHelp.addEventListener('click', () => {
      this.dom.modalHelp.classList.add('hidden');
    });

    // Mode Selector (PvP vs AI)
    document.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('[data-mode]').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        this.mode = e.target.dataset.mode;
        if (this.mode === 'ai') {
          this.dom.aiDiffGroup.classList.remove('hidden');
          this.dom.p2Label.textContent = 'CPU (AI)';
        } else {
          this.dom.aiDiffGroup.classList.add('hidden');
          this.dom.p2Label.textContent = 'PLAYER 2 (O)';
        }
        this.restartGame();
      });
    });

    // AI Difficulty Selector
    document.querySelectorAll('[data-diff]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('[data-diff]').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.aiDifficulty = e.target.dataset.diff;
      });
    });

    // Grid Size Selector (3x3x3 vs 4x4x4)
    document.querySelectorAll('[data-size]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('[data-size]').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');

        const newSize = parseInt(e.target.dataset.size, 10);
        this.gameLogic.setSize(newSize);
        this.threeScene.buildGrid();
        this.renderLayerSelector();
        this.restartGame();
      });
    });
  }

  renderLayerSelector() {
    const N = this.gameLogic.size;
    this.dom.layerSelector.innerHTML = '';

    // "All" Button
    const allBtn = document.createElement('button');
    allBtn.className = 'layer-btn active';
    allBtn.textContent = 'ALL';
    allBtn.addEventListener('click', () => {
      document.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
      allBtn.classList.add('active');
      this.threeScene.setYLayerFilter(-1);
    });
    this.dom.layerSelector.appendChild(allBtn);

    // Specific Layer Buttons (Y0, Y1, ...)
    for (let y = 0; y < N; y++) {
      const btn = document.createElement('button');
      btn.className = 'layer-btn';
      btn.textContent = `L${y + 1}`;
      btn.addEventListener('click', () => {
        document.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.threeScene.setYLayerFilter(y);
      });
      this.dom.layerSelector.appendChild(btn);
    }
  }

  handleCellClick(index) {
    if (this.gameLogic.isGameOver) return;

    // Check if AI turn in AI mode
    if (this.mode === 'ai' && this.gameLogic.currentPlayer === 2) return;

    this.executeMove(index);
  }

  executeMove(index) {
    const currentPlayer = this.gameLogic.currentPlayer;
    const result = this.gameLogic.makeMove(index);

    if (!result) return; // Invalid move

    // Add Symbol to 3D Scene
    this.threeScene.addSymbol(index, currentPlayer);
    this.updateStatusUI();

    if (result.status === 'win') {
      this.handleGameOver('win', result.winner, result.line);
    } else if (result.status === 'draw') {
      this.handleGameOver('draw');
    } else {
      // Trigger AI Move if it's AI's turn
      if (this.mode === 'ai' && this.gameLogic.currentPlayer === 2 && !this.gameLogic.isGameOver) {
        setTimeout(() => {
          const aiMoveIndex = this.gameLogic.getAIMove(this.aiDifficulty, 2);
          if (aiMoveIndex !== null) {
            this.executeMove(aiMoveIndex);
          }
        }, 400);
      }
    }
  }

  handleGameOver(type, winnerPlayer, line) {
    this.updateScoreboardUI();

    if (type === 'win') {
      this.threeScene.drawWinningBeam(line, winnerPlayer);

      const isP1Win = winnerPlayer === 1;
      const winnerName = isP1Win ? 'PLAYER 1 (X)' : (this.mode === 'ai' ? 'CPU (AI)' : 'PLAYER 2 (O)');

      this.dom.winnerIcon.textContent = isP1Win ? '👑' : (this.mode === 'ai' ? '🤖' : '🎉');
      this.dom.winnerTitle.textContent = `${winnerName} の勝利！`;
      this.dom.winnerSub.textContent = `${this.gameLogic.size}マス一列を直線上に見事揃えました！`;

      // Confetti effect
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });

    } else {
      this.dom.winnerIcon.textContent = '🤝';
      this.dom.winnerTitle.textContent = '引き分け！';
      this.dom.winnerSub.textContent = 'すべてのマスが埋まりました。';
    }

    setTimeout(() => {
      this.dom.modalWinner.classList.remove('hidden');
    }, 1000);
  }

  restartGame() {
    this.gameLogic.initBoard();
    this.threeScene.buildGrid();
    this.updateStatusUI();
  }

  updateStatusUI() {
    const p = this.gameLogic.currentPlayer;
    const isP1 = p === 1;

    this.dom.turnIndicator.className = `turn-indicator ${isP1 ? 'p1-turn' : 'p2-turn'}`;

    if (this.gameLogic.isGameOver) {
      this.dom.statusText.textContent = 'ゲーム終了';
    } else {
      const pName = isP1 ? 'PLAYER 1 (X)' : (this.mode === 'ai' ? 'CPU (AI)' : 'PLAYER 2 (O)');
      this.dom.statusText.textContent = `${pName} のターン`;
    }
  }

  updateScoreboardUI() {
    this.dom.scoreP1.textContent = this.gameLogic.scores[1];
    this.dom.scoreP2.textContent = this.gameLogic.scores[2];
    this.dom.scoreDraw.textContent = this.gameLogic.scores.draw;
  }
}

// Start Application on Load
window.addEventListener('DOMContentLoaded', () => {
  new App();
});
