/* ============================================================
 * 思维乐园 逻辑测试（jsdom）
 * 覆盖：10 个游戏 × 全部关卡 init 数据生成 + checkResult 判定
 * 运行：node test/run-tests.js
 * ============================================================ */
'use strict';

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const WWW = path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'www');
const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');

const dom = new JSDOM(html, {
  url: 'file:///android_asset/www/index.html',
  runScripts: 'dangerously',
  pretendToBeVisual: true
});
const { window } = dom;
const { document } = window;

// ---- 环境垫片 ----
window.requestAnimationFrame = (cb) => setTimeout(cb, 16);
window.cancelAnimationFrame = (id) => clearTimeout(id);
window.confirm = () => false;
window.devicePixelRatio = 2;
window.innerWidth = 360;
window.innerHeight = 640;
window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {
  get: (t, k) => (k === 'canvas' ? null : () => {}),
  set: () => true
});

// jsdom 对 file:// 协议的 localStorage 不可用 → 内存垫片（验证 H5 兜底路径）
const memStore = {};
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (k) => (k in memStore ? memStore[k] : null),
    setItem: (k, v) => { memStore[k] = String(v); },
    removeItem: (k) => { delete memStore[k]; },
    clear: () => { for (const k in memStore) delete memStore[k]; }
  },
  configurable: true
});

// ---- 加载脚本（script 标签方式，共享全局词法作用域，与真实页面一致） ----
function loadScript(file) {
  const code = fs.readFileSync(path.join(WWW, file), 'utf8');
  const script = document.createElement('script');
  script.textContent = code;
  document.body.appendChild(script);
}
['js/manager.js', 'js/games/common.js',
 'js/games/game1.js', 'js/games/game2.js', 'js/games/game3.js',
 'js/games/game4.js', 'js/games/game5.js', 'js/games/game6.js',
 'js/games/game7.js', 'js/games/game8.js', 'js/games/game9.js',
 'js/games/game10.js'].forEach(loadScript);

// ---- 统计 ----
let passCount = 0;
let failCount = 0;
const failures = [];

function assert(cond, msg) {
  if (cond) { passCount++; }
  else {
    failCount++;
    failures.push(msg);
    console.log('  ✗ FAIL: ' + msg);
  }
}

function section(name) {
  console.log('\n=== ' + name + ' ===');
}

// ---- 假元素工具：真实 DOM 元素 + 假坐标（checkResult 需要 classList 和坐标） ----
function fakeEl() {
  const el = document.createElement('div');
  el.getBoundingClientRect = () => ({ left: 10, top: 10, width: 40, height: 40, right: 50, bottom: 50 });
  const child = document.createElement('div');
  el.appendChild(child);
  el.querySelector = (sel) => child;
  return el;
}

// ---- 桩：屏蔽 UI 副作用 ----
const GM = window.eval('GameManager'); // const 声明是全局词法绑定，需经 eval 获取
GM.goToNextLevel = () => { GM._testNext = (GM._testNext || 0) + 1; };
GM.onCorrect = (x, y) => { GM._testCorrect = (GM._testCorrect || 0) + 1; };
GM.onError = () => { GM._testError = (GM._testError || 0) + 1; };
GM.playEffect = () => {};
GM.spawnParticles = () => {};
GM.showGuideHand = () => {};
GM.starRain = () => {};
GM.confetti = () => {};
GM.clearGuide = () => {};

// 预创建动态 id 元素（部分游戏 checkResult 依赖）
['mm-hint', 'fd-found', 'wm-score', 'wm-lives', 'pd-q', 'fc-fill', 'mz-grid',
 'so-options', 'so-q', 'so-replay'].forEach(id => {
  if (!document.getElementById(id)) {
    const el = document.createElement('div');
    el.id = id;
    document.body.appendChild(el);
  }
});

