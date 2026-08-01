/* ============================================================
 * 思维乐园 GameManager —— 全局单例
 * 负责：主页渲染、游戏切换、关卡流转、进度持久化
 * 每个游戏注册为 GameManager.games[key] = { init, render, bindEvents, checkResult }
 * ============================================================ */
'use strict';

const GameManager = {
  currentGame: null,
  currentLevel: 1,
  energy: 0,
  maxEnergy: 10,
  games: {},
  _guideTimer: null,
  _guideTarget: null,
  _processing: false,

  /* ---------------- 初始化与主页 ---------------- */
  init() {
    this.setTheme('default');
    this.renderHome();
    this.bindGlobalEvents();
  },

  renderHome() {
    const grid = document.getElementById('home-grid');
    grid.innerHTML = '';
    const keys = Object.keys(this.games);
    keys.forEach((key, i) => {
      const g = this.games[key];
      const progress = this.loadProgress(key);
      const completed = progress >= g.totalLevels;
      const card = document.createElement('div');
      card.className = 'home-card' + (completed ? ' completed' : '');
      card.style.setProperty('--card-color', g.color);
      card.style.animationDelay = (i * 0.06) + 's';
      card.innerHTML =
        '<div class="icon-circle">' + g.emoji + '</div>' +
        '<div class="stars">' + '⭐'.repeat(g.difficulty) + '</div>' +
        '<div class="progress">⭐ ' + Math.min(progress, g.totalLevels) + '/' + g.totalLevels + '</div>';
      card.addEventListener('click', () => this.switchGame(key));
      grid.appendChild(card);
    });
  },

  /* ---------------- 游戏切换 ---------------- */
  switchGame(name) {
    const g = this.games[name];
    if (!g) return;
    this.currentGame = name;
    this.currentLevel = 1;
    this.energy = 0;
    this.clearGuide();
    document.getElementById('home-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    this.setTheme(g.theme || 'default');
    this.loadLevel(1);
  },

  goHome() {
    this.clearGuide();
    this.stopAllTimers();
    this.currentGame = null;
    document.getElementById('game-screen').classList.add('hidden');
    document.getElementById('home-screen').classList.remove('hidden');
    this.setTheme('default');
    this.renderHome();
  },

  /* ---------------- 关卡加载与流转 ---------------- */
  loadLevel(level) {
    const g = this.games[this.currentGame];
    if (!g) return;
    this.currentLevel = level;
    const data = g.init(level);
    const container = document.getElementById('game-container');
    container.classList.remove('level-enter');
    void container.offsetWidth; // 重置动画
    container.classList.add('level-enter');
    container.innerHTML = '';
    document.getElementById('level-display').textContent = '⭐ ' + level;
    g.render(data);
    g.bindEvents();
    this.setupGuideForLevel(g, data);
  },

  /** 供游戏在 render 完成后调用：注册引导小手 */
  setupGuideForLevel(game, data) {
    // 子类可在 data 中提供 guideTarget 或 DOM 查询器
    const target = data && data.guideTarget;
    if (target && typeof target === 'object') {
      this.showGuideHand(target, 4000);
    }
  },

  goToNextLevel() {
    const g = this.games[this.currentGame];
    if (!g) return;
    const next = this.currentLevel + 1;
    const finishedLevel = this.currentLevel;
    // 保存进度（已解锁到当前完成关）
    this.saveProgress(this.currentGame, Math.min(finishedLevel, g.totalLevels));

    if (finishedLevel >= g.totalLevels) {
      this.showGameComplete(g);
      return;
    }
    // 每 5 关：庆祝关卡
    if (finishedLevel % 5 === 0) {
      this.showCelebration(g, next);
      return;
    }
    this.loadLevel(next);
  },

  /** 完成一关后的庆祝（每5关/全部通关） */
  showCelebration(g, nextLevel) {
    const layer = document.getElementById('celebrate-layer');
    const content = document.getElementById('celebrate-content');
    content.innerHTML =
      '<span class="big-emoji">🎉</span>' +
      '<span class="stars-line">⭐'.repeat(Math.min(g.difficulty + 1, 5)) + '</span>';
    layer.classList.remove('hidden');
    this.starRain(24);
    this.playEffect('win');
    setTimeout(() => {
      layer.classList.add('hidden');
      this.loadLevel(nextLevel);
    }, 3000);
  },

  /** 全部通关庆祝画面 */
  showGameComplete(g) {
    const layer = document.getElementById('celebrate-layer');
    const content = document.getElementById('celebrate-content');
    content.innerHTML =
      '<span class="big-emoji">' + g.emoji + '</span>' +
      '<span class="trophy">🏆</span>' +
      '<span class="stars-line">🌟🌟🌟</span>';
    layer.classList.remove('hidden');
    this.starRain(36);
    this.confetti(30);
    this.playEffect('win');
    // 3.5 秒后回到主页
    setTimeout(() => {
      layer.classList.add('hidden');
      this.goHome();
    }, 3500);
  },

  /* ---------------- 星星雨 / 撒花 ---------------- */
  starRain(count) {
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'star-rain';
      el.textContent = ['⭐', '🌟', '✨', '💫'][i % 4];
      el.style.left = (Math.random() * 96) + 'vw';
      el.style.fontSize = (3 + Math.random() * 4) + 'vmin';
      el.style.animationDuration = (2.5 + Math.random() * 2) + 's';
      el.style.animationDelay = (Math.random() * 0.8) + 's';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 5200);
    }
  },

  confetti(count) {
    const colors = ['#FF6B6B', '#FFD93D', '#6BCB77', '#4A90D9', '#B388FF', '#FF9F43'];
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'confetti';
      el.style.left = (Math.random() * 96) + 'vw';
      el.style.width = (1 + Math.random() * 1.5) + 'vmin';
      el.style.height = (1 + Math.random() * 1.5) + 'vmin';
      el.style.background = colors[i % colors.length];
      el.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      el.style.animationDuration = (2.2 + Math.random() * 2) + 's';
      el.style.animationDelay = (Math.random() * 0.6) + 's';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 5000);
    }
  },

  /* ---------------- 通用反馈：正确 / 错误 ---------------- */
  onCorrect(x, y) {
    this.energy = Math.min(this.energy + 1, this.maxEnergy);
    this.updateEnergyBar(true);
    this.playEffect('correct');
    if (x !== undefined && y !== undefined) {
      this.spawnParticles(x, y, 30);
    }
    try { if (window.AndroidBridge) window.AndroidBridge.vibrate(); } catch (e) {}
  },

  onError() {
    this.playEffect('error');
  },

  /* ---------------- 进度持久化 ---------------- */
  saveProgress(gameKey, level) {
    try {
      if (window.AndroidBridge) {
        window.AndroidBridge.saveProgress(gameKey, level);
        return;
      }
    } catch (e) {}
    try {
      const key = 'kb_' + gameKey;
      const old = parseInt(localStorage.getItem(key) || '0', 10);
      if (level > old) localStorage.setItem(key, String(level));
    } catch (e) {}
  },

  loadProgress(gameKey) {
    try {
      if (window.AndroidBridge) {
        const v = window.AndroidBridge.loadProgress(gameKey);
        if (typeof v === 'number') return v;
      }
    } catch (e) {}
    try {
      return parseInt(localStorage.getItem('kb_' + gameKey) || '0', 10);
    } catch (e) { return 0; }
  },

  resetProgress() {
    try { if (window.AndroidBridge) window.AndroidBridge.clearAllProgress(); } catch (e) {}
    try {
      Object.keys(this.games).forEach(k => localStorage.removeItem('kb_' + k));
    } catch (e) {}
    this.renderHome();
  },

  /* ---------------- 主题 ---------------- */
  setTheme(name) {
    document.body.className = '';
    if (name && name !== 'default') document.body.classList.add('theme-' + name);
  },

  stopAllTimers() {
    const g = this.games[this.currentGame];
    if (g && g.cleanup) g.cleanup();
    this.clearGuide();
  },

  clearGuide() {
    if (this._guideTimer) { clearTimeout(this._guideTimer); this._guideTimer = null; }
    this._guideTarget = null;
    const el = document.getElementById('guide-hand');
    if (el) { el.style.display = 'none'; el.classList.remove('tapping'); }
  },

  /** 任意用户交互时取消引导手 */
  bindGlobalEvents() {
    const dismiss = () => this.clearGuide();
    document.addEventListener('touchstart', dismiss, { passive: true });
    document.addEventListener('click', dismiss);
  },

  /* ============================================================
   * 粒子特效系统（Canvas 层，pointer-events:none）
   * ============================================================ */
  _particles: [],
  _paused: false,

  spawnParticles(x, y, count, colors) {
    const canvas = document.getElementById('fx-layer');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this._rafStarted) {
      this._rafStarted = true;
      const loop = () => {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        this._particles = this._particles.filter(p => p.life > 0);
        for (const p of this._particles) {
          p.vx *= 0.985;
          p.vy += 0.15; // 重力
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 1;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (this._particles.length || !this._paused) requestAnimationFrame(loop);
        else this._rafStarted = false;
      };
      requestAnimationFrame(loop);
    }
    const palette = colors || ['#FF6B6B', '#FFD93D', '#6BCB77', '#4A90D9', '#B388FF', '#FF9F43'];
    const n = Math.min(count, 50); // 性能上限
    for (let i = 0; i < n; i++) {
      this._particles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 12,
        vy: -8 - Math.random() * 6,
        size: 3 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 50 + Math.random() * 30,
        maxLife: 80
      });
    }
  },

  /* ============================================================
   * 音效系统（Web Audio API 全部合成，无外部文件）
   * ============================================================ */
  _audioCtx: null,

  _getAudio() {
    try {
      if (!this._audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this._audioCtx = new AC();
      }
      if (this._audioCtx.state === 'suspended') this._audioCtx.resume();
      return this._audioCtx;
    } catch (e) { return null; }
  },

  /** 播放单个音调 */
  _tone(freq, dur, type, vol, when, vibrato) {
    const ctx = this._getAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = ctx.currentTime + (when || 0);
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (vibrato) {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = vibrato;
        lfoGain.gain.value = freq * 0.08;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(t0);
        lfo.stop(t0 + dur + 0.1);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) {}
  },

  playEffect(type) {
    const ctx = this._getAudio();
    if (!ctx) return;
    switch (type) {
      case 'correct': // 上升五声音阶 C5 E5 G5 C6
        this._tone(523.25, 0.14, 'triangle', 0.35, 0);
        this._tone(659.25, 0.14, 'triangle', 0.35, 0.09);
        this._tone(783.99, 0.14, 'triangle', 0.35, 0.18);
        this._tone(1046.5, 0.3, 'triangle', 0.4, 0.27);
        break;
      case 'error': // 低沉短音，轻柔不刺耳
        this._tone(220, 0.16, 'sine', 0.16, 0);
        break;
      case 'win': // 胜利和弦 C4 E4 G4 C5
        this._tone(261.63, 0.5, 'sine', 0.3, 0);
        this._tone(329.63, 0.5, 'sine', 0.3, 0);
        this._tone(392.0, 0.5, 'sine', 0.3, 0);
        this._tone(523.25, 0.9, 'triangle', 0.35, 0.12);
        break;
      case 'click': // 短促滴声
        this._tone(800, 0.06, 'sine', 0.18, 0);
        break;
      case 'bomb': // 震动低音 100Hz 带颤音
        this._tone(100, 0.3, 'sawtooth', 0.22, 0, 30);
        break;
      case 'pop': // 小气泡声（碎片吸附等）
        this._tone(600, 0.1, 'sine', 0.25, 0);
        break;
      case 'fanfare': // 庆祝号角
        this._tone(523.25, 0.15, 'square', 0.15, 0);
        this._tone(659.25, 0.15, 'square', 0.15, 0.13);
        this._tone(783.99, 0.15, 'square', 0.15, 0.26);
        this._tone(1046.5, 0.5, 'square', 0.18, 0.39);
        break;
    }
  },

  /** 动物叫声（游戏10使用） */
  playAnimalSound(animal) {
    const spec = {
      cat:    { f: 800,  type: 'sawtooth', dur: 0.5, vibrato: 24, pattern: [0, 0.18, 0.36] },
      dog:    { f: 400,  type: 'square',   dur: 0.35, vibrato: 0,  pattern: [0, 0.3] },
      cow:    { f: 150,  type: 'sine',     dur: 0.6, vibrato: 0,  pattern: [0] },
      sheep:  { f: 1200, type: 'sine',     dur: 0.4, vibrato: 18, pattern: [0, 0.25] },
      rooster:{ f: 1000, type: 'square',   dur: 0.2, vibrato: 0,  pattern: [0, 0.12, 0.24, 0.36] },
      duck:   { f: 700,  type: 'sawtooth', dur: 0.28, vibrato: 10, pattern: [0, 0.22] },
      goose:  { f: 640,  type: 'triangle', dur: 0.3, vibrato: 14, pattern: [0, 0.2] },
      wolf:   { f: 480,  type: 'sawtooth', dur: 0.6, vibrato: 30, pattern: [0, 0.35] },
      pig:    { f: 320,  type: 'square',   dur: 0.3, vibrato: 0,  pattern: [0, 0.18] },
      horse:  { f: 250,  type: 'sawtooth', dur: 0.4, vibrato: 8,  pattern: [0, 0.15] },
      lion:   { f: 200,  type: 'sawtooth', dur: 0.7, vibrato: 22, pattern: [0, 0.3] }
    };
    const s = spec[animal];
    if (!s) return;
    s.pattern.forEach((t, i) => {
      this._tone(s.f, s.dur, s.type, 0.35, t, s.vibrato);
    });
  },

  /* ============================================================
   * 引导小手（4 秒静止后点击正确目标）
   * ============================================================ */
  showGuideHand(targetEl, delay) {
    this.clearGuide();
    if (!targetEl || !targetEl.getBoundingClientRect) return;
    this._guideTimer = setTimeout(() => {
      const hand = document.getElementById('guide-hand');
      if (!hand) return;
      try {
        const rect = targetEl.getBoundingClientRect();
        hand.style.left = (rect.left + rect.width / 2 - 30) + 'px';
        hand.style.top = (rect.top - 40) + 'px';
        hand.style.display = 'block';
        hand.classList.add('tapping');
        // 3 次点击动画后消失
        setTimeout(() => {
          hand.style.display = 'none';
          hand.classList.remove('tapping');
        }, 2800);
      } catch (e) {}
    }, delay || 4000);
  },

  /* ============================================================
   * 能量条
   * ============================================================ */
  updateEnergyBar(flash) {
    const bar = document.getElementById('energy-bar');
    if (!bar) return;
    bar.innerHTML = '';
    for (let i = 0; i < this.maxEnergy; i++) {
      const cell = document.createElement('div');
      cell.className = 'energy-cell';
      if (i < this.energy) {
        cell.classList.add('on');
        const ratio = i / this.maxEnergy;
        if (ratio >= 0.66) cell.classList.add('high');
        else if (ratio >= 0.33) cell.classList.add('mid');
        if (flash && i === this.energy - 1) cell.classList.add('flash');
      }
      bar.appendChild(cell);
    }
    if (this.energy >= this.maxEnergy) {
      // 满格：星星雨 + 重置
      this.energy = 0;
      this.starRain(20);
      this.playEffect('fanfare');
    }
  }
};

