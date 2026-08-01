/* ============================================================
 * 游戏4：找不同（视觉分辨）
 * 左右两张 Emoji 场景图，点击右侧差异点
 * 难度：网格 4×4→6×6；差异点 1→4；差异 明显→细微；20 关
 * ============================================================ */
'use strict';

GameManager.games.findDiff = {
  key: 'findDiff',
  emoji: '🔍',
  difficulty: 3,          // ⭐⭐⭐
  totalLevels: 20,
  color: '#6BCB77',
  theme: 'green',

  state: null,

  /** 场景主题池（4 组，每 5 关换主题） */
  themes: [
    ['🏠', '🚪', '🪟', '🌳', '☀️', '🌺'],           // 房子与花园
    ['🐘', '🦒', '🦁', '🐒', '🐼', '🦜'],           // 动物园
    ['🚗', '🚌', '🚲', '✈️', '🚀', '⛵'],           // 交通工具
    ['🐠', '🐙', '🦀', '🐬', '🐳', '🐚']            // 海底世界
  ],

  init(level) {
    let gridSize = 4;
    if (level > 15) gridSize = 6;
    else if (level > 9) gridSize = 5;

    // 差异点数量：1→2→3→4
    let diffCount = 1;
    if (level >= 16) diffCount = 4;
    else if (level >= 10) diffCount = 3;
    else if (level >= 5) diffCount = 2;

    const theme = this.themes[Math.min(Math.floor((level - 1) / 5), 3)];
    const total = gridSize * gridSize;

    // 左侧网格：填充主题 emoji（带随机点缀）
    const gridEmojis = [];
    for (let i = 0; i < total; i++) {
      gridEmojis.push(theme[i % theme.length]);
    }

    // 挑差异点
    const diffIndices = [];
    const used = new Set();
    while (diffIndices.length < diffCount) {
      const idx = randInt(0, total - 1);
      if (!used.has(idx)) { used.add(idx); diffIndices.push(idx); }
    }

    // 右侧网格：差异点替换（细微差异 = 同主题另一 emoji）
    const rightGrid = gridEmojis.slice();
    diffIndices.forEach(idx => {
      let repl = theme[randInt(0, theme.length - 1)];
      let guard = 0;
      while (repl === gridEmojis[idx] && guard < 20) {
        repl = theme[randInt(0, theme.length - 1)];
        guard++;
      }
      rightGrid[idx] = repl;
    });

    return {
      level, gridSize, diffIndices, totalDiffs: diffCount,
      gridEmojis, rightGrid, foundIndices: []
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 🔍 放大镜提示（左右图之间）
    const layout = document.createElement('div');
    layout.className = 'fd-layout';

    // 左侧图（不可点击）
    layout.appendChild(this.buildGrid(data.gridEmojis, data.gridSize, false));

    const zoom = document.createElement('div');
    zoom.className = 'fd-zoom';
    zoom.textContent = '🔍';
    layout.appendChild(zoom);

    // 右侧图（可点击）
    const rightGrid = this.buildGrid(data.rightGrid, data.gridSize, true, data);
    layout.appendChild(rightGrid);
    container.appendChild(layout);

    // 计数条
    const counter = document.createElement('div');
    counter.className = 'fd-counter';
    counter.id = 'fd-counter';
    counter.innerHTML = '🔍 <span id="fd-found">0</span> <span class="fd-total">/ ' + data.totalDiffs + '</span>';
    container.appendChild(counter);

    // 引导：第一个未找到的差异点
    const first = data.diffIndices.find(i => !data.foundIndices.includes(i));
    if (first !== undefined) {
      const target = rightGrid.querySelector('[data-index="' + first + '"]');
      if (target) GameManager.showGuideHand(target, 4000);
    }
  },

  buildGrid(emojis, size, clickable, data) {
    const grid = document.createElement('div');
    grid.className = 'fd-grid';
    grid.style.gridTemplateColumns = 'repeat(' + size + ', 1fr)';
    emojis.forEach((e, i) => {
      const cell = document.createElement('div');
      cell.className = 'fd-cell';
      cell.textContent = e;
      cell.dataset.index = i;
      if (clickable) {
        cell.classList.add('clickable');
        if (data && data.diffIndices.includes(i) && !data.foundIndices.includes(i)) {
          cell.classList.add('breathe');
        }
      }
      grid.appendChild(cell);
    });
    return grid;
  },

  bindEvents() {
    const cells = document.querySelectorAll('.fd-cell.clickable');
    cells.forEach(cell => {
      cell.addEventListener('click', () => this.checkResult({ index: parseInt(cell.dataset.index, 10), el: cell }));
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const idx = payload.index;

    if (st.diffIndices.includes(idx) && !st.foundIndices.includes(idx)) {
      st.foundIndices.push(idx);
      const cell = payload.el;
      cell.classList.remove('breathe');
      cell.classList.add('fd-found');
      const c = elCenter(cell);
      GameManager.onCorrect(c.x, c.y);
      document.getElementById('fd-found').textContent = st.foundIndices.length;

      if (st.foundIndices.length >= st.totalDiffs) {
        // 全部找到 → 通关
        st.done = true;
        const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        setTimeout(() => {
          GameManager.spawnParticles(center.x, center.y, 50);
          GameManager.goToNextLevel();
        }, 600);
        return { win: true, feedback: 'win' };
      }
      // 引导下一个差异点
      const next = st.diffIndices.find(i => !st.foundIndices.includes(i));
      const cells = document.querySelectorAll('.fd-cell.clickable');
      cells.forEach(c => {
        if (parseInt(c.dataset.index, 10) === next) {
          c.classList.add('breathe');
          GameManager.showGuideHand(c, 2500);
        }
      });
      return { win: true, feedback: 'correct' };
    } else {
      // 非差异点 / 已找到：轻抖
      const cell = payload.el;
      cell.classList.add('shake');
      setTimeout(() => cell.classList.remove('shake'), 400);
      GameManager.onError();
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {}
};
