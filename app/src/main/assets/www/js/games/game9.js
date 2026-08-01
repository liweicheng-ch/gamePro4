/* ============================================================
 * 游戏9：接水果（视觉追踪 · 低龄版"切水果"）
 * requestAnimationFrame 游戏循环，底部平底锅左右滑动接水果
 * 难度：速度 慢→快；同时数量 1→3；炸弹 0→频繁；目标 5→15；20 关
 * ============================================================ */
'use strict';

GameManager.games.fruitCatch = {
  key: 'fruitCatch',
  emoji: '🍉',
  difficulty: 3,          // ⭐⭐⭐
  totalLevels: 20,
  color: '#FF6B6B',
  theme: 'orange',

  state: null,
  _raf: null,
  _spawnTimer: null,

  init(level) {
    // 水果上升速度（px/帧）：2 → 5
    const speed = Math.min(5, 1.6 + level * 0.18);
    // 同时出现数量：1 → 3
    const concurrent = Math.min(1 + Math.floor((level - 1) / 6), 3);
    // 炸弹概率：0 → 0.35（下限 0）
    const bombChance = Math.max(0, Math.min(0.35, (level - 4) * 0.025));
    // 目标数：5 → 15
    const target = Math.min(5 + Math.floor((level - 1) / 2), 15);
    // 水果尺寸：50 → 30
    const size = Math.max(30, 50 - level);

    return {
      level, speed, concurrent, bombChance, target, size,
      caught: 0, fruits: [], done: false,
      panX: 0.5 // 平底锅位置（0-1 比例）
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 彩虹进度条
    const rainbow = document.createElement('div');
    rainbow.className = 'fc-rainbow';
    rainbow.id = 'fc-rainbow';
    rainbow.innerHTML = '<span class="fc-rainbow-fill" id="fc-fill"></span>';
    container.appendChild(rainbow);

    // 游戏区（水果飞行的舞台）
    const stage = document.createElement('div');
    stage.className = 'fc-stage';
    stage.id = 'fc-stage';
    container.appendChild(stage);

    // 平底锅
    const pan = document.createElement('div');
    pan.className = 'fc-pan';
    pan.id = 'fc-pan';
    pan.textContent = '🍳';
    container.appendChild(pan);

    this.startLoop();
  },

  startLoop() {
    const st = this.state;
    this.stopLoop();
    const stage = document.getElementById('fc-stage');
    const pan = document.getElementById('fc-pan');

    // 移动平底锅（touch/mouse 拖动）
    const movePan = (clientX) => {
      const rect = stage.getBoundingClientRect();
      const rel = (clientX - rect.left) / rect.width;
      st.panX = Math.max(0.05, Math.min(0.95, rel));
      pan.style.left = (st.panX * 100) + '%';
    };
    const onTouch = (e) => {
      e.preventDefault();
      const t = e.touches ? e.touches[0] : e;
      movePan(t.clientX);
      GameManager.clearGuide();
    };
    stage.addEventListener('touchmove', onTouch, { passive: false });
    stage.addEventListener('touchstart', onTouch, { passive: false });
    stage.addEventListener('mousemove', onTouch);
    stage.addEventListener('mousedown', onTouch);

    // 生成水果
    const spawnFruit = () => {
      if (st.done) return;
      // 控制并发数量
      const activeFruits = st.fruits.filter(f => !f.dead).length;
      if (activeFruits >= st.concurrent) return;
      const isBomb = Math.random() < st.bombChance;
      const el = document.createElement('div');
      el.className = 'fc-fruit' + (isBomb ? ' bomb' : '');
      el.textContent = isBomb ? '💣' : pickRandom(['🍎', '🍊', '🍋', '🍇', '🍉', '🍓', '🍑']);
      el.style.width = st.size + 'px';
      el.style.height = st.size + 'px';
      el.style.fontSize = st.size + 'px';
      el.style.left = (Math.random() * 80 + 5) + '%';
      el.style.bottom = '0';
      stage.appendChild(el);
      st.fruits.push({
        el, isBomb,
        x: parseFloat(el.style.left) / 100 * stage.offsetWidth,
        y: stage.offsetHeight,
        vy: -(st.speed + Math.random() * 1.5),
        vx: (Math.random() - 0.5) * 2,
        dead: false
      });
    };
    this._spawnTimer = setInterval(spawnFruit, 900);

    // 游戏循环
    const loop = () => {
      const stageRect = stage.getBoundingClientRect();
      const panRect = pan.getBoundingClientRect();
      for (const f of st.fruits) {
        if (f.dead) continue;
        f.x += f.vx;
        f.y += f.vy;
        f.el.style.transform = 'translate(' + f.x + 'px,' + f.y + 'px)';

        // 掉出舞台底部
        if (f.y > stageRect.height + 40) {
          f.dead = true;
          f.el.remove();
          continue;
        }

        // 与平底锅碰撞（矩形碰撞）
        const fr = f.el.getBoundingClientRect();
        if (fr.bottom >= panRect.top && fr.bottom <= panRect.bottom + 20 &&
            fr.right >= panRect.left && fr.left <= panRect.right) {
          f.dead = true;
          f.el.remove();
          if (f.isBomb) {
            // 炸弹：惩罚
            GameManager.playEffect('bomb');
            pan.classList.add('shake');
            setTimeout(() => pan.classList.remove('shake'), 450);
            st.caught = Math.max(0, st.caught - 1);
          } else {
            // 接住水果：果汁飞溅
            st.caught++;
            GameManager.spawnParticles(fr.left + fr.width / 2, fr.top + fr.height / 2, 20, ['#FF6B6B', '#FFD93D', '#FF9F43', '#B388FF']);
            GameManager.playEffect('pop');
            pan.classList.add('fc-bounce');
            setTimeout(() => pan.classList.remove('fc-bounce'), 300);
          }
          this.updateRainbow();
        }
      }
      st.fruits = st.fruits.filter(f => !f.dead);
      if (!st.done) this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);

    // 引导：拖平底锅（提示位置）
    GameManager.showGuideHand(pan, 4000);
  },

  updateRainbow() {
    const st = this.state;
    const fill = document.getElementById('fc-fill');
    if (fill) fill.style.width = (st.caught / st.target * 100) + '%';
    if (st.caught >= st.target && !st.done) {
      st.done = true;
      this.stopLoop();
      // 水果彩虹庆祝
      document.querySelectorAll('.fc-fruit').forEach(f => f.remove());
      GameManager.onCorrect(window.innerWidth / 2, window.innerHeight / 2);
      GameManager.confetti(30);
      setTimeout(() => { GameManager.goToNextLevel(); }, 1800);
    }
  },

  stopLoop() {
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
    if (this._spawnTimer) { clearInterval(this._spawnTimer); this._spawnTimer = null; }
  },

  bindEvents() {},

  checkResult() { return { win: false, feedback: 'ignore' }; },

  cleanup() {
    this.stopLoop();
  }
};