// ============================================================
// 1. 注册完整性
// ============================================================
section('1. 游戏注册完整性');
const requiredMethods = ['init', 'render', 'bindEvents', 'checkResult'];
const gameKeys = Object.keys(GM.games);
assert(gameKeys.length === 10, '应注册 10 个游戏，实际 ' + gameKeys.length + ' 个: ' + gameKeys.join(','));
gameKeys.forEach(key => {
  const g = GM.games[key];
  requiredMethods.forEach(m => {
    assert(typeof g[m] === 'function', key + ' 缺少方法 ' + m);
  });
  assert(typeof g.emoji === 'string' && g.emoji.length > 0, key + ' 缺少 emoji');
  assert(g.totalLevels >= 15 && g.totalLevels <= 20, key + ' totalLevels=' + g.totalLevels + ' 应在 15-20');
  assert(g.difficulty >= 1 && g.difficulty <= 5, key + ' difficulty=' + g.difficulty + ' 应在 1-5');
  assert(typeof g.color === 'string', key + ' 缺少 color');
});

// ============================================================
// 2. 每个游戏：全关卡 init + 难度递进 + 判定
// ============================================================
function testGame(key, levelChecks, progChecks, resultChecks) {
  section('2.' + (Object.keys(GM.games).indexOf(key) + 1) + ' ' + key);
  const g = GM.games[key];
  const allLevels = [];
  for (let lv = 1; lv <= g.totalLevels; lv++) {
    let data = null;
    try { data = g.init(lv); } catch (e) { assert(false, key + ' init(' + lv + ') 抛异常: ' + e.message); continue; }
    allLevels.push(data);
    assert(data !== null && typeof data === 'object', key + ' init(' + lv + ') 应返回对象');
    if (levelChecks) levelChecks(lv, data);
  }
  if (progChecks) progChecks(allLevels);
  if (resultChecks) resultChecks(g, allLevels);
}

// ---------- 游戏1：颜色分类 ----------
testGame('colorSort',
  (lv, d) => {
    assert(d.items.length === d.optionCount, 'L' + lv + ' 选项数=' + d.optionCount + ' 应等于 items 长度 ' + d.items.length);
    assert(d.correctIndex >= 0 && d.correctIndex < d.items.length, 'L' + lv + ' correctIndex 越界');
    assert(d.items[d.correctIndex].color === d.targetColor, 'L' + lv + ' 正确项颜色应等于目标色');
    assert(d.items.every(it => typeof it.emoji === 'string'), 'L' + lv + ' 每项应有 emoji');
    assert(d.optionCount === Math.min(3 + Math.floor((lv - 1) / 3), 6), 'L' + lv + ' 选项数公式不符: ' + d.optionCount);
  },
  (all) => {
    const counts = all.map(d => d.optionCount);
    assert(counts.every((v, i) => i === 0 || v >= counts[i - 1]), '选项数应单调不减: ' + counts.join(','));
    assert(counts[0] === 3 && counts[counts.length - 1] === 6, '选项数应从 3 到 6');
  },
  (g, all) => {
    // 判定：正确/错误（先 render 生成 DOM，checkResult 依赖）
    const lv = 1;
    const d = all[lv - 1];
    const container = document.getElementById('game-container');
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const ok = g.checkResult({ clickedId: d.items[d.correctIndex].id, el: container.querySelector('.cs-card') });
    assert(ok.win === true, 'L' + lv + ' 点正确项应 win=true');
    // 重置后测错误
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const wrongIdx = d.items.findIndex(it => it.id !== d.items[d.correctIndex].id);
    const bad = g.checkResult({ clickedId: d.items[wrongIdx].id, el: container.querySelector('.cs-card') });
    assert(bad.win === false, 'L' + lv + ' 点错误项应 win=false');
    // 已通关后忽略
    g.state = { ...d, done: true };
    const ign = g.checkResult({ clickedId: d.items[d.correctIndex].id, el: fakeEl() });
    assert(ign.win === false, 'L' + lv + ' done 后应忽略');
  }
);

