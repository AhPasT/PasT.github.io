/* 首页背景音乐：Give Me A Dream — Strawberry Guy
   无控件、无入口、不进正文。先静音偷跑，用户第一次真实操作时非静音播放并淡入 26%。
   静音偷跑被拦会持续重试；浏览器硬拦到底时，8 秒后右下角浮出一个极小按钮兜底。
   地址可由 window.__homeBgmSrc 覆盖，音量由 window.__homeBgmVol 覆盖（0~1）。 */
(function () {
  if (window.__homeBgm) return;
  window.__homeBgm = true;

  var a = document.createElement('audio');
  a.src = window.__homeBgmSrc || '/audio/give-me-a-dream.m4a';
  a.loop = true;
  a.preload = 'auto';
  a.volume = 0;
  a.setAttribute('playsinline', '');
  a.setAttribute('webkit-playsinline', '');
  a.setAttribute('aria-hidden', 'true');
  a.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;top:0;';
  (document.body || document.documentElement).appendChild(a);
  window.__homeBgmEl = a; /* 便于排查 */

  var MAX = typeof window.__homeBgmVol === 'number' ? window.__homeBgmVol : 0.26;
  var loud = false;
  var lastTry = 0;

  function ramp(to, ms) {
    var from = a.volume;
    var steps = Math.max(1, Math.round(ms / 40));
    var n = 0;
    var t = setInterval(function () {
      n++;
      a.volume = Math.max(0, Math.min(1, n >= steps ? to : from + ((to - from) / steps) * n));
      if (n >= steps) clearInterval(t);
    }, 40);
  }

  /* 载入后先静音偷跑，静音自动播一般不会被拦 */
  a.muted = true;
  var warm = a.play();
  if (warm && warm.catch) warm.catch(function () { armFallback(); });

  /* 真实手势：解除静音 + 播放（同一动作里做，才拿得到播放许可） */
  function audible() {
    if (loud) return;
    var now = Date.now();
    if (now - lastTry < 400) return;
    lastTry = now;

    a.muted = false;
    a.volume = 0;
    var p = a.play();
    if (p && p.then) {
      p.then(function () {
        loud = true;
        ramp(MAX, 1600);
        detach();
        if (chip) { chip.remove(); chip = null; }
      }).catch(function () {
        a.muted = true; /* 失败退回静音继续偷跑，等下一次手势 */
        a.play().catch(function () {});
        armFallback();
      });
    } else {
      loud = true;
      ramp(MAX, 1600);
      detach();
    }
  }

  var evs = ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'wheel', 'scroll'];
  function onGesture() { audible(); }
  function attach() { evs.forEach(function (e) { window.addEventListener(e, onGesture, { passive: true, capture: true }); }); }
  function detach() { evs.forEach(function (e) { window.removeEventListener(e, onGesture, true); }); }

  /* 兜底：只有浏览器硬拦着不出声时，右下角才浮出一个极小按钮，点一下即响即消失 */
  var chip = null;
  function armFallback() {
    if (chip || loud) return;
    setTimeout(function () {
      if (loud || chip) return;
      chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = '♪ 音乐';
      chip.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:9999;padding:6px 10px;' +
        'font:11px/1 "SF Mono",Menlo,Consolas,monospace;letter-spacing:.12em;color:#a8452c;' +
        'background:rgba(255,255,255,.86);border:1px solid rgba(168,69,44,.35);border-radius:2px;' +
        'cursor:pointer;-webkit-appearance:none;appearance:none;backdrop-filter:blur(2px)';
      chip.addEventListener('click', function (ev) {
        ev.stopPropagation();
        lastTry = 0;
        audible();
      });
      document.body.appendChild(chip);
    }, 8000);
  }

  attach();
  window.addEventListener('load', function () { if (a.paused) { var q = a.play(); if (q && q.catch) q.catch(function () {}); } });

  /* 静音偷跑没跑起来的，隔 1.5s 再试，直到真的在走 */
  setInterval(function () {
    if (!a.paused) return;
    if (a.muted) { var q = a.play(); if (q && q.catch) q.catch(function () {}); }
  }, 1500);

  /* 切回标签页、或首次手势恰好没生效时补一次 */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && a.paused) { var q = a.play(); if (q && q.catch) q.catch(function () {}); }
    if (!document.hidden && !loud) attach();
  });
})();
