/* ============================================================
 * 启动引导：注册事件 + 初始化主页
 * ============================================================ */
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // 顶栏按钮
  document.getElementById('btn-home').addEventListener('click', () => GameManager.goHome());

  // 长按主页标题 3 秒：重置进度（家长隐藏功能）
  let pressTimer = null;
  const title = document.getElementById('home-title');
  title.addEventListener('touchstart', () => {
    pressTimer = setTimeout(() => {
      if (confirm('是否重置全部进度？')) {
        GameManager.resetProgress();
      }
    }, 3000);
  }, { passive: true });
  title.addEventListener('touchend', () => clearTimeout(pressTimer));
  title.addEventListener('mousedown', () => {
    pressTimer = setTimeout(() => {
      if (confirm('是否重置全部进度？')) {
        GameManager.resetProgress();
      }
    }, 3000);
  });
  title.addEventListener('mouseup', () => clearTimeout(pressTimer));

  // 首次触摸时恢复音频上下文（Android 自动播放限制）
  const resumeAudio = () => {
    GameManager._getAudio();
    document.removeEventListener('touchstart', resumeAudio);
    document.removeEventListener('click', resumeAudio);
  };
  document.addEventListener('touchstart', resumeAudio, { passive: true });
  document.addEventListener('click', resumeAudio);

  GameManager.init();
});