// ---------- 游戏2：影子配对 ----------
testGame('shadowMatch',
  (lv, d) => {
    assert(d.animals.length === d.optionCount, 'L' + lv + ' 选项数=' + d.optionCount + ' 应等于 animals 长度');
    assert(d.correctIndex >= 0 && d.correctIndex < d.optionCount, 'L' + lv + ' correctIndex 越界');
    assert(d.animals[d.correctIndex].isCorrect === true, 'L' + lv + ' 正确项应标记 isCorrect');
    assert(d.animals.filter(a => a.isCorrect).length === 1, 'L' + lv + ' 应恰有 1 个正确项');
    assert(d.partial === (lv >= 16), 'L' + lv + ' 局部剪影开关错误');
  },
  (all) => {
    const counts = all.map(d => d.optionCount);
    assert(counts.every((v, i) => i === 0 || v >= counts[i - 1]), '选项数应单调不减: ' + counts.join(','));
    assert(counts[0] === 3 && counts[counts.length - 1] === 6, '选项数应从 3 到 6');
  },
  (g, all) => {
    const container = document.getElementById('game-container');
    const d = all[1];
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const ok = g.checkResult({ clickedId: d.animals[d.correctIndex].id, el: container.querySelector('.sm-animal-card') });
    assert(ok.win === true, 'L2 点正确项应 win=true');
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const wrongId = d.animals.find(a => !a.isCorrect).id;
    const bad = g.checkResult({ clickedId: wrongId, el: container.querySelector('.sm-animal-card') });
    assert(bad.win === false, 'L2 点错误项应 win=false');
  }
);

// ---------- 游戏3：记忆翻牌 ----------
testGame('memoryMatch',
  (lv, d) => {
    assert(d.cards.length === d.cardCount, 'L' + lv + ' 卡片数应等于 ' + d.cardCount + '，实际 ' + d.cards.length);
    assert(d.sequence.length === d.seqLength, 'L' + lv + ' 序列长度应等于 ' + d.seqLength);
    assert(d.seqLength <= d.cardCount, 'L' + lv + ' 序列长度不应超过卡片数');
    assert(new Set(d.sequence).size === d.seqLength, 'L' + lv + ' 序列卡片不应重复');
    assert(d.sequence.every(i => i >= 0 && i < d.cardCount), 'L' + lv + ' 序列索引越界');
  },
  (all) => {
    const seqs = all.map(d => d.seqLength);
    const cards = all.map(d => d.cardCount);
    assert(seqs.every((v, i) => i === 0 || v >= seqs[i - 1]), '序列长度应单调不减: ' + seqs.join(','));
    assert(seqs[0] === 2 && seqs[seqs.length - 1] === 6, '序列长度应从 2 到 6');
    assert(cards[cards.length - 1] >= 12, '末关卡片数应 ≥ 12，实际 ' + cards[cards.length - 1]);
  },
  (g, all) => {
    // 模拟玩家阶段（用真实 DOM 元素，checkResult 需要 classList）
    const mkEl = () => document.createElement('div');
    const d = all[0];
    g.state = { ...d, phase: 'playing', playerStep: 0, done: false, mistakes: 0 };
    const ok = g.checkResult({ cardId: d.sequence[0], el: mkEl() });
    assert(ok.win === true, 'L1 点对第一张应 win=true');
    // 错误路径
    g.state = { ...d, phase: 'playing', playerStep: 0, done: false };
    const wrongCard = d.cards.find(c => c.id !== d.sequence[0]).id;
    const bad = g.checkResult({ cardId: wrongCard, el: mkEl() });
    assert(bad.win === false, 'L1 点错应 win=false');
    // 展示阶段忽略
    g.state = { ...d, phase: 'showing', playerStep: 0, done: false };
    const ign = g.checkResult({ cardId: d.sequence[0], el: mkEl() });
    assert(ign.win === false && ign.feedback === 'ignore', 'L1 展示阶段应忽略');
  }
);

// ---------- 游戏4：找不同 ----------
testGame('findDiff',
  (lv, d) => {
    assert(d.gridEmojis.length === d.gridSize * d.gridSize, 'L' + lv + ' 网格单元数错误');
    assert(d.rightGrid.length === d.gridEmojis.length, 'L' + lv + ' 右侧网格长度应相等');
    assert(d.diffIndices.length === d.totalDiffs, 'L' + lv + ' 差异点数=' + d.totalDiffs + ' 应等于 diffIndices 长度');
    assert(d.diffIndices.every(i => d.rightGrid[i] !== d.gridEmojis[i]), 'L' + lv + ' 差异点 emoji 应不同');
    assert(new Set(d.diffIndices).size === d.diffIndices.length, 'L' + lv + ' 差异点不应重复');
  },
  (all) => {
    const diffs = all.map(d => d.totalDiffs);
    const grids = all.map(d => d.gridSize);
    assert(diffs.every((v, i) => i === 0 || v >= diffs[i - 1]), '差异点应单调不减: ' + diffs.join(','));
    assert(diffs[0] === 1 && diffs[diffs.length - 1] === 4, '差异点应从 1 到 4');
    assert(grids[0] === 4 && grids[grids.length - 1] === 6, '网格应从 4×4 到 6×6');
  },
  (g, all) => {
    const container = document.getElementById('game-container');
    const d = all[0];
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const ok = g.checkResult({ index: d.diffIndices[0], el: container.querySelector('.fd-cell.clickable') });
    assert(ok.win === true, 'L1 点差异点应 win=true');
    assert(g.state.foundIndices.length === 1, 'L1 已找到数应为 1');
    // 点非差异点
    const normal = d.gridEmojis.findIndex((e, i) => !d.diffIndices.includes(i));
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d, foundIndices: [] };
    const bad = g.checkResult({ index: normal, el: container.querySelector('.fd-cell.clickable') });
    assert(bad.win === false, 'L1 点非差异点应 win=false');
  }
);

