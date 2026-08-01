/* ============================================================
 * 游戏5：宝宝走迷宫（空间感知）
 * 递归回溯生成迷宫 + 底部四方向大按钮
 * 难度：网格 4×4→7×7；路径 直线→多弯→死路；20 关
 * ============================================================ */
'use strict';

GameManager.games.maze = {
  key: 'maze',
  emoji: '🚗',
  difficulty: 4,          // ⭐⭐⭐⭐
  totalLevels: 20,
  color: '#FF9F43',
  theme: 'green',

  state: null,

  init(level) {
    // 迷宫内部维度：4→7（生成网格为 2n+1，即 9×9→15×15，保证递归回溯树完整）
    let n = 4 + Math.floor((level - 1) / 5);
    if (n > 7) n = 7;
    const grid = this.generateMaze(n);
    const rows = grid.length;
    const cols = grid[0].length;

    // 起点左上、终点右下（最远距离）
    const start = { r: 0, c: 0 };
    const end = { r: rows - 1, c: cols - 1 };
    grid[start.r][start.c] = 2;
    grid[end.r][end.c] = 3;

    return {
      level,
      grid, rows, cols,
      player: { ...start }, end: { ...end },
      moveCount: 0
    };
  },

  /** 递归回溯迷宫生成（奇数网格，保证有解） */
  generateMaze(n) {
    const size = n * 2 + 1;
    const grid = [];
    for (let r = 0; r < size; r++) {
      grid.push([]);
      for (let c = 0; c < size; c++) grid[r].push(1);
    }
    const carve = (r, c) => {
      grid[r][c] = 0;
      const dirs = shuffle([[0, 2], [0, -2], [2, 0], [-2, 0]]);
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && grid[nr][nc] === 1) {
          grid[r + dr / 2][c + dc / 2] = 0;
          carve(nr, nc);
        }
      }
    };
    carve(0, 0);
    return grid;
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    const wrap = document.createElement('div');
    wrap.className = 'mz-wrap';

    // 迷宫网格
    const gridEl = document.createElement('div');
    gridEl.className = 'mz-grid';
    gridEl.id = 'mz-grid';
    gridEl.style.gridTemplateColumns = 'repeat(' + data.cols + ', 1fr)';
    this.renderGrid(gridEl, data);
    wrap.appendChild(gridEl);

    // 方向按钮
    const controls = document.createElement('div');
    controls.className = 'mz-controls';
    const dirs = [
      { d: 'up', e: '⬆️', cls: 'up' },
      { d: 'left', e: '⬅️', cls: 'left' },
      { d: 'down', e: '⬇️', cls: 'down' },
      { d: 'right', e: '➡️', cls: 'right' }
    ];
    dirs.forEach(dir => {
      const btn = document.createElement('div');
      btn.className = 'mz-btn ' + dir.cls;
      btn.dataset.dir = dir.d;
      btn.textContent = dir.e;
      controls.appendChild(btn);
    });
    wrap.appendChild(controls);
    container.appendChild(wrap);

    // 引导：点击右方向键（起点通常在左上角，向右走）
    const firstBtn = controls.querySelector('[data-dir="right"]');
    if (firstBtn) GameManager.showGuideHand(firstBtn, 4000);
  },

  renderGrid(gridEl, data) {
    gridEl.innerHTML = '';
    const grid = data.grid;
    // 单元格尺寸自适应：网格总宽 ≤ 84vw，按列数均分
    const cellW = (Math.min(window.innerWidth * 0.84, 360) - data.cols * 2 - 8) / data.cols;
    for (let r = 0; r < data.rows; r++) {
      for (let c = 0; c < data.cols; c++) {
        const cell = document.createElement('div');
        cell.className = 'mz-cell';
        cell.dataset.row = r;
        cell.dataset.col = c;
        cell.style.width = Math.max(16, cellW) + 'px';
        cell.style.fontSize = Math.max(10, cellW * 0.55) + 'px';
        const v = grid[r][c];
        if (v === 1) cell.classList.add('wall');
        else if (v === 2) {
          cell.classList.add('path', 'player');
          cell.textContent = '🚗';
        } else if (v === 3) {
          cell.classList.add('path', 'end');
          cell.textContent = '🚩';
        } else {
          cell.classList.add('path');
          // 路径上点缀小星星引导
          if ((r + c) % 3 === 0) cell.textContent = '✨';
        }
        gridEl.appendChild(cell);
      }
    }
  },

  bindEvents() {
    const btns = document.querySelectorAll('.mz-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => this.move(btn.dataset.dir));
    });
  },

  move(direction) {
    const st = this.state;
    if (st.done) return;
    const { r, c } = st.player;
    let nr = r, nc = c;
    if (direction === 'up') nr--;
    else if (direction === 'down') nr++;
    else if (direction === 'left') nc--;
    else if (direction === 'right') nc++;

    // 边界/撞墙
    if (nr < 0 || nr >= st.rows || nc < 0 || nc >= st.cols || st.grid[nr][nc] === 1) {
      GameManager.onError();
      // 玩家颠簸
      const playerEl = document.querySelector('.mz-cell.player');
      if (playerEl) {
        playerEl.classList.add('shake');
        setTimeout(() => playerEl.classList.remove('shake'), 450);
      }
      return { win: false, feedback: 'error' };
    }

    // 移动
    st.grid[r][c] = 0;
    st.grid[nr][nc] = 2;
    st.player = { r: nr, c: nc };
    st.moveCount++;
    GameManager.playEffect('click');
    this.renderGrid(document.getElementById('mz-grid'), st);

    // 到达终点
    if (nr === st.end.r && nc === st.end.c) {
      st.done = true;
      const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      GameManager.onCorrect(center.x, center.y);
      // 星星升空
      document.querySelectorAll('.mz-cell.path .mz-cell').forEach(() => {});
      setTimeout(() => { GameManager.goToNextLevel(); }, 1500);
      return { win: true, feedback: 'win' };
    }
    return { win: false, feedback: 'move' };
  },

  checkResult(payload) {
    return this.move(payload.direction);
  },

  cleanup() {}
};
