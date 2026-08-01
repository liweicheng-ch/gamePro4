/* ============================================================
 * 游戏6：形状拼图（图形认知 · 拖拽）
 * 目标图形缺口 + 下方碎片，拖拽碎片到缺口
 * 难度：缺口 2→6；碎片 3→8；旋转干扰；20 关
 * ============================================================ */
'use strict';

GameManager.games.shapePuzzle = {
  key: 'shapePuzzle',
  emoji: '🧩',
  difficulty: 3,          // ⭐⭐⭐
  totalLevels: 20,
  color: '#FF8FA3',
  theme: 'pink',

  state: null,
  _dragGhost: null,

  /** 形状库：emoji + 是否允许旋转干扰 */
  shapeLib: [
    { id: 'circle', e: '🔴' },
    { id: 'square', e: '🟦' },
    { id: 'triangle', e: '🔺' },
    { id: 'star', e: '⭐' },
    { id: 'heart', e: '💛' },
    { id: 'diamond', e: '🔷' },
    { id: 'halfcircle', e: '🌗' },
    { id: 'purple', e: '🟣' }
  ],

  init(level) {
    let slotCount, pieceCount;
    if (level <= 4) { slotCount = 2; pieceCount = 3; }
    else if (level <= 9) { slotCount = 3; pieceCount = 4; }
    else if (level <= 15) { slotCount = 4; pieceCount = 6; }
    else { slotCount = 6; pieceCount = 8; }

    const rotated = level >= 16; // 高关卡：部分碎片带旋转干扰

    // 选形状
    const shapes = shuffle(this.shapeLib).slice(0, pieceCount);
    const slotShapes = shuffle(shapes).slice(0, slotCount);

    // correctMap: pieceId → slotId
    const correctMap = {};
    const slots = slotShapes.map((s, i) => ({ id: i, shape: s.id, e: s.e, filled: false }));
    // 碎片 = slot 对应形状 + 干扰碎片
    const pieces = [];
    const used = new Set();
    slotShapes.forEach((s, i) => {
      pieces.push({ id: i, shape: s.id, e: s.e, slotId: i });
      correctMap[i] = i;
      used.add(s.id);
    });
    const extra = shapes.filter(s => !used.has(s.id));
    let pid = slotCount;
    extra.forEach(s => {
      pieces.push({ id: pid, shape: s.id, e: s.e, slotId: -1 });
      pid++;
    });

    return {
      level, slots, pieces, correctMap, rotated,
      slotsPlaced: 0, totalSlots: slotCount
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 目标图形（缺口区）
    const board = document.createElement('div');
    board.className = 'sp-board';
    const slotGrid = document.createElement('div');
    slotGrid.className = 'sp-slots';
    slotGrid.style.gridTemplateColumns = 'repeat(' + Math.min(data.totalSlots, 3) + ', 1fr)';
    data.slots.forEach(slot => {
      const cell = document.createElement('div');
      cell.className = 'sp-slot';
      cell.dataset.slotId = slot.id;
      cell.innerHTML = '<span class="sp-slot-q">❓</span>';
      slotGrid.appendChild(cell);
    });
    board.appendChild(slotGrid);
    container.appendChild(board);

    // 碎片区
    const tray = document.createElement('div');
    tray.className = 'sp-tray';
    data.pieces.forEach((p, i) => {
      const piece = document.createElement('div');
      piece.className = 'sp-piece bounce-in';
      piece.dataset.pieceId = p.id;
      piece.textContent = p.e;
      if (data.rotated && p.slotId >= 0 && p.shape !== 'circle' && p.shape !== 'heart') {
        piece.classList.add('rotated');
      }
      piece.style.animationDelay = (i * 0.07) + 's';
      tray.appendChild(piece);
    });
    container.appendChild(tray);

    // 引导：拖第一个碎片
    const firstPiece = tray.querySelector('.sp-piece');
    if (firstPiece) GameManager.showGuideHand(firstPiece, 4000);
  },

  bindEvents() {
    const pieces = document.querySelectorAll('.sp-piece');
    const st = this.state;

    pieces.forEach(piece => {
      const startDrag = (e) => {
        if (st.done) return;
        const pid = parseInt(piece.dataset.pieceId, 10);
        const p = st.pieces.find(x => x.id === pid);
        if (p.placed) return;
        e.preventDefault();
        GameManager.clearGuide();

        // 创建跟随手指的幽灵碎片
        const ghost = piece.cloneNode(true);
        ghost.classList.add('sp-ghost');
        ghost.style.width = piece.offsetWidth + 'px';
        ghost.style.height = piece.offsetHeight + 'px';
        document.body.appendChild(ghost);
        st.drag = { pid, ghost, active: true };
        this.moveGhost(e);
      };
      const moveGhost = (e) => {
        if (st.drag && st.drag.active) this.moveGhost(e);
      };
      const endDrag = (e) => {
        if (!st.drag || !st.drag.active) return;
        const pid = st.drag.pid;            // 先取 pid 再清理
        const ghost = st.drag.ghost;
        const gRect = ghost.getBoundingClientRect();
        const gx = gRect.left + gRect.width / 2;
        const gy = gRect.top + gRect.height / 2;
        // 检测命中的 slot
        let targetSlot = null;
        document.querySelectorAll('.sp-slot').forEach(slot => {
          const r = slot.getBoundingClientRect();
          if (gx >= r.left && gx <= r.right && gy >= r.top && gy <= r.bottom) {
            targetSlot = parseInt(slot.dataset.slotId, 10);
          }
        });
        ghost.remove();
        st.drag.active = false;
        st.drag = null;
        if (targetSlot !== null) {
          this.checkResult({ pieceId: pid, slotId: targetSlot });
        } else {
          // 未命中：碎片弹回（原地抖动）
          const orig = document.querySelector('.sp-piece[data-piece-id="' + pid + '"]');
          if (orig) {
            orig.classList.add('shake');
            setTimeout(() => orig.classList.remove('shake'), 450);
          }
        }
      };

      piece.addEventListener('touchstart', startDrag, { passive: false });
      piece.addEventListener('mousedown', startDrag);
      document.addEventListener('touchmove', moveGhost, { passive: false });
      document.addEventListener('mousemove', moveGhost);
      document.addEventListener('touchend', endDrag);
      document.addEventListener('mouseup', endDrag);
    });
  },

  moveGhost(e) {
    const st = this.state;
    if (!st.drag || !st.drag.active || !st.drag.ghost) return;
    const touch = e.touches ? e.touches[0] : e;
    if (!touch) return;
    st.drag.ghost.style.left = (touch.clientX - st.drag.ghost.offsetWidth / 2) + 'px';
    st.drag.ghost.style.top = (touch.clientY - st.drag.ghost.offsetHeight / 2) + 'px';
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const piece = st.pieces.find(p => p.id === payload.pieceId);
    const slot = st.slots.find(s => s.id === payload.slotId);
    if (!piece || !slot || piece.placed || slot.filled) {
      return { win: false, feedback: 'error' };
    }

    if (st.correctMap[piece.id] === slot.id) {
      // 匹配：吸附进缺口
      piece.placed = true;
      slot.filled = true;
      st.slotsPlaced++;
      const slotEl = document.querySelector('.sp-slot[data-slot-id="' + slot.id + '"]');
      const pieceEl = document.querySelector('.sp-piece[data-piece-id="' + piece.id + '"]');
      if (slotEl) {
        slotEl.classList.add('sp-filled');
        slotEl.innerHTML = '';
        const placed = document.createElement('div');
        placed.className = 'sp-placed';
        placed.textContent = piece.e;
        placed.classList.add('pop');
        slotEl.appendChild(placed);
      }
      if (pieceEl) pieceEl.classList.add('sp-used');
      const c = slotEl ? elCenter(slotEl) : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      GameManager.onCorrect(c.x, c.y);
      GameManager.playEffect('pop');

      if (st.slotsPlaced >= st.totalSlots) {
        st.done = true;
        setTimeout(() => {
          document.querySelector('.sp-board').classList.add('spin-win');
          GameManager.spawnParticles(window.innerWidth / 2, window.innerHeight / 2, 50);
          GameManager.goToNextLevel();
        }, 600);
        return { win: true, feedback: 'win' };
      }
      return { win: true, feedback: 'correct' };
    } else {
      // 不匹配：碎片弹回
      const pieceEl = document.querySelector('.sp-piece[data-piece-id="' + piece.id + '"]');
      if (pieceEl) {
        pieceEl.classList.add('shake');
        setTimeout(() => pieceEl.classList.remove('shake'), 450);
      }
      GameManager.onError();
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {
    if (this._dragGhost) this._dragGhost.remove();
    this._dragGhost = null;
  }
};