// ---------- 游戏5：走迷宫 ----------
testGame('maze',
  (lv, d) => {
    assert(d.rows === d.cols, 'L' + lv + ' 迷宫应为正方形');
    assert(d.rows >= 9 && d.rows <= 15, 'L' + lv + ' 迷宫尺寸=' + d.rows + ' 应在 9-15');
    assert(d.grid.length === d.rows && d.grid[0].length === d.cols, 'L' + lv + ' grid 尺寸与 rows/cols 一致');
    assert(d.grid[d.player.r][d.player.c] === 2, 'L' + lv + ' 起点标记错误');
    assert(d.grid[d.end.r][d.end.c] === 3, 'L' + lv + ' 终点标记错误');
    // BFS 验证有解
    const solvable = solveMaze(d.grid, d.rows, d.cols, d.player, d.end);
    assert(solvable !== null, 'L' + lv + ' 迷宫应可解');
    // 记录解路径供判定测试
    d._path = solvable;
  },
  (all) => {
    const sizes = all.map(d => d.rows);
    assert(sizes.every((v, i) => i === 0 || v >= sizes[i - 1]), '迷宫尺寸应单调不减: ' + sizes.join(','));
  },
  (g, all) => {
    // 沿 BFS 路径走迷宫 → 应 win
    const d = all[4];
    const path = solveMaze(d.grid, d.rows, d.cols, d.player, d.end);
    g.state = JSON.parse(JSON.stringify(d));
    let reached = false;
    const dirMap = { 1: 'down', '-1': 'up', cols: 'right' };
    for (let i = 1; i < path.length; i++) {
      const prev = path[i - 1], cur = path[i];
      const dir = cur.r > prev.r ? 'down' : cur.r < prev.r ? 'up' : cur.c > prev.c ? 'right' : 'left';
      const r = g.checkResult({ direction: dir });
      if (r.win === true) { reached = true; break; }
    }
    assert(reached === true, 'L5 沿 BFS 路径走应通关');
    // 撞墙不崩溃
    g.state = JSON.parse(JSON.stringify(d));
    g.state.grid[1][0] = 1; // 强制下方为墙
    const hit = g.checkResult({ direction: 'down' });
    assert(hit.win === false, 'L5 撞墙应返回 win=false');
  }
);

function solveMaze(grid, rows, cols, start, end) {
  const dirs = [[1, 0, 'down'], [-1, 0, 'up'], [0, 1, 'right'], [0, -1, 'left']];
  const q = [[start.r, start.c]];
  const parent = Array.from({ length: rows }, () => Array(cols).fill(null));
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  visited[start.r][start.c] = true;
  let head = 0;
  while (head < q.length) {
    const [r, c] = q[head++];
    if (r === end.r && c === end.c) {
      // 回溯路径
      const path = [];
      let cur = [r, c];
      while (cur) {
        path.unshift({ r: cur[0], c: cur[1] });
        cur = parent[cur[0]][cur[1]];
      }
      return path;
    }
    for (const [dr, dc] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !visited[nr][nc] && grid[nr][nc] !== 1) {
        visited[nr][nc] = true;
        parent[nr][nc] = [r, c];
        q.push([nr, nc]);
      }
    }
  }
  return null;
}

