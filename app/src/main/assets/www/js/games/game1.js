/* ============================================================
 * 游戏1：颜色分类小厨师（分类思维）
 * 难度：选项 3→6；颜色高对比→相近色；15 关
 * ============================================================ */
'use strict';

GameManager.games.colorSort = {
  key: 'colorSort',
  emoji: '🎨',
  difficulty: 1,          // ⭐ 简单
  totalLevels: 15,
  color: '#FF6B6B',
  theme: 'orange',

  state: null,

  /** 颜色池：按关卡扩展 */
  colorPoolForLevel(level) {
    if (level <= 3) return ['red', 'yellow', 'blue'];
    if (level <= 6) return ['red', 'yellow', 'blue', 'green'];
    if (level <= 9) return ['red', 'yellow', 'blue', 'green', 'orange'];
    if (level <= 12) return ['red', 'yellow', 'blue', 'green', 'orange', 'purple'];
    // 13-15：相近色双色调
    return ['red', 'pink', 'blue', 'lightblue', 'green', 'purple'];
  },

  colorEmojiMap: {
    red:      ['🍎', '🍓', '🌶️', '🦀'],
    pink:     ['🍓', '🌸', '💗', '🦩'],
    yellow:   ['🍌', '🌽', '⭐', '🐥'],
    blue:     ['🫐', '💧', '🐬', '🌊'],
    lightblue:['💧', '🧊', '🫧', '🐟'],
    green:    ['🍏', '🥑', '🐸', '🌿'],
    orange:   ['🍊', '🥕', '🎃', '🦊'],
    purple:   ['🍇', '🍆', '💜', '👾']
  },

  colorName: {
    red: '#FF4D4D', pink: '#FF8FA3',
    yellow: '#FFD93D', blue: '#4A90D9',
    lightblue: '#A8D8F0', green: '#6BCB77',
    orange: '#FF9F43', purple: '#B388FF'
  },

  init(level) {
    const pool = this.colorPoolForLevel(level);
    const optionCount = Math.min(3 + Math.floor((level - 1) / 3), 6);
    const targetColor = pickRandom(pool);

    // 正确项
    const targetEmoji = pickRandom(this.colorEmojiMap[targetColor]);
    const items = [{ id: 0, color: targetColor, emoji: targetEmoji }];

    // 干扰项：优先选相近色（13关后），保证不与目标色重复
    const others = pool.filter(c => c !== targetColor);
    let distractors = shuffle(others).slice(0, optionCount - 1);
    if (distractors.length < optionCount - 1) {
      // 颜色池不够时允许同色不同 emoji（相近色干扰）
      const extra = shuffle(Object.keys(this.colorEmojiMap)).filter(c => c !== targetColor);
      while (distractors.length < optionCount - 1 && extra.length) {
        const c = extra.shift();
        if (!distractors.includes(c)) distractors.push(c);
      }
    }
    distractors.forEach((color, i) => {
      items.push({ id: i + 1, color: color, emoji: pickRandom(this.colorEmojiMap[color]) });
    });

    const shuffled = shuffle(items);
    const correctIndex = shuffled.findIndex(it => it.color === targetColor);
    return { targetColor, targetEmoji, items: shuffled, correctIndex, optionCount, level };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 目标提示光晕
    const hint = document.createElement('div');
    hint.className = 'cs-hint breathe';
    hint.style.background = 'radial-gradient(circle, ' + this.colorName[data.targetColor] + ' 0%, transparent 70%)';
    container.appendChild(hint);

    // 盘子
    const plate = document.createElement('div');
    plate.className = 'cs-plate';
    plate.innerHTML = '<span class="cs-plate-food"></span>';
    plate.id = 'cs-plate';
    container.appendChild(plate);

    // 选项卡片
    const row = document.createElement('div');
    row.className = 'cs-row';
    data.items.forEach((item, i) => {
      const card = document.createElement('div');
      card.className = 'card cs-card';
      card.dataset.id = item.id;
      card.style.borderBottom = '8px solid ' + this.colorName[item.color];
      card.style.animationDelay = (i * 0.08) + 's';
      card.classList.add('bounce-in');
      card.textContent = item.emoji;
      if (i === data.correctIndex) {
        card.classList.add('breathe');
        card.dataset.guide = 'true';
      }
      row.appendChild(card);
    });
    container.appendChild(row);

    // 引导小手 → 正确卡片
    const guide = row.querySelector('[data-guide="true"]');
    if (guide) GameManager.showGuideHand(guide, 4000);
  },

  bindEvents() {
    const cards = document.querySelectorAll('.cs-card');
    cards.forEach(card => {
      card.addEventListener('click', () => this.checkResult({ clickedId: parseInt(card.dataset.id, 10), el: card }));
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const clicked = st.items.find(it => it.id === payload.clickedId);
    if (!clicked) return { win: false, feedback: 'ignore' };

    if (clicked.color === st.targetColor) {
      st.done = true;
      const card = payload.el;
      const c = elCenter(card);
      // 食物飞入盘子
      const plateFood = document.querySelector('.cs-plate-food');
      plateFood.textContent = clicked.emoji;
      plateFood.classList.add('cs-fly');
      // 盘子弹跳
      const plate = document.getElementById('cs-plate');
      setTimeout(() => { plate.classList.add('cs-bounce'); }, 400);
      GameManager.onCorrect(c.x, c.y);
      setTimeout(() => {
        GameManager.goToNextLevel();
      }, 1500);
      return { win: true, feedback: 'correct' };
    } else {
      // 错误：仅摇晃
      const card = payload.el;
      card.classList.remove('breathe');
      card.classList.add('shake');
      setTimeout(() => card.classList.remove('shake'), 500);
      GameManager.onError();
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {}
};
