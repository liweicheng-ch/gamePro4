/* ============================================================
 * 游戏7：打地鼠（反应力）
 * 洞口随机冒出动物（偶尔炸弹），点击得分，达目标分通关
 * 难度：洞口 3→9；停留 2s→0.8s；炸弹 0→3；20 关
 * ============================================================ */
'use strict';

GameManager.games.whackMole = {
  key: 'whackMole',
  emoji: '🐹',
  difficulty: 3,          // ⭐⭐⭐
  totalLevels: 20,
  color: '#A8D8F0',
  theme: 'green',

  state: null,
  _interval: null,

  init(level) {
    // 洞口数：3 → 6 → 9
    let holeCount = 3;
    if (level >= 10) holeCount = 9;
    else if (level >= 5) holeCount = 6;
    // 动物停留时间：2000 → 800ms
    const stayTime = Math.max(800, 2000 - level * 60);
    // 目标分：5 → 15
    const targetScore = Math.min(5 + Math.floor((level - 1) / 2), 15);
    // 炸弹数：0 → 3
    const bombCount = level <= 4 ? 0 : (level <= 9 ? 1 : (level <= 15 ? 2 : 3));
    // 出现间隔：1500 → 700ms
    const spawnInterval = Math.max(700, 1600 - level * 45);

    return {
      level, holeCount, stayTime, targetScore, bombCount, spawnInterval,
      score: 0, lives: 3,
      activeIndex: -1, activeType: null, // 'animal' | 'bomb'
      done: false
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 状态条：得分 ⭐ x/目标  ❤️ x/3
    const status = document.createElement('div');
    status.className = 'wm-status';
    status.id = 'wm-status';
    status.innerHTML =
      '<span id="wm-score">⭐ 0/' + data.targetScore + '</span>' +
      '<span id="wm-lives">❤️❤️❤️</span>';
    container.appendChild(status);

    // 洞口网格
    const grid = document.createElement('div');
    grid.className = 'wm-grid';
    grid.style.gridTemplateColumns = 'repeat(' + (data.holeCount === 3 ? 3 : 3) + ', 1fr)';
    for (let i = 0; i < data.holeCount; i++) {
      const hole = document.createElement('div');
      hole.className = 'wm-hole';
      hole.dataset.index = i;
      const animal = document.createElement('div');
      animal.className = 'wm-animal';
      hole.appendChild(animal);
      grid.appendChild(hole);
    }
    container.appendChild(grid);

    // 引导：点击第一个洞口
    const first = grid.querySelector('.wm-hole');
    if (first) GameManager.showGuideHand(first, 4000);

    this.startGame();
  },

  startGame() {
    const st = this.state;
    this.stopGame();
    const spawn = () => {
      if (st.done) return;
      // 隐藏当前
      this.hideActive();
      // 随机选洞口
      const idx = randInt(0, st.holeCount - 1);
      // 炸弹概率：随关卡提升
      const bombChance = st.bombCount / st.holeCount * 0.8;
      const isBomb = Math.random() < bombChance && st.bombCount > 0;
      st.activeIndex = idx;
      st.activeType = isBomb ? 'bomb' : 'animal';
      const hole = document.querySelector('.wm-hole[data-index="' + idx + '"]');
      const animal = hole ? hole.querySelector('.wm-animal') : null;
      if (animal) {
        animal.textContent = isBomb ? '💣' : pickRandom(['🐹', '🐰', '🐱', '🐿️', '🦔']);
        animal.classList.add('up');
      }
      // 停留后缩回
      setTimeout(() => {
        if (st.activeIndex === idx && !st.done) this.hideActive();
      }, st.stayTime);
    };
    this._interval = setInterval(spawn, st.spawnInterval);
    setTimeout(spawn, 600);
  },

  hideActive() {
    const st = this.state;
    if (st.activeIndex < 0) return;
    const hole = document.querySelector('.wm-hole[data-index="' + st.activeIndex + '"]');
    if (hole) {
      const animal = hole.querySelector('.wm-animal');
      if (animal) animal.classList.remove('up');
    }
    st.activeIndex = -1;
    st.activeType = null;
  },

  stopGame() {
    if (this._interval) { clearInterval(this._interval); this._interval = null; }
  },

  bindEvents() {
    const holes = document.querySelectorAll('.wm-hole');
    holes.forEach(hole => {
      hole.addEventListener('click', () => {
        const idx = parseInt(hole.dataset.index, 10);
        this.checkResult({ index: idx, el: hole });
      });
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const idx = payload.index;
    const hole = payload.el;

    if (st.activeIndex === idx && st.activeType === 'animal') {
      // 打中动物
      st.score++;
      const animal = hole.querySelector('.wm-animal');
      animal.classList.remove('up');
      animal.classList.add('hit');
      setTimeout(() => animal.classList.remove('hit'), 400);
      const c = elCenter(hole);
      GameManager.onCorrect(c.x, c.y);
      document.getElementById('wm-score').textContent = '⭐ ' + st.score + '/' + st.targetScore;
      st.activeIndex = -1;
      st.activeType = null;

      if (st.score >= st.targetScore) {
        st.done = true;
        this.stopGame();
        setTimeout(() => {
          // 所有洞口同时弹出动物庆祝
          document.querySelectorAll('.wm-animal').forEach(a => {
            a.textContent = '🎉';
            a.classList.add('up');
          });
          GameManager.spawnParticles(window.innerWidth / 2, window.innerHeight / 2, 50);
          GameManager.goToNextLevel();
        }, 800);
        return { win: true, feedback: 'win' };
      }
      return { win: true, feedback: 'correct' };
    } else if (st.activeIndex === idx && st.activeType === 'bomb') {
      // 点中炸弹：扣命
      st.lives--;
      GameManager.playEffect('bomb');
      const livesEl = document.getElementById('wm-lives');
      if (livesEl) {
        livesEl.textContent = '❤️'.repeat(Math.max(st.lives, 0));
        livesEl.classList.add('shake');
        setTimeout(() => livesEl.classList.remove('shake'), 450);
      }
      const animal = hole.querySelector('.wm-animal');
      if (animal) {
        animal.classList.add('shake');
        setTimeout(() => animal.classList.remove('shake'), 450);
      }
      if (st.lives <= 0) {
        // 关卡重置（得分不清零）
        st.lives = 3;
        this.hideActive();
      }
      return { win: false, feedback: 'bomb' };
    } else {
      // 空穴：轻微震动
      hole.classList.add('shake');
      setTimeout(() => hole.classList.remove('shake'), 400);
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {
    this.stopGame();
  }
};