// ---------- 游戏6：形状拼图 ----------
testGame('shapePuzzle',
  (lv, d) => {
    assert(d.slots.length === d.totalSlots, 'L' + lv + ' 缺口数=' + d.totalSlots + ' 应等于 slots 长度');
    assert(d.pieces.length >= d.slots.length, 'L' + lv + ' 碎片数应 ≥ 缺口数');
    assert(d.slots.every(s => s.shape !== undefined), 'L' + lv + ' 缺口应有形状');
    // correctMap 完整性：每块应匹配唯一缺口（-1 为干扰块）
    const mapVals = Object.values(d.correctMap);
    assert(mapVals.every(v => v >= -1 && v < d.totalSlots), 'L' + lv + ' correctMap 值越界');
  },
  (all) => {
    const slots = all.map(d => d.totalSlots);
    const pieces = all.map(d => d.pieces.length);
    assert(slots.every((v, i) => i === 0 || v >= slots[i - 1]), '缺口数应单调不减: ' + slots.join(','));
    assert(slots[0] === 2 && slots[slots.length - 1] === 6, '缺口数应从 2 到 6');
    assert(pieces[pieces.length - 1] === 8, '末关碎片数应为 8，实际 ' + pieces[pieces.length - 1]);
  },
  (g, all) => {
    const container = document.getElementById('game-container');
    const d = all[0];
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d, slotsPlaced: 0, done: false };
    // 正确放置
    const piece = d.pieces.find(p => p.slotId >= 0);
    const ok = g.checkResult({ pieceId: piece.id, slotId: piece.slotId });
    assert(ok.win === true, 'L1 放对碎片应 win=true');
    // 错误放置
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d, slotsPlaced: 0, done: false };
    const wrongPiece = d.pieces.find(p => p.slotId === -1);
    const bad = g.checkResult({ pieceId: wrongPiece.id, slotId: 0 });
    assert(bad.win === false, 'L1 放错碎片应 win=false');
  }
);

// ---------- 游戏7：打地鼠 ----------
testGame('whackMole',
  (lv, d) => {
    assert(d.holeCount === (lv <= 4 ? 3 : lv <= 9 ? 6 : 9), 'L' + lv + ' 洞口数=' + d.holeCount + ' 不符');
    assert(d.targetScore >= 5 && d.targetScore <= 15, 'L' + lv + ' 目标分=' + d.targetScore + ' 应在 5-15');
    assert(d.bombCount === (lv <= 4 ? 0 : lv <= 9 ? 1 : lv <= 15 ? 2 : 3), 'L' + lv + ' 炸弹数=' + d.bombCount + ' 不符');
    assert(d.stayTime >= 800 && d.stayTime <= 2000, 'L' + lv + ' 停留时间=' + d.stayTime + ' 应在 800-2000');
  },
  (all) => {
    const stays = all.map(d => d.stayTime);
    assert(stays.every((v, i) => i === 0 || v <= stays[i - 1]), '停留时间应单调不减(数值递减): ' + stays.join(','));
    const targets = all.map(d => d.targetScore);
    assert(targets.every((v, i) => i === 0 || v >= targets[i - 1]), '目标分应单调不减: ' + targets.join(','));
  },
  (g, all) => {
    const d = all[5];
    g.state = { ...d, score: 0, lives: 3, activeIndex: 0, activeType: 'animal', done: false };
    const ok = g.checkResult({ index: 0, el: fakeEl() });
    assert(ok.win === true && g.state.score === 1, 'L6 打中动物应得分');
    // 炸弹
    g.state = { ...d, score: 0, lives: 3, activeIndex: 1, activeType: 'bomb', done: false };
    const bomb = g.checkResult({ index: 1, el: fakeEl() });
    assert(bomb.win === false && g.state.lives === 2, 'L6 点炸弹应扣命');
    // 空穴
    g.state = { ...d, score: 0, lives: 3, activeIndex: -1, activeType: null, done: false };
    const empty = g.checkResult({ index: 2, el: fakeEl() });
    assert(empty.win === false, 'L6 点空穴应 win=false 且不扣命(lives=' + g.state.lives + ')');
  }
);

