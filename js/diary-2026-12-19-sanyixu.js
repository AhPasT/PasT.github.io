/* 日记《三年一序》背景音乐：无控件、无入口、不进正文，静默起播。
   先以静音状态自动播放占位（与阅读同时开始），用户第一次操作（点击/滚动/按键/触摸）
   时淡入到 42% 音量；不出现任何播放器元素。 */
(function () {
  if (window.__syBgm) return;
  window.__syBgm = true;

  var a = new Audio();
  a.src = 'audio.mp3';
  a.loop = true;
  a.preload = 'auto';
  a.volume = 0;
  a.muted = true;
  a.setAttribute('playsinline', '');
  a.setAttribute('aria-hidden', 'true');

  var MAX = 0.42;
  var loud = false;
  var timer = null;

  function ramp(to, ms) {
    if (timer) clearInterval(timer);
    var from = a.volume;
    var steps = Math.max(1, Math.round(ms / 40));
    var step = (to - from) / steps;
    var n = 0;
    timer = setInterval(function () {
      n++;
      if (n >= steps) {
        a.volume = Math.max(0, Math.min(1, to));
        clearInterval(timer);
        timer = null;
      } else {
        a.volume = Math.max(0, Math.min(1, from + step * n));
      }
    }, 40);
  }

  function audible() {
    if (loud) return;
    loud = true;
    a.volume = 0;
    a.muted = false;
    var go = function () { ramp(MAX, 1400); };
    if (a.paused) {
      var p = a.play();
      if (p && p.then) p.then(go).catch(function () { loud = false; });
      else go();
    } else {
      go();
    }
  }

  /* 静音占位：尽量让曲子和页面同时开始 */
  var first = a.play();
  if (first && first.catch) first.catch(function () {});

  var events = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'];
  var once = function () {
    if (a.paused) {
      var q = a.play();
      if (q && q.catch) q.catch(function () {});
    }
    audible();
    events.forEach(function (e) { window.removeEventListener(e, once, true); });
  };
  events.forEach(function (e) {
    window.addEventListener(e, once, { passive: true, capture: true });
  });

  /* 有些浏览器连静音自动播都拦，切回标签时再试 */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && a.paused && !loud) {
      var q = a.play();
      if (q && q.catch) q.catch(function () {});
    }
  });
})();
