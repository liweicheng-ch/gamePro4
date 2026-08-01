/* ============================================================
 * 游戏8：规律小侦探（逻辑推理）
 * 图案序列末位为 ❓，从候选中选下一个
 * 难度：ABAB → ABCABC → AABBAABB → 双重属性；候选 3→6；20 关
 * ============================================================ */
'use strict';

GameManager.games.patternDetective = {
  key: 'patternDetective',
  emoji: '🕵️',
  difficulty: 4,          // ⭐⭐⭐⭐
  totalLevels: 20,
  color: '#FFD93D',
  theme: 'blue',

  state: null,

  /** 图案池：小图案（高区分度） */
  poolSmall: ['🔴', '🔵', '🟡', '🟢', '🟣', '🟠'],
  /** 大图案（双重规律用，与小的区分） */
  poolBig: ['⭕', '🔷', '⭐', '💜', '🍀', '🍊'],

  init(level) {
    // 规律类型（每 5 关升一档）
    const type = Math.min(Math.floor((level - 1) / 5), 3);
    let sequence = [];      // 完整序列（含正确答案）
    let patternInfo = '';

    if (type === 0) {
      // ABAB
      const a = pickRandom(this.poolSmall);
      let b = pickRandom(this.poolSmall);
      while (b === a) b = pickRandom(this.poolSmall);
      sequence = [a, b, a, b, a];
      patternInfo = 'ABAB';
    } else if (type === 1) {
      // ABCABC
      const trio = shuffle(this.poolSmall).slice(0, 3);
      sequence = [trio[0], trio[1], trio[2], trio[0], trio[1], trio[2]];
      patternInfo = 'ABCABC';
    } else if (type === 2) {
      // AABBAABB
      const a = pickRandom(this.poolSmall);
      let b = pickRandom(this.poolSmall);
      while (b === a) b = pickRandom(this.poolSmall);
      sequence = [a, a, b, b, a, a, b];
      patternInfo = 'AABBAABB';
    } else {
      // 双重属性：颜色 + 大小同时循环（大A 小a 大A 小a）
      const big = pickRandom(this.poolBig);
      let small = pickRandom(this.poolSmall);
      while (small === big) small = pickRandom(this.poolSmall);
      sequence = [big, small, big, small, big];
      patternInfo = 'DOUBLE';
    }

    const answer = sequence[sequence.length - 1];
    const shown = sequence.slice(0, sequence.length - 1);

    // 候选数：3→4→5→6
    const optionCount = Math.min(3 + Math.floor((level - 1) / 5), 6);
    // 干扰项：从池中找与答案不同的
    const allPool = this.poolSmall.concat(this.poolBig);
    const options = [answer];
    let guard = 0;
    while (options.length < optionCount && guard < 100) {
      guard++;
      const cand = pickRandom(allPool);
      if (!options.includes(cand)) options.push(cand);
    }
    const shuffled = shuffle(options);
    const correctIndex = shuffled.indexOf(answer);

    return {
      level, type, sequence: shown, answer, options: shuffled, correctIndex,
      optionCount, patternInfo, totalSlots: shown.length
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 序列条
    const strip = document.createElement('div');
    strip.className = 'pd-strip';
    data.sequence.forEach((e, i) => {
      const cell = document.createElement('div');
      cell.className = 'pd-cell bounce-in';
      cell.style.animationDelay = (i * 0.07) + 's';
      cell.textContent = e;
      cell.dataset.seqIndex = i;
      strip.appendChild(cell);
    });
    // 问号格
    const q = document.createElement('div');
    q.className = 'pd-cell pd-q';
    q.id = 'pd-q';
    q.textContent = '❓';
    strip.appendChild(q);
    container.appendChild(strip);

    // 候选区
    const opts = document.createElement('div');
    opts.className = 'pd-options';
    data.options.forEach((e, i) => {
      const opt = document.createElement('div');
      opt.className = 'card pd-opt bounce-in';
      opt.dataset.optionId = i;
      opt.style.animationDelay = (i * 0.08) + 's';
      opt.textContent = e;
      opts.appendChild(opt);
    });
    container.appendChild(opts);

    // 引导：点击正确候选
    const correct = opts.querySelector('[data-option-id="' + data.correctIndex + '"]');
    if (correct) GameManager.showGuideHand(correct, 4000);
  },

  bindEvents() {
    const opts = document.querySelectorAll('.pd-opt');
    opts.forEach(opt => {
      opt.addEventListener('click', () => this.checkResult({ optionId: parseInt(opt.dataset.optionId, 10), el: opt }));
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const opt = st.options[payload.optionId];
    if (!opt) return { win: false, feedback: 'ignore' };

    if (opt === st.answer) {
      st.done = true;
      const c = elCenter(payload.el);
      // 候选飞入问号格
      const q = document.getElementById('pd-q');
      if (q) {
        q.textContent = st.answer;
        q.classList.add('pd-correct');
      }
      // 整个序列依次高亮验证
      const cells = document.querySelectorAll('.pd-cell[data-seq-index]');
      cells.forEach((cell, i) => {
        setTimeout(() => cell.classList.add('pd-flash'), i * 150);
      });
      GameManager.onCorrect(c.x, c.y);
      setTimeout(() => { GameManager.goToNextLevel(); }, 1800);
      return { win: true, feedback: 'win' };
    } else {
      // 错误：抖动变灰
      const el = payload.el;
      el.classList.add('pd-wrong', 'shake');
      setTimeout(() => el.classList.remove('pd-wrong', 'shake'), 500);
      GameManager.onError();
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {}
};