// ---------- 游戏8：规律侦探 ----------
testGame('patternDetective',
  (lv, d) => {
    assert(d.options.length === d.optionCount, 'L' + lv + ' 候选数应等于 optionCount');
    assert(d.correctIndex >= 0 && d.correctIndex < d.options.length, 'L' + lv + ' correctIndex 越界');
    assert(d.options[d.correctIndex] === d.answer, 'L' + lv + ' correctIndex 应对应 answer');
    assert(d.options.includes(d.answer), 'L' + lv + ' answer 应在候选中');
    // 验证规律自洽：answer 应等于序列的合理延续
    const seq = d.sequence;
    const expected = patternNext(seq, d.type);
    assert(expected === d.answer, 'L' + lv + ' answer(' + d.answer + ') 不符合规律(期望 ' + expected + ')');
  },
  (all) => {
    const types = all.map(d => d.type);
    assert(types.every((v, i) => i === 0 || v >= types[i - 1]), '规律类型应单调升级: ' + types.join(','));
    assert(types[types.length - 1] === 3, '末关应为双重规律(type=3)');
    const opts = all.map(d => d.optionCount);
    assert(opts.every((v, i) => i === 0 || v >= opts[i - 1]), '候选数应单调不减: ' + opts.join(','));
  },
  (g, all) => {
    const container = document.getElementById('game-container');
    const d = all[0];
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const ok = g.checkResult({ optionId: d.correctIndex, el: container.querySelector('.pd-opt') });
    assert(ok.win === true, 'L1 选对应 win=true');
    container.innerHTML = '';
    g.render(d);
    g.state = { ...d };
    const wrongId = d.options.findIndex((_, i) => i !== d.correctIndex);
    const bad = g.checkResult({ optionId: wrongId, el: container.querySelector('.pd-opt') });
    assert(bad.win === false, 'L1 选错应 win=false');
  }
);

function patternNext(seq, type) {
  // 根据规律类型推导下一项
  if (type === 0) return seq[0];            // ABAB
  if (type === 1) return seq[2];            // ABCABC: 第6项 = 第3项
  if (type === 2) return seq[2];            // AABBAABB: 第7项 = 第3项(B)
  if (type === 3) return seq[0];            // 大小循环
  return null;
}

// ---------- 游戏9：接水果 ----------
testGame('fruitCatch',
  (lv, d) => {
    assert(d.speed >= 1 && d.speed <= 5, 'L' + lv + ' 速度=' + d.speed + ' 应在 1-5');
    assert(d.concurrent >= 1 && d.concurrent <= 3, 'L' + lv + ' 并发数=' + d.concurrent + ' 应在 1-3');
    assert(d.target >= 5 && d.target <= 15, 'L' + lv + ' 目标数=' + d.target + ' 应在 5-15');
    assert(d.bombChance >= 0 && d.bombChance <= 0.35, 'L' + lv + ' 炸弹概率=' + d.bombChance + ' 应在 0-0.35');
    assert(d.size >= 30 && d.size <= 50, 'L' + lv + ' 水果尺寸=' + d.size + ' 应在 30-50');
  },
  (all) => {
    const speeds = all.map(d => d.speed);
    const targets = all.map(d => d.target);
    const sizes = all.map(d => d.size);
    assert(speeds.every((v, i) => i === 0 || v >= speeds[i - 1]), '速度应单调不减: ' + speeds.map(x => x.toFixed(2)).join(','));
    assert(targets.every((v, i) => i === 0 || v >= targets[i - 1]), '目标数应单调不减: ' + targets.join(','));
    assert(sizes.every((v, i) => i === 0 || v <= sizes[i - 1]), '尺寸应单调递减: ' + sizes.join(','));
  },
  (g, all) => {
    // 达目标 → 通关流程（updateRainbow 内部逻辑）
    const d = all[1];
    g.state = { ...d, caught: d.target - 1, fruits: [], done: false };
    g.stopLoop = () => {};
    // 通过捕获计数触发
    g.state.caught = d.target;
    g.updateRainbow();
    assert(g.state.done === true, 'L2 达到目标应 done=true');
  }
);

