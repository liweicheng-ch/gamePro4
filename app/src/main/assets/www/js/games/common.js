/* ============================================================
 * 游戏通用工具函数
 * ============================================================ */
'use strict';

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min, max) { // [min, max]
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** 通用：在容器中创建带引导标记的卡片 */
function makeCard(emoji, className, dataAttr, isCorrect, delay) {
  const div = document.createElement('div');
  div.className = className;
  div.dataset[dataAttr.name] = dataAttr.value;
  div.textContent = emoji;
  if (isCorrect) div.classList.add('breathe');
  if (delay !== undefined) div.style.animationDelay = delay + 's';
  return div;
}

/** 通用：获取元素中心点 */
function elCenter(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
