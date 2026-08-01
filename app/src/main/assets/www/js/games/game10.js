/* ============================================================
 * 游戏10：听声音找动物（听觉专注）
 * 播放动物叫声（WebAudio 合成），点击对应动物
 * 难度：选项 3→6；声音差异 大→小；连续错 3 次重播；20 关
 * ============================================================ */
'use strict';

GameManager.games.soundMatch = {
  key: 'soundMatch',
  emoji: '🔊',
  difficulty: 3,          // ⭐⭐⭐
  totalLevels: 20,
  color: '#6BCB77',
  theme: 'purple',

  state: null,

  /** 动物池（按声音相似度分层） */
  veryDistinct: ['cat', 'cow', 'rooster'],
  distinct:     ['cat', 'cow', 'rooster', 'dog'],
  medium:       ['dog', 'wolf', 'sheep', 'pig', 'cat'],
  close:        ['duck', 'goose', 'sheep', 'wolf', 'horse', 'pig'],

  animalEmoji: {
    cat: '🐱', dog: '🐶', cow: '🐮', sheep: '🐑',
    rooster: '🐔', duck: '🦆', goose: '🦢', wolf: '🐺',
    pig: '🐷', horse: '🐴', lion: '🦁'
  },

  poolForLevel(level) {
    if (level <= 4) return this.veryDistinct;
    if (level <= 9) return this.medium;
    if (level <= 15) return this.medium.concat(this.close);
    return this.close;
  },

  init(level) {
    const pool = this.poolForLevel(level);
    // 选项数：3 → 6
    const optionCount = Math.min(3 + Math.floor((level - 1) / 4), 6);
    const selected = shuffle(pool).slice(0, optionCount);
    const correctIndex = randInt(0, optionCount - 1);

    return {
      level,
      animals: selected.map((a, i) => ({ id: i, name: a, emoji: this.animalEmoji[a] })),
      correctIndex, optionCount,
      wrongStreak: 0,
      played: false, done: false
    };
  },

  render(data) {
    this.state = data;
    const container = document.getElementById('game-container');

    // 播放区：❓ + 声波扩散 + 重播按钮
    const player = document.createElement('div');
    player.className = 'so-player';
    player.innerHTML =
      '<div class="so-wave"></div>' +
      '<div class="so-q" id="so-q">❓</div>' +
      '<div class="so-replay" id="so-replay">🔊</div>';
    container.appendChild(player);

    // 动物选项（声音播完后出现）
    const opts = document.createElement('div');
    opts.className = 'so-options';
    opts.id = 'so-options';
    data.animals.forEach((a, i) => {
      const opt = document.createElement('div');
      opt.className = 'card so-opt';
      opt.dataset.id = a.id;
      opt.textContent = a.emoji;
      opts.appendChild(opt);
    });
    opts.classList.add('hidden');
    container.appendChild(opts);

    // 播放声音
    const play = () => {
      data.played = true;
      GameManager.clearGuide();
      const q = document.getElementById('so-q');
      q.classList.add('so-playing');
      GameManager.playAnimalSound(data.animals[data.correctIndex].name);
      setTimeout(() => {
        q.classList.remove('so-playing');
        // 选项出现
        opts.classList.remove('hidden');
        opts.querySelectorAll('.so-opt').forEach((o, i) => {
          o.classList.add('bounce-in');
          o.style.animationDelay = (i * 0.08) + 's';
        });
        const correct = opts.querySelector('[data-id="' + data.correctIndex + '"]');
        if (correct) GameManager.showGuideHand(correct, 4000);
      }, 1300);
    };
    this._play = play;
    setTimeout(play, 800);

    // 重播按钮
    const replay = document.getElementById('so-replay');
    replay.addEventListener('click', () => { GameManager.playAnimalSound(data.animals[data.correctIndex].name); });
  },

  bindEvents() {
    const opts = document.getElementById('so-options');
    const st = this.state;
    opts.querySelectorAll('.so-opt').forEach(opt => {
      opt.addEventListener('click', () => this.checkResult({ id: parseInt(opt.dataset.id, 10), el: opt }));
    });
  },

  checkResult(payload) {
    const st = this.state;
    if (st.done) return { win: false, feedback: 'ignore' };
    const animal = st.animals.find(a => a.id === payload.id);
    if (!animal) return { win: false, feedback: 'ignore' };

    // 播放点击动物的叫声（确认选择）
    GameManager.playAnimalSound(animal.name);

    if (animal.id === st.correctIndex) {
      st.done = true;
      const c = elCenter(payload.el);
      // 其他卡片淡出
      document.querySelectorAll('.so-opt').forEach(o => {
        if (parseInt(o.dataset.id, 10) !== animal.id) o.classList.add('so-dim');
      });
      payload.el.classList.add('so-correct');
      GameManager.onCorrect(c.x, c.y);
      // 星星环绕
      const stars = document.createElement('div');
      stars.className = 'so-stars';
      stars.textContent = '✨';
      payload.el.appendChild(stars);
      setTimeout(() => { GameManager.goToNextLevel(); }, 1800);
      return { win: true, feedback: 'win' };
    } else {
      // 错误：摇头
      st.wrongStreak++;
      const el = payload.el;
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 500);
      GameManager.onError();
      // 连续错 3 次：重播正确声音
      if (st.wrongStreak >= 3) {
        st.wrongStreak = 0;
        setTimeout(() => {
          GameManager.playAnimalSound(st.animals[st.correctIndex].name);
        }, 600);
      }
      return { win: false, feedback: 'error' };
    }
  },

  cleanup() {}
};