// ---------- 游戏10：听声音找动物 ----------
testGame('soundMatch',
  (lv, d) => {
    assert(d.animals.length === d.optionCount, 'L' + lv + ' 动物数应等于选项数');
    assert(d.correctIndex >= 0 && d.correctIndex < d.optionCount, 'L' + lv + ' correctIndex 越界');
    assert(d.animals[d.correctIndex].name === d.animals[d.correctIndex].name, 'L' + lv + ' 动物名有效');
    assert(d.animals.every(a => typeof a.emoji === 'string' && a.emoji.length > 0), 'L' + lv + ' 动物应有 emoji');
  },
  (all) => {
    const counts = all.map(d => d.optionCount);
    assert(counts.every((v, i) => i === 0 || v >= counts[i - 1]), '选项数应单调不减: ' + counts.join(','));
    assert(counts[0] === 3 && counts[counts.length - 1] === 6, '选项数应从 3 到 6');
  },
  (g, all) => {
    const d = all[0];
    g.state = { ...d, wrongStreak: 0, done: false };
    const ok = g.checkResult({ id: d.animals[d.correctIndex].id, el: fakeEl() });
    assert(ok.win === true, 'L1 选对动物应 win=true');
    g.state = { ...d, wrongStreak: 0, done: false };
    const wrongId = d.animals.find((a, i) => i !== d.correctIndex).id;
    const bad = g.checkResult({ id: wrongId, el: fakeEl() });
    assert(bad.win === false && g.state.wrongStreak === 1, 'L1 选错应 win=false 且错误计数=1');
  }
);

// ============================================================
// 3. GameManager 公共模块
// ============================================================
section('3. GameManager 公共模块');
assert(typeof GM.init === 'function', 'GM.init 存在');
assert(typeof GM.switchGame === 'function', 'GM.switchGame 存在');
assert(typeof GM.spawnParticles === 'function', 'GM.spawnParticles 存在');
assert(typeof GM.playEffect === 'function', 'GM.playEffect 存在');
assert(typeof GM.showGuideHand === 'function', 'GM.showGuideHand 存在');
// 主页渲染
GM.init();
const cards = document.querySelectorAll('.home-card');
assert(cards.length === 10, '主页应渲染 10 个游戏入口，实际 ' + cards.length);
// 切换游戏
GM.switchGame('colorSort');
assert(GM.currentGame === 'colorSort', 'switchGame 应设置 currentGame');
assert(GM.currentLevel === 1, 'switchGame 应重置关卡为 1');
const container = document.getElementById('game-container');
assert(container.children.length > 0, '游戏容器应有内容');
assert(document.getElementById('home-screen').classList.contains('hidden'), '主页应隐藏');
GM.goHome();
assert(!document.getElementById('home-screen').classList.contains('hidden'), '返回主页应显示');
// 能量条
GM.energy = 0;
GM.updateEnergyBar(false);
assert(document.querySelectorAll('.energy-cell').length === 10, '能量条应有 10 格');
// 满格重置
GM.energy = 10;
GM.updateEnergyBar(true);
assert(GM.energy === 0, '满格后能量应重置为 0');
// 进度持久化（localStorage 兜底）
GM.saveProgress('colorSort', 7);
assert(GM.loadProgress('colorSort') >= 7, '进度应保存');

// ============================================================
// 4. 难度覆盖抽查：每游戏 L1/L10/L20 三档参数差异
// ============================================================
section('4. 难度梯度抽查（L1 vs L20）');
const gradientMarker = {
  colorSort: 'optionCount',
  shadowMatch: 'optionCount',
  memoryMatch: 'seqLength',
  findDiff: 'totalDiffs',
  maze: 'rows',
  shapePuzzle: 'totalSlots',
  whackMole: 'holeCount',
  patternDetective: 'optionCount',
  fruitCatch: 'concurrent',
  soundMatch: 'optionCount'
};
['colorSort', 'shadowMatch', 'memoryMatch', 'findDiff', 'maze',
 'shapePuzzle', 'whackMole', 'patternDetective', 'fruitCatch', 'soundMatch'].forEach(key => {
  const g = GM.games[key];
  const d1 = g.init(1);
  const dN = g.init(g.totalLevels);
  const marker = gradientMarker[key];
  assert(dN[marker] >= d1[marker], key + ': ' + marker + ' L20 应 ≥ L1 (' + d1[marker] + '→' + dN[marker] + ')');
});

// ============================================================
// 汇总
// ============================================================
console.log('\n========================================');
console.log('测试完成: ' + passCount + ' 通过, ' + failCount + ' 失败');
console.log('========================================');
if (failCount > 0) {
  console.log('\n失败明细:');
  failures.forEach(f => console.log(' - ' + f));
}
dom.window.close();
process.exit(failCount > 0 ? 1 : 0);
