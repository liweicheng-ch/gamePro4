/* ============================================================
 * 游戏2：动物影子配对（观察力）
 * 难度：选项 3→6；动物差异 极大→相近；16 关后局部剪影；20 关
 * ============================================================ */
'use strict';

GameManager.games.shadowMatch = {
  key: 'shadowMatch',
  emoji: '🐘',
  difficulty: 2,          // ⭐⭐
  totalLevels: 20,
  color: '#4A90D9',
  theme: 'blue',

  state: null,

  /** 动物池（按相似度分组） */
  distinctPool: ['🐘', '🐔', '🐟', '🐵', '🐷', '🦒'],
  similarPool:  ['🐱', '🐶', '🦊', '🐺', '🐮', '🐑', '🐰', '🐻'],
  closePool:    ['🐺', '🐕', '🦊', '🐩', '🐈', '🐆'],

  poolForLevel(level) {
    if (level <= 4) return this.distinctPool;
    if (level <= 9) return this.similarPool;
    return this.closePool.concat(this.similarPool);
  },

  init(level) {
    const pool = this.poolForLevel(level);
    const optionCount = level <= 4 ? 3 : (level <= 9 ? 4 : (level <= 15 ? 5 : 6));
    const selected = shuffle(pool).slice(0, optionCount);
    const correctIndex = randInt(0, optionCount - 1);
    const partial = level >= 16; // 局部剪影
    return {
      level,
      animals: selected.map((emoji, i) => ({ id: i, emoji, isCorrect: i === correctIndex })),
      correctIndex,
      optionCount,
      partial,
      guideTarget: null // render 后填充
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');
    const layout = document.createElement('div');
    layout.className = 'sm-layout';

    // 左侧：影子区
    const shadowArea = document.createElement('div');
    shadowArea.className = 'sm-shadow-area';
    const shadowEmoji = document.createElement('div');
    shadowEmoji.className = 'sm-shadow-emoji' + (data.partial ? ' partial' : '');
    shadowEmoji.textContent = data.animals[data.correctIndex].emoji;
    shadowArea.appendChild(shadowEmoji);
    layout.appendChild(shadowArea);

    // 右侧：彩色动物选项（纵向）
    const options = document.createElement('div');
    options.className = 'sm-options';
    data.animals.forEach((animal, i) => {
      const card = document.createElement('div');
      card.className = 'card sm-animal-card bounce-in';
      card.dataset.id = animal.id;
      card.style.animationDelay = (i * 0.08) + 's';
      card.textContent = animal.emoji;
      if (animal.isCorrect) {
        card.classList.add('breathe');
        card.dataset.guide = 'true';
      }
      options.appendChild(card);
    });
    layout.appendChild(options);
    container.appendChild(layout);

    // 引导小手
    const guide = options.querySelector('[data-guide="true"]');
    if (guide) GameManager.showGuideHand(guide, 4000);
  },

  bindEvents() {
    const cards = document.querySelectorAll('.sm-animal-card');
    cards.forEach(card => {
      card.addEventListener('click', () => this.checkResult({ clickedId: parseInt(card.dataset.id, 10), el: card }));
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const animal = st.animals.find(a => a.id === payload.clickedId);
    if (!animal) return { win: false, feedback: 'ignore' };

    if (animal.isCorrect) {
      st.done = true;
      const card = payload.el;
      const c = elCenter(card);
      // 剪影变彩色 + 旋转
      const shadowEmoji = document.querySelector('.sm-shadow-emoji');
      shadowEmoji.style.filter = 'none';
      shadowEmoji.classList.remove('partial');
      shadowEmoji.classList.add('spin-win');
      // 卡片胜利动画
      card.classList.remove('breathe');
      card.classList.add('spin-win');
      GameManager.onCorrect(c.x, c.y);
      setTimeout(() => { GameManager.goToNextLevel(); }, 1500);
      return { win: true, feedback: 'correct' };
    } else {
      const card = payload.el;
      card.classList.remove('breathe');
      card.classList.add('shake');
      setTimeout(() => card.classList.remove('shake'), 500);
      // 剪影闪红一下
      const shadowArea = document.querySelector('.sm-shadow-area');
      if (shadowArea) {
        shadowArea.classList.add('sm-flash-red');
        setTimeout(() => shadowArea.classList.remove('sm-flash-red'), 400);
      }
      GameManager.onError();
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {}
};
