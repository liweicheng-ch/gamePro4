/* ============================================================
 * 游戏3：记忆翻牌（短期记忆 · 按顺序回忆）
 * 阶段一：展示序列；阶段二：按序点击
 * 难度：卡片 4→9；序列 2→6；展示速度 慢→快；20 关
 * ============================================================ */
'use strict';

GameManager.games.memoryMatch = {
  key: 'memoryMatch',
  emoji: '🧠',
  difficulty: 3,          // ⭐⭐⭐
  totalLevels: 20,
  color: '#B388FF',
  theme: 'purple',

  state: null,
  _timers: [],

  cardEmojis: ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐮', '🐷', '🐵', '🐨', '🦁', '🐸'],

  init(level) {
    // 卡片总数：4,6,8,10,12（level 分段）—— 详细设计：2/4/6/8/9
    let cardCount;
    if (level <= 3) cardCount = 4;       // 2x2
    else if (level <= 7) cardCount = 6;  // 3x2
    else if (level <= 12) cardCount = 8; // 4x2
    else if (level <= 17) cardCount = 10;
    else cardCount = 12;

    // 序列长度（需记忆个数）：2 → 6
    const seqLength = Math.min(2 + Math.floor((level - 1) / 3), 6);

    // 每张卡片对应一个唯一 emoji（序列中的位置唯一）
    const pool = shuffle(this.cardEmojis);
    const usedEmojis = pool.slice(0, Math.min(seqLength, cardCount));
    // 若序列长度超过卡片数，则复用（保持每卡唯一，序列用卡片索引表示）
    const cards = [];
    for (let i = 0; i < cardCount; i++) {
      cards.push({ id: i, emoji: usedEmojis[i % usedEmojis.length], pair: i % seqLength });
    }

    // 展示序列：从卡片中按序选 seqLength 个不同卡片
    const indices = shuffle(cards.map(c => c.id));
    const sequence = indices.slice(0, seqLength);

    return {
      level,
      cards,
      sequence,
      seqLength,
      cardCount,
      cols: Math.ceil(cardCount / 2),
      displaySpeed: Math.max(450, 1000 - level * 25), // 展示速度（每张）
      showDuration: Math.max(300, 800 - level * 20)
    };
  },

  render(data) {
    this.state = data;
    this._timers = [];
    const container = document.getElementById('game-container');

    // 提示区
    const hint = document.createElement('div');
    hint.className = 'mm-hint';
    hint.id = 'mm-hint';
    hint.textContent = '👀';
    container.appendChild(hint);

    // 卡片网格
    const grid = document.createElement('div');
    grid.className = 'mm-grid';
    grid.style.gridTemplateColumns = 'repeat(' + data.cols + ', 1fr)';
    data.cards.forEach((card, i) => {
      const div = document.createElement('div');
      div.className = 'mm-card';
      div.dataset.id = card.id;
      div.innerHTML = '<span class="mm-front">' + card.emoji + '</span><span class="mm-back">❓</span>';
      div.style.animationDelay = (i * 0.05) + 's';
      div.classList.add('bounce-in');
      grid.appendChild(div);
    });
    container.appendChild(grid);

    // 开始展示序列
    this.startShow();
  },

  startShow() {
    const st = this.state;
    const cards = document.querySelectorAll('.mm-card');
    st.phase = 'showing';
    st.playerStep = 0;
    st.mistakes = 0;
    const hint = document.getElementById('mm-hint');
    hint.textContent = '👀';

    const seq = st.sequence;
    let idx = 0;
    const showStep = () => {
      if (idx >= seq.length) {
        // 展示完毕 → 玩家阶段
        st.phase = 'playing';
        hint.textContent = '👉';
        this._timers.push(setTimeout(() => {
          GameManager.showGuideHand(cards[seq[0]], 3000);
        }, 800));
        return;
      }
      const cardEl = cards[seq[idx]];
      cardEl.classList.add('flipped');
      GameManager.playEffect('click');
      this._timers.push(setTimeout(() => {
        cardEl.classList.remove('flipped');
        idx++;
        this._timers.push(setTimeout(showStep, st.displaySpeed * 0.45));
      }, st.showDuration));
    };
    this._timers.push(setTimeout(showStep, 700));
  },

  bindEvents() {
    const cards = document.querySelectorAll('.mm-card');
    cards.forEach(card => {
      card.addEventListener('click', () => this.checkResult({ cardId: parseInt(card.dataset.id, 10), el: card }));
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.phase !== 'playing' || st.done) return { win: false, feedback: 'ignore' };

    const cardEl = payload.el;
    const expected = st.sequence[st.playerStep];

    if (payload.cardId === expected) {
      // 正确：翻开保持
      cardEl.classList.add('flipped', 'mm-ok');
      GameManager.playEffect('click');
      st.playerStep++;
      document.getElementById('mm-hint').textContent = '✅'.repeat(Math.max(st.playerStep, 1));
      if (st.playerStep >= st.sequence.length) {
        // 全部点完 → 通关
        st.done = true;
        const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        GameManager.onCorrect(center.x, center.y);
        document.querySelectorAll('.mm-card').forEach(c => c.classList.add('mm-win'));
        setTimeout(() => { GameManager.goToNextLevel(); }, 1500);
        return { win: true, feedback: 'win' };
      }
      return { win: true, feedback: 'correct' };
    } else {
      // 错误：该卡闪红，全部重置
      st.mistakes++;
      cardEl.classList.add('flipped', 'mm-wrong');
      GameManager.onError();
      st.phase = 'reset';
      document.getElementById('mm-hint').textContent = '🙈';
      setTimeout(() => {
        document.querySelectorAll('.mm-card').forEach(c => {
          c.classList.remove('flipped', 'mm-ok', 'mm-wrong');
        });
        st.playerStep = 0;
        st.phase = 'playing';
        document.getElementById('mm-hint').textContent = '👉';
      }, 800);
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {
    this._timers.forEach(t => clearTimeout(t));
    this._timers = [];
  }
};
