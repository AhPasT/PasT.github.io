/* ============================================================
   PasT. past-continuity.js —— 顶栏进度线 + 跨页连续播放
   ------------------------------------------------------------
   1) 全站只存在一个 <audio>，挂在 body 上，永不重建 → 换页不断音。
   2) 站内跳转改成无刷新替换 .background → 音频元素不参与替换。
   3) 每次视图切换后重新判定「该放哪首」：页面自带音源优先，
      没有就继续站点曲目；离开自带音源的页面，恢复原曲原进度。

   依赖：past.js（负责建顶栏与页面皮肤）。本脚本在其之后执行，
        换页后会重新执行一次 past.js 来给新页做皮肤。
   ============================================================ */
(function () {
  'use strict';
  if (window.__ptCont) return;
  window.__ptCont = true;

  var SITE_VOL = 0.26;
  var ROOT_SEL = '.background';

  /* 站点歌单：按顺序循环播放，第一首是第一首听到的 */
  var SITE_TRACKS = [
    {
      src: '/audio/gotta-have-you.mp3',
      title: 'Gotta Have You',
      artist: 'The Weepies',
      vol: SITE_VOL,
      loop: false
    },
    {
      src: '/audio/give-me-a-dream.m4a',
      title: 'Give Me A Dream',
      artist: 'Strawberry Guy',
      vol: SITE_VOL,
      loop: false
    }
  ];

  function siteIndex(src) {
    for (var i = 0; i < SITE_TRACKS.length; i++) if (SITE_TRACKS[i].src === src) return i;
    return -1;
  }
  function isSiteSrc(src) { return siteIndex(src) > -1; }

  /* 音量：用户调过就记住，刷新也不跳回去 */
  var curVol = SITE_VOL;
  try {
    var savedVol = parseFloat(localStorage.getItem('pt-vol'));
    if (savedVol >= 0 && savedVol <= 1) curVol = savedVol;
  } catch (e0) {}

  var siteIdx = 0;
  try {
    var savedIdx = parseInt(sessionStorage.getItem('pt-audio-idx'), 10);
    if (savedIdx >= 0 && savedIdx < SITE_TRACKS.length) siteIdx = savedIdx;
  } catch (e1) {}
  var HOME_TRACK = SITE_TRACKS[siteIdx];

  /* ---------------- 0. 样式：进度线 + 线尾键 + 提示字 ---------------- */
  var CSS = [
    '.pt-prog{position:absolute;left:0;right:0;bottom:-1px;height:1px;pointer-events:none;z-index:2}',    '.pt-prog .pt-fill{position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);',
    '  background:linear-gradient(90deg,color-mix(in srgb,var(--pt-accent) 30%,transparent) 0%,var(--pt-accent) 88%);',
    '  transition:width .28s linear,opacity .32s ease}',
    '.pt-prog .pt-head{position:absolute;left:var(--p,0%);top:-2px;width:5px;height:5px;margin-left:-2.5px;',
    '  background:var(--pt-accent);opacity:0;transition:left .28s linear,opacity .32s ease}',
    'body.pt-ui .pt-prog .pt-head{opacity:1}',
    'body.is-paused .pt-prog .pt-fill{opacity:.42}',
    '.pt-hot{position:absolute;left:0;right:0;bottom:-10px;height:20px;cursor:pointer;z-index:3}',
    '.pt-tail{position:absolute;left:var(--p,0%);bottom:-9px;width:18px;height:18px;margin-left:-9px;',
    '  display:grid;place-items:center;padding:0;cursor:pointer;z-index:4;',
    '  background:var(--pt-paper);border:1px solid var(--pt-rule);border-radius:2px;color:var(--pt-ink);',
    '  opacity:0;pointer-events:none;transition:opacity .18s ease,border-color .18s ease,color .18s ease}',
    'body.pt-ui .pt-tail{opacity:1;pointer-events:auto;border-color:var(--pt-ink-3)}',
    '.pt-tail:hover{border-color:var(--pt-accent);color:var(--pt-accent)}',
    '.pt-glyph{position:relative;display:block;width:8px;height:9px}',
    '.pt-glyph i{position:absolute;top:0;width:1px;height:100%;background:currentColor}',
    '.pt-glyph i:nth-child(1){left:1px}.pt-glyph i:nth-child(2){right:1px}',
    '.pt-glyph::after{content:"";position:absolute;left:1px;top:0;width:0;height:0;opacity:0;',
    '  border-left:6px solid currentColor;border-top:4.5px solid transparent;border-bottom:4.5px solid transparent}',
    'body.is-paused .pt-glyph i{opacity:0}',
    'body.is-paused .pt-glyph::after{opacity:1}',
    /* 那行提示：不再套框，就是一小行等宽字，贴在顶栏边上 */
    '.pt-hint{position:fixed;z-index:9990;display:flex;align-items:baseline;',
    '  font-family:"JetBrains Mono","SF Mono",ui-monospace,Menlo,monospace;',
    '  font-size:12px;line-height:1.5;letter-spacing:.05em;white-space:nowrap;',
    '  color:var(--pt-ink-2);opacity:0;pointer-events:none;',
    '  transform:translateY(-5px);transition:opacity .24s ease,transform .24s ease}',
    '.pt-hint.on{opacity:1;transform:translateY(0)}',
    '.pt-hint .pt-hint-vol{color:var(--pt-accent);font-variant-numeric:tabular-nums}',
    '.pt-hint .pt-hint-vol:empty{display:none}',
    '.pt-hint .pt-hint-vol:not(:empty)::after{content:"·";margin:0 9px;color:var(--pt-ink-3)}',
    /* A 版：贴左缘，前面一颗朱色小方点 */
    '.pt-hint{padding-left:15px}',
    '.pt-hint::before{content:"";position:absolute;left:0;top:50%;width:6px;height:6px;',
    '  margin-top:-3px;background:var(--pt-accent)}',
    '@media (max-width:560px){.pt-hint{font-size:11px;letter-spacing:.03em}}',
    '@media (prefers-reduced-motion:reduce){.pt-prog .pt-fill,.pt-prog .pt-head{transition:none}}'
  ].join('\n');

  function injectCSS() {
    if (document.getElementById('pt-cont-style')) return;
    var s = document.createElement('style');
    s.id = 'pt-cont-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  /* ---------------- 1. 唯一音频实例 ---------------- */
  var audio = document.createElement('audio');
  audio.id = 'pt-audio';
  audio.preload = 'metadata';
  audio.volume = 0;
  audio.setAttribute('playsinline', '');
  audio.setAttribute('webkit-playsinline', '');
  audio.setAttribute('aria-hidden', 'true');
  audio.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;top:0;';
  (document.body || document.documentElement).appendChild(audio);
  window.__ptAudioEl = audio; /* 排查用：换页后它还是同一个节点，说明没被重建 */

  /* ---------------- 0.5 音量提示浮层 ---------------- */
  var hintEl = null, hintTimer = null;

  function ensureHint() {
    if (hintEl && hintEl.parentNode) return hintEl;
    hintEl = document.createElement('div');
    hintEl.className = 'pt-hint';
    hintEl.id = 'pt-hint';
    hintEl.setAttribute('role', 'status');
    hintEl.setAttribute('aria-live', 'polite');
    hintEl.innerHTML = '<span class="pt-hint-vol"></span>' +
      '<span class="pt-hint-tip">点击上方这条栏可以暂停 / 播放</span>';
    (document.body || document.documentElement).appendChild(hintEl);
    return hintEl;
  }

  /* 摆在顶栏左缘、与 PasT. 字标和正文左边缘对齐 */
  function placeHint(el) {
    var barEl = document.querySelector('.pt-bar');
    var mark = document.querySelector('.pt-bar .pt-mark-mini') ||
      (barEl && barEl.querySelector('.pt-bar-in a'));
    var inner = document.querySelector('.pt-bar-in') || barEl;
    if (!barEl) { el.style.left = '18px'; el.style.top = '64px'; return; }
    var br = barEl.getBoundingClientRect();
    var left = mark ? mark.getBoundingClientRect().left
      : (inner ? inner.getBoundingClientRect().left : 18);
    var vw = document.documentElement.clientWidth || window.innerWidth;
    left = Math.max(left, 18);
    /* 窄屏放不下就往里收，别贴出屏幕 */
    if (left + el.offsetWidth > vw - 18) left = Math.max(18, vw - 18 - el.offsetWidth);
    el.style.top = Math.round(br.bottom + 14) + 'px';
    el.style.left = Math.round(left) + 'px';
  }

  /* 一行字：左边报音量，右边告诉他顶栏能点 */
  function showHint(text, ms) {
    var el = ensureHint();
    var volSpan = el.querySelector('.pt-hint-vol');
    if (volSpan) volSpan.textContent = text || '';
    el.classList.remove('on');
    placeHint(el);
    /* 先排好位置再淡入，避免从屏幕角落滑过来 */
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { el.classList.remove('on'); }, ms || 3400);
  }

  /* 转屏 / 改窗口大小时跟着重排，别停在上一个宽度的位置上 */
  var reflowRaf = 0;
  function scheduleReflow() {
    if (reflowRaf) return;
    reflowRaf = requestAnimationFrame(function () {
      reflowRaf = 0;
      if (hintEl && hintEl.classList.contains('on')) placeHint(hintEl);
    });
  }
  window.addEventListener('resize', scheduleReflow);
  window.addEventListener('orientationchange', scheduleReflow);

  function setVolume(v, opts) {
    opts = opts || {};
    v = Math.max(0, Math.min(1, v));
    curVol = v;
    try { localStorage.setItem('pt-vol', String(v)); } catch (e) {}
    if (cur) cur.vol = v;
    if (active() === audio) {
      if (audio.muted && v > 0) audio.muted = false;
      fade(v, 140);
    }
    if (!opts.silent) {
      var pct = Math.round(v * 100);
      showHint(pct <= 0 ? '已静音' : '音量 ' + pct + '%', opts.ms);
    }
  }

  var cur = null;
  var foreign = null;
  var mem = {};
  var loud = false;
  var userPaused = false;
  try { mem = JSON.parse(sessionStorage.getItem('pt-audio-mem') || '{}') || {}; } catch (e) { mem = {}; }

  function saveMem() {
    try { sessionStorage.setItem('pt-audio-mem', JSON.stringify(mem)); } catch (e) {}
  }

  setInterval(function () {
    if (cur && isSiteSrc(cur.src) && !audio.paused && !audio.ended) {
      sitePos = audio.currentTime;
      siteIdx = siteIndex(cur.src);
      try {
        sessionStorage.setItem('pt-audio-pos', String(sitePos));
        sessionStorage.setItem('pt-audio-idx', String(siteIdx));
      } catch (e) {}
    }
  }, 2000);

  function fade(to, ms, done) {
    var from = audio.volume, steps = Math.max(1, Math.round(ms / 40)), n = 0;
    var t = setInterval(function () {
      n++;
      audio.volume = Math.max(0, Math.min(1, n >= steps ? to : from + (to - from) / steps * n));
      if (n >= steps) { clearInterval(t); done && done(); }
    }, 40);
  }

  /* 不偷跑：用户第一次真实交互之前，音频一个字节都不播；
     交互发生后才从 0 秒起播并淡入。此前用「静音先播」绕自动播放限制，
     结果点击时歌已经走到中段，正是要修掉的东西。 */
  var unlocked = false;
  var unlockedAt = 0;
  var sitePos = 0;
  try {
    unlocked = sessionStorage.getItem('pt-audio-ok') === '1';
    sitePos = parseFloat(sessionStorage.getItem('pt-audio-pos') || '0') || 0;
  } catch (e2) {}

  function armAudible() {
    if (unlocked) return;
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });

    function unlock() {
      if (unlocked) return;
      unlocked = true;
      unlockedAt = Date.now();
      loud = true;
      try { sessionStorage.setItem('pt-audio-ok', '1'); } catch (e2) {}
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      if (!cur || !audio.src) return;
      audio.muted = false;
      var from = (isSiteSrc(cur.src) && sitePos > 1) ? sitePos : 0;
      try { audio.currentTime = from; } catch (e) {}
      audio.volume = 0;
      var q = audio.play();
      if (q && q.then) {
        q.then(function () { fade(cur.vol, 1200); ui(); }).catch(function () {});
      }
      ui();
    }
  }

  function setTrack(t, opts) {
    opts = opts || {};
    if (!t || !t.src) return;
    if (cur && t.src === cur.src && !opts.force) return;
    if (cur && isSiteSrc(cur.src)) mem[cur.src] = audio.currentTime;

    var target = {
      src: t.src,
      title: t.title || '',
      artist: t.artist || '',
      vol: (t.vol == null ? SITE_VOL : t.vol),
      loop: !!t.loop
    };
    /* 站点歌单一律用用户当下调好的音量；页面自带音源才用它自己声明的 */
    if (isSiteSrc(t.src)) target.vol = curVol;
    cur = target;

    function swap() {
      audio.src = target.src;
      audio.loop = target.loop;
      audio.volume = 0;
      audio.muted = false;
      var at = (opts.startAt != null && opts.startAt > 1) ? opts.startAt : 0;
      try { audio.currentTime = at; } catch (e) {}
      if (unlocked) {
        var p = audio.play();
        if (p && p.catch) p.catch(function () { unlocked = false; try { audio.pause(); audio.currentTime = 0; } catch (e) {} armAudible(); });
        fade(target.vol, 900);
      } else {
        /* 还没解锁时先试一次真播：浏览器允许（常来的站、用户放开了自动播放、桌面端）就立刻出声；
           被策略拦下就退回「首次交互才起播」，进度归零，不偷跑。 */
        var ap = audio.play();
        if (ap && ap.then) {
          ap.then(function () {
            unlocked = true;
            unlockedAt = Date.now();
            loud = true;
            try { sessionStorage.setItem('pt-audio-ok', '1'); } catch (e2) {}
            fade(target.vol, 900);
            ui();
          }).catch(function () {
            try { audio.pause(); audio.currentTime = 0; } catch (e3) {}
            armAudible();
          });
        } else {
          armAudible();
        }
      }
      if ('mediaSession' in navigator && target.title) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: target.title, artist: target.artist || 'PasT.'
          });
        } catch (e) {}
      }
      ui();
      document.dispatchEvent(new CustomEvent('pt:track', { detail: target }));
    }

    if (audio.src && !audio.paused && !audio.ended) fade(0, 360, swap);
    else swap();
  }

  /* 一首放完接着放下一首，走到歌单尾巴再绕回第一首 */
  function nextSite(step) {
    step = step || 1;
    siteIdx = (siteIdx + step + SITE_TRACKS.length) % SITE_TRACKS.length;
    HOME_TRACK = SITE_TRACKS[siteIdx];
    sitePos = 0;
    try {
      sessionStorage.setItem('pt-audio-idx', String(siteIdx));
      sessionStorage.setItem('pt-audio-pos', '0');
    } catch (e) {}
    setTrack(HOME_TRACK, { force: true, startAt: 0 });
  }

  /* ---------------- 2. 该放哪首：页面自带优先 ---------------- */
  function pageTrack() {
    if (window.__pageTrack && window.__pageTrack.src) return window.__pageTrack;
    var el = document.querySelector('#post-audio[data-src], [data-pt-audio]');
    if (el) {
      var src = el.getAttribute('data-src') || el.getAttribute('data-pt-audio');
      if (src) {
        return {
          src: src,
          title: el.getAttribute('data-title') || (document.title || '').split(' | ')[0],
          artist: el.getAttribute('data-artist') || '',
          vol: parseFloat(el.getAttribute('data-vol')) || 0.5,
          loop: el.hasAttribute('data-loop')
        };
      }
    }
    return null;
  }

  function isHome() {
    return document.body.classList.contains('pt-home') ||
      location.pathname === '/' || /\/index\.html$/.test(location.pathname);
  }

  function releaseForeign(stop) {
    if (!foreign) return;
    if (stop) { try { foreign.pause(); } catch (e) {} }
    foreign = null;
  }

  function active() {
    return (foreign && foreign.src) ? foreign : audio;
  }

  /* 全站只留一个音源：任何非本站 audio 一律「暂停 → 静音 → 摘掉 src → 卸节点」。
     光删节点不够——被删掉的 <audio> 仍会继续出声，必须把 src 抽掉。 */
  function killEl(el) {
    if (!el || el === audio) return;
    try {
      el.pause();
      el.muted = true;
      el.autoplay = false;
      el.removeAttribute('src');
      el.load();
    } catch (e) {}
    if (el.parentNode) el.parentNode.removeChild(el);
  }
  function sweepStale() {
    var all = document.querySelectorAll('audio'), i;
    for (i = 0; i < all.length; i++) killEl(all[i]);
    /* 旧脚本挂在 window 上的实例，缓存页面里可能还在 */
    killEl(window.__homeBgmEl);
    killEl(window.__syBgmEl);
    window.__homeBgmEl = null;
    window.__syBgmEl = null;
  }

  function sync() {
    releaseForeign(true);
    var own = pageTrack();
    if (own) { setTrack(own); return; }
    if (cur && !isSiteSrc(cur.src)) {
      setTrack(HOME_TRACK, { force: true, startAt: sitePos });
      return;
    }
    if (!cur) { if (isHome()) setTrack(HOME_TRACK); return; }
    resumeSite();
  }

  /* 从页内播放器交还后，接着把站点曲目放回原位（用户手动暂停过则不打扰） */
  function resumeSite() {
    if (!unlocked || userPaused || foreign) return;
    if (!audio.src) return;
    if (audio.paused) {
      if (audio.muted) audio.muted = false;
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    }
    ui();
  }

  /* ---------------- 3. 顶栏进度线与线尾键 ---------------- */
  var bar, prog, fill, head, tail, hot;

  function ensureBar() {
    bar = document.querySelector('.pt-bar');
    if (!bar) return false;
    if (bar.querySelector('.pt-prog')) {
      prog = bar.querySelector('.pt-prog');
      fill = prog.querySelector('.pt-fill');
      head = prog.querySelector('.pt-head');
      hot = bar.querySelector('.pt-hot');
      tail = bar.querySelector('.pt-tail');
      return true;
    }
    prog = document.createElement('div');
    prog.className = 'pt-prog';
    fill = document.createElement('i'); fill.className = 'pt-fill';
    head = document.createElement('i'); head.className = 'pt-head';
    prog.appendChild(fill); prog.appendChild(head);
    bar.appendChild(prog);

    hot = document.createElement('div');
    hot.className = 'pt-hot';
    hot.setAttribute('role', 'slider');
    hot.setAttribute('aria-label', '播放进度');
    hot.setAttribute('aria-valuemin', '0');
    hot.setAttribute('aria-valuemax', '100');
    bar.appendChild(hot);

    tail = document.createElement('button');
    tail.className = 'pt-tail';
    tail.type = 'button';
    tail.setAttribute('aria-label', '播放或暂停');
    tail.innerHTML = '<span class="pt-glyph"><i></i><i></i></span>';
    bar.appendChild(tail);

    hot.addEventListener('pointerdown', function (e) {
      pull = { x: e.clientX, moved: false };
      try { hot.setPointerCapture(e.pointerId); } catch (err) {}
    });
    hot.addEventListener('pointermove', function (e) {
      if (!pull) return;
      if (Math.abs(e.clientX - pull.x) < 10 && !pull.moved) return;
      pull.moved = true;
      bar.style.setProperty('--p', (pAt(e) * 100).toFixed(2) + '%');
    });
    hot.addEventListener('pointerup', function (e) {
      if (!pull) return;
      var moved = pull.moved;
      pull = null;
      if (moved) {
        var a0 = active();
        if (a0.duration && isFinite(a0.duration)) a0.currentTime = pAt(e) * a0.duration;
        ui();
        return;
      }
      reveal(3600); /* 只负责让方块浮出来，播放与否交给方块本身 */
    });
    hot.addEventListener('pointercancel', function () { pull = null; });
    tail.addEventListener('click', function (e) {
      e.preventDefault();
      reveal(2600);
      if (justUnlocked()) return; /* 这一下只负责开声，不要再翻成暂停 */
      toggle();
    });

    /* 顶栏空白处点一下就是播放 / 暂停（链接、按钮、进度线除外） */
    bar.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('a,button,input,textarea,select,.pt-hot,.pt-tail,.pt-prog')) return;
      reveal(2600);
      if (justUnlocked()) return; /* 同一次点击刚把声音放出来，别再关掉 */
      toggle();
    });

    /* 鼠标停在顶栏上滚轮 = 调音量；滚一下同时把那行提示浮出来 */
    bar.addEventListener('wheel', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) return;
      e.preventDefault();
      var d = e.deltaY > 0 ? -0.04 : 0.04;
      setVolume(curVol + d);
    }, { passive: false });

    ui();
    return true;
  }

  /* 键盘上下调音量，同上浮提示 */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (t && t.isContentEditable) return;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    setVolume(curVol + (e.key === 'ArrowUp' ? 0.04 : -0.04));
  });

  /* 线尾方块常态不出现：点一下顶栏才浮出来，2.6s 后自己收回去 */
  var uiTimer = null, pull = null;
  function reveal(ms) {
    document.body.classList.add('pt-ui');
    clearTimeout(uiTimer);
    uiTimer = setTimeout(function () { document.body.classList.remove('pt-ui'); }, ms || 2600);
  }

  /* 同一次手势里 pointerdown 刚把声音解锁，紧随的 click 不要再翻成暂停 */
  function justUnlocked() {
    return unlockedAt > 0 && (Date.now() - unlockedAt) < 500;
  }

  function pAt(e) {
    var r = bar.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  }

  function toggle() {
    var a = active();
    if (a === audio && !cur) { sync(); return; }
    if (a === audio && !unlocked) {
      unlocked = true; loud = true; userPaused = false;
      audio.muted = false;
      try { audio.currentTime = 0; } catch (e) {}
      audio.volume = 0;
      var q0 = audio.play();
      if (q0 && q0.then) q0.then(function () { fade(cur ? cur.vol : SITE_VOL, 900); ui(); }).catch(function () {});
      ui();
      return;
    }
    if (a.paused) {
      if (a.muted) a.muted = false;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
      if (a === audio) userPaused = false;
    } else {
      a.pause();
      if (a === audio) userPaused = true;
    }
    ui();
  }

  function fmt(s) {
    if (!isFinite(s)) return '--:--';
    s = Math.max(0, Math.floor(s));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function ui() {
    if (!bar) return;
    var a = active();
    var d = a.duration, p = (d && isFinite(d)) ? (a.currentTime / d) * 100 : 0;
    bar.style.setProperty('--p', p.toFixed(2) + '%');
    if (hot) hot.setAttribute('aria-valuenow', Math.round(p));
    var quiet = a.paused || a.ended;
    document.body.classList.toggle('is-paused', quiet);
    if (tail) {
      var name = (a === foreign) ? '页面之声' : (cur ? cur.title : '');
      tail.title = (quiet ? '播放' : '暂停') + (name ? ' · ' + name + ' ' + fmt(a.currentTime) : '');
    }
  }

  /* 只认「页面明确声明的音源」接管进度线；其余 audio 都是旧脚本残留，直接掐死 */
  document.addEventListener('play', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'AUDIO' || el.id === 'pt-audio') return;
    var declared = el.hasAttribute('data-pt-audio') || (el.closest && el.closest('#post-audio'));
    if (!declared) { killEl(el); return; }
    if (foreign === el) { ui(); return; }
    foreign = el;
    if (!audio.paused) { try { audio.pause(); } catch (err) {} }
    ['timeupdate', 'play', 'pause', 'ended', 'durationchange'].forEach(function (ev) {
      el.addEventListener(ev, ui);
    });
    ui();
    document.dispatchEvent(new CustomEvent('pt:foreign', { detail: el }));
  }, true);

  audio.addEventListener('timeupdate', ui);
  audio.addEventListener('durationchange', ui);
  audio.addEventListener('play', ui);
  audio.addEventListener('pause', ui);
  audio.addEventListener('ended', function () {
    if (cur && cur.loop) { audio.play().catch(function () {}); ui(); return; }
    if (cur && isSiteSrc(cur.src)) { nextSite(1); return; }
    ui();
  });
  audio.addEventListener('error', function () {
    if (cur && cur.src !== HOME_TRACK.src) setTrack(HOME_TRACK, { force: true });
  });
  document.addEventListener('pt:track', ui);

  /* ---------------- 4. 无刷新导航 ---------------- */
  var loadedScripts = {};
  [].forEach.call(document.scripts, function (s) { if (s.src) loadedScripts[s.src] = 1; });

  function sameOrigin(u) {
    try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; }
  }
  function isDoc(href) {
    return !/\.(png|jpe?g|webp|gif|svg|ico|pdf|zip|rar|mp3|m4a|mp4|mov|json|xml|txt|css|js)$/i.test(href.split('?')[0]);
  }
  function skip(a) {
    if (!a || !a.href) return true;
    if (a.target && a.target !== '_self') return true;
    if (a.hasAttribute('download')) return true;
    if (!sameOrigin(a.href)) return true;
    if (!isDoc(a.href)) return true;
    var u = new URL(a.href, location.href);
    if (u.pathname === location.pathname && u.search === location.search) return true;
    if (u.pathname.indexOf('/admin') === 0) return true;
    return false;
  }

  /* 换页时新插进来的样式表：内容先不显，等它们到位再浮出来（免得裸排一屏） */
  var newSheets = [];
  function syncHead(doc) {
    document.title = doc.title;
    var want = {}, old = {};
    [].forEach.call(doc.head.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      var h = l.getAttribute('href') || '';
      if (/\/css\/(post-|diary-)/.test(h)) want[h] = l;
    });
    [].forEach.call(document.head.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      var h = l.getAttribute('href') || '';
      if (/\/css\/(post-|diary-)/.test(h)) old[h] = l;
    });
    Object.keys(old).forEach(function (h) { if (!want[h]) old[h].parentNode.removeChild(old[h]); });
    newSheets = [];
    Object.keys(want).forEach(function (h) {
      if (old[h]) return;
      var el = want[h].cloneNode(true);
      document.head.appendChild(el);
      newSheets.push(el);
    });
    var md = doc.head.querySelector('meta[name="description"]');
    if (md) {
      var mine = document.head.querySelector('meta[name="description"]');
      if (mine) mine.setAttribute('content', md.getAttribute('content') || '');
    }
  }

  function navHighlight(path) {
    var curPath = new URL(path, location.href).pathname.replace(/index\.html$/, '');
    [].forEach.call(document.querySelectorAll('.pt-nav a'), function (a) {
      var h = a.getAttribute('href') || '/';
      a.classList.toggle('on', h === '/' ? curPath === '/' : curPath.indexOf(h) === 0);
    });
  }

  function reskin(url) {
    var b = document.body, list = b.classList;
    list.remove('pt-home', 'pt-post', 'pt-post-custom', 'pt-diary-single', 'pt-diary-plain',
      'pt-on-diary', 'pt-on-archives', 'pt-404', 'pt-native-dark', 'pt-native-light', 'scrolled');
    var isList = !!document.querySelector('#writing, .diary-list, .post-list');
    var isDiarySingle = !isList && /^\/diary\/./.test(url) && !!document.querySelector('.diary-post');
    var isCustomPost = !isList && !isDiarySingle && !!document.querySelector('link[href*="/css/post-"]');
    if (isDiarySingle && !document.querySelector('link[href*="/css/diary-"]')) list.add('pt-diary-plain');
    if (!isList) list.add(isDiarySingle ? 'pt-diary-single' : (isCustomPost ? 'pt-post-custom' : 'pt-post'));
    /* 日记里带专属排版 CSS 的那几篇（如《三年一序》）也走专属阅读页那套 */
    if (isDiarySingle && document.querySelector('link[href*="/css/post-"]')) list.add('pt-post-custom');
    if (document.querySelector('#writing')) list.add('pt-home');
    if (/\/diary(\/|$)/.test(url)) list.add('pt-on-diary');
    if (/\/archives(\/|$)/.test(url)) list.add('pt-on-archives');
    navHighlight(url);
  }

  function rerun(root) {
    [].forEach.call(root.querySelectorAll('script'), function (old) {
      var s = document.createElement('script');
      if (old.src) {
        /* 旧版首页 BGM 脚本已在 layout 里移除，若 CDN 缓存吐出旧页面还会带上它：一律拦掉 */
        if (/\/js\/(home-bgm|past-continuity)\.js/.test(old.src)) { if (old.parentNode) old.parentNode.removeChild(old); return; }
        if (loadedScripts[old.src]) { if (old.parentNode) old.parentNode.removeChild(old); return; }
        loadedScripts[old.src] = 1;
        s.src = old.src;
      } else {
        s.textContent = old.textContent;
      }
      [].forEach.call(old.attributes, function (at) { if (at.name !== 'src') s.setAttribute(at.name, at.value); });
      old.parentNode.replaceChild(s, old);
    });
  }

  /* 换页后重跑皮肤：past.js 已在自身里做了幂等处理（不再建第二个顶栏） */
  var SKIN_SRC = '/js/past.js?v=3';
  function trimBars() {
    var bars = [].slice.call(document.querySelectorAll('.pt-bar'));
    if (bars.length < 2) return;
    var keep = null, i;
    for (i = 0; i < bars.length; i++) { if (bars[i].querySelector('.pt-prog')) { keep = bars[i]; break; } }
    if (!keep) keep = bars[bars.length - 1];
    for (i = 0; i < bars.length; i++) {
      if (bars[i] !== keep && bars[i].parentNode) bars[i].parentNode.removeChild(bars[i]);
    }
  }
  function reloadSkin() {
    var old = document.querySelector('script[data-pt-skin]');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var s = document.createElement('script');
    s.src = SKIN_SRC;
    s.setAttribute('data-pt-skin', '1');
    s.onload = function () { trimBars(); navHighlight(location.pathname); ensureBar(); ui(); };
    s.onerror = function () { trimBars(); ensureBar(); ui(); };
    (document.body || document.documentElement).appendChild(s);
  }

  var seq = 0;

  /* 调预取的次序用 ?dbg=1 打开，平时零开销 */
  var DBG = /[?&]dbg=1/.test(location.search);
  function dlog(s) {
    if (!DBG) return;
    (window.__ptLog = window.__ptLog || []).push(Math.round(performance.now()) + ' ' + s);
  }

  /* ---------- 4.1 预取：当前页读完之后，把相邻篇章先拉到手里 ---------- */
  var BUILD = (function () {
    var m = document.querySelector('meta[name="pt-build"]');
    return (m && m.getAttribute('content')) || 'dev';
  })();
  var PAGE_MAX = 24;         /* 手里最多压几篇（一篇 HTML ~60KB，压满也才一两兆） */
  var PAGE_TTL = 10 * 60e3;  /* 十分钟后当它旧了 */
  var pageCache = Object.create(null);   /* key -> {html, at} */
  var pageLoad = Object.create(null);    /* key -> Promise */
  var pageFetched = Object.create(null); /* key -> 上次取它时间，防反复回源 */

  function keyOf(url) {
    try {
      var u = new URL(url, location.href);
      return u.pathname + (u.search || '');
    } catch (e) { return null; }
  }
  /* 带着构建号的取页地址：同一版里 CF / 浏览器都能直接命中，换版就自然换号 */
  function docUrl(url) {
    try {
      var u = new URL(url, location.href);
      var q = u.search ? u.search + '&' : '?';
      return u.pathname + q + '_pt=' + BUILD;
    } catch (e) { return url; }
  }
  function canDoc(href) {
    if (!href) return false;
    var abs;
    try { abs = new URL(href, location.href); } catch (e) { return false; }
    if (abs.origin !== location.origin) return false;
    if (!isDoc(abs.href)) return false;
    if (abs.pathname.indexOf('/admin') === 0) return false;
    if (abs.pathname === location.pathname && abs.search === location.search) return false;
    return true;
  }
  function cachePut(k, html) {
    /* 判断拿到的是不是一页完整 HTML（拿 404 / 空响应就别进缓存） */
    if (!k || !html || html.indexOf('id="pt-splash"') < 0) return;
    pageCache[k] = { html: html, at: Date.now() };
    var keys = Object.keys(pageCache);
    if (keys.length > PAGE_MAX) {
      keys.sort(function (a, b) { return pageCache[a].at - pageCache[b].at; });
      while (keys.length > PAGE_MAX) delete pageCache[keys.shift()];
    }
  }
  function loadDoc(url, force) {
    var k = keyOf(url);
    if (!k) return Promise.reject(new Error('bad url'));
    if (pageLoad[k]) return pageLoad[k];
    /* 一分钟内取过的，就算被挤出去了也别立刻再要一遍（点进去时 force 跳过这条） */
    if (!force && pageFetched[k] && Date.now() - pageFetched[k] < 60e3) return Promise.reject(new Error('recent'));
    pageFetched[k] = Date.now();
    var p = fetch(docUrl(url), { credentials: 'same-origin', cache: 'default', priority: 'low' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) { cachePut(k, html); return html; });
    pageLoad[k] = p;
    var done = function () { if (pageLoad[k] === p) delete pageLoad[k]; };
    p.then(done, done);
    return p;
  }
  /* 换页前先把目标页的私有样式表、页面自带音源拉到手里。
     不然新内容会先裸排一屏（大字、满宽、没有行距），等 CSS 到了再跳一下，
     看起来就像页面卡住了。最多等 520ms，宁可晚半拍也不让读者看见没穿衣服的正文。 */
  function preloadStyles(html) {
    var doc;
    try { doc = new DOMParser().parseFromString(html, 'text/html'); } catch (e) { return Promise.resolve(); }
    var have = {};
    [].forEach.call(document.head.querySelectorAll('link[rel="stylesheet"]'), function (l) { have[l.href] = 1; });
    var list = [].slice.call(doc.head.querySelectorAll('link[rel="stylesheet"]')).filter(function (l) {
      return /\/css\/(post-|diary-)/.test(l.getAttribute('href') || '');
    });
    var ps = list.map(function (l) {
      var href = l.getAttribute('href');
      var abs; try { abs = new URL(href, location.href).href; } catch (e) { abs = href; }
      if (have[abs]) return null;
      return new Promise(function (res) {
        var p = document.createElement('link');
        p.rel = 'preload'; p.as = 'style'; p.href = abs;
        p.onload = res; p.onerror = res;
        setTimeout(res, 240);
        document.head.appendChild(p);
      });
    }).filter(Boolean);

    var au = doc.querySelector('[data-pt-audio]');
    var asrc = au ? (au.getAttribute('data-pt-audio') || '') : '';
    if (asrc) {
      /* 音乐只是顺手先拉一把，绝不拿它挡着页面 */
      try {
        var q = document.createElement('link');
        q.rel = 'prefetch'; q.as = 'fetch'; q.href = asrc;
        document.head.appendChild(q);
      } catch (e) {}
    }
    if (!ps.length) return Promise.resolve();
    return Promise.all(ps);
  }

  /* 顺手把目标页自己的样式表也预热，省得换页那一刻才白一下 */
  function warmAssets(html) {
    var re = /href="([^"]*\/css\/(?:post-|diary-)[^"]*\.css[^"]*)"/g, m, n = 0;
    while ((m = re.exec(html)) && n < 3) {
      n++;
      var l = document.createElement('link');
      l.rel = 'prefetch';
      l.as = 'style';
      l.href = m[1];
      document.head.appendChild(l);
    }
  }
  function prefetch(url) {
    if (!canDoc(url)) return;
    dlog('prefetch ' + url);
    var k = keyOf(url);
    if (!k || pageCache[k] || pageLoad[k]) return;
    if (Object.keys(pageCache).length >= PAGE_MAX) return;
    loadDoc(url).then(warmAssets, function () {});
  }

  /* 该预取谁：上一篇 / 下一篇、列表前几条、顶栏三个入口 */
  function prefetchNeighbors() {
    dlog('neighbors quiet=' + pageQuiet());
    var list = [], seen = Object.create(null);
    function add(href) {
      if (!href || href.charAt(0) === '#') return;
      if (!canDoc(href)) return;
      var k = keyOf(href);
      if (!k || seen[k]) return;
      seen[k] = 1;
      list.push(href);
    }
    [].forEach.call(document.querySelectorAll('#nav a[href], .pager a[href], .post-nav a[href], .pt-next a[href], .pt-prev a[href]'),
      function (a) { add(a.getAttribute('href')); });
    [].forEach.call(document.querySelectorAll('.post-list a[href], .diary-list a[href]'), function (a, i) {
      if (i < 5) add(a.getAttribute('href'));
    });
    [].forEach.call(document.querySelectorAll('.pt-nav a[href]'), function (a) { add(a.getAttribute('href')); });
    if (location.pathname !== '/diary/') add('/diary/');
    if (location.pathname !== '/archives/') add('/archives/');

    var i = 0;
    (function step() {
      if (i >= list.length || i >= 8) return;
      prefetch(list[i++]);
      setTimeout(step, 320); /* 放慢：预取是余力活，不能和当前页抢同源那几条连接 */
    })();

    /* 文章页本身没有“上一篇 / 下一篇”的链接，就从列表里认出左右两篇。
       列表页如果还没到手，这一步会顺手把它拉下来，拉到后 500ms 再认一次 */
    neighborFromList();
    setTimeout(neighborFromList, 500);
  }

  /* 用已经预取到手的列表页，找出当前这篇文章的前后邻居 */
  function neighborFromList() {
    var onDiary = /^\/diary\/./.test(location.pathname);
    var listPath = onDiary ? '/diary/' : '/archives/';
    var cached = pageCache[listPath];
    if (!cached) { prefetch(listPath); return; }
    var doc = new DOMParser().parseFromString(cached.html, 'text/html');
    var hrefs = [];
    [].forEach.call(doc.querySelectorAll('.post-list a[href], .diary-list a[href]'), function (a) {
      var h = a.getAttribute('href');
      if (!h) return;
      var abs;
      try { abs = new URL(h, location.origin); } catch (e) { return; }
      if (abs.origin !== location.origin) return;
      if (abs.pathname.indexOf('/admin') === 0) return;
      if (!isDoc(abs.href)) return;
      var rel = abs.pathname;
      if (hrefs.indexOf(rel) < 0) hrefs.push(rel);
    });
    var here = decodeURIComponent(location.pathname);
    var idx = -1;
    hrefs.forEach(function (h, n) {
      if (decodeURIComponent(h) === here) idx = n;
    });
    if (idx < 0) return;
    if (idx > 0) prefetch(hrefs[idx - 1]);
    if (idx < hrefs.length - 1) prefetch(hrefs[idx + 1]);
  }
  function whenIdle(fn, delay) {
    setTimeout(function () {
      if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 1500 });
      else fn();
    }, delay || 0);
  }

  /* 当前页安顿好了没有：自己该显示的图都到手了吗。
     预取只在“安顿好之后”才开始——打开一篇日记，先让这篇的照片下来，别的篇章排队等着。 */
  function pageQuiet() {
    if (document.readyState === 'loading') return false;
    var imgs = document.images, i, im;
    for (i = 0; i < imgs.length; i++) {
      im = imgs[i];
      if (!im.parentNode) continue;
      /* 懒加载且还没开始拉的图不算数；一旦开始拉了，就是当前页在等的东西 */
      if (im.loading === 'lazy' && !im.currentSrc) continue;
      if (!im.complete) return false;
    }
    return true;
  }
  function prefetchWhenQuiet(delay) {
    var start = Date.now();
    (function tick(wait) {
      setTimeout(function () {
        if (document.hidden) { if (Date.now() - start < 45000) tick(1200); return; }
        dlog('gate quiet=' + pageQuiet() + ' t=' + (Date.now() - start));
        if (pageQuiet() || Date.now() - start > 45000) { prefetchNeighbors(); return; }
        tick(500);   /* 当前页还有图在路上，再等一等 */
      }, wait);
    })(delay || 0);
  }

  /* 鼠标划过 / 手指刚碰到就先拉，点下去时往往已经在手里 */
  var hoverTimer = 0, hoverKey = '';
  function armIntent() {
    document.addEventListener('pointerover', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || skip(a)) return;
      var k = a.href;
      if (k === hoverKey) return;
      hoverKey = k;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () { prefetch(k); }, 40);
    }, { passive: true });
    document.addEventListener('pointerdown', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || skip(a)) return;
      prefetch(a.href);
    }, { passive: true });
    document.addEventListener('focusin', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || skip(a)) return;
      prefetch(a.href);
    });
  }

  /* 正文里带的样式表（文章私有 css）要搬到 head 才生效，搬完从正文里摘掉 */
  function adoptStyles(root) {
    if (!root) return;
    [].forEach.call(root.querySelectorAll('link[rel="stylesheet"][href], style'), function (n) {
      if (!n.parentNode) return;
      if (n.tagName === 'LINK') {
        var href = n.getAttribute('href') || '';
        if (!href) { n.parentNode.removeChild(n); return; }
        var abs = href;
        try { abs = new URL(href, location.href).href; } catch (e) {}
        var dup = [].some.call(document.querySelectorAll('head link[rel="stylesheet"]'), function (l) {
          return l.href === abs;
        });
        if (!dup) {
          var l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = abs;
          document.head.appendChild(l);
        }
        n.parentNode.removeChild(n);
        return;
      }
      var css = n.textContent || '';
      if (!css.trim()) { n.parentNode.removeChild(n); return; }
      var s = document.createElement('style');
      s.textContent = css;
      document.head.appendChild(s);
      n.parentNode.removeChild(n);
    });
  }
  function paint(html, url, push) {
    var here = document.querySelector(ROOT_SEL);
    if (!here) { location.href = url; return; }
    here.classList.remove('pt-leaving'); /* 退场结束，接下来交给“等样式”那一步 */
    here.classList.add('pt-csswait');    /* 换内容的同一拍先沉下去：中间不许露一眼没排版的字 */
    setTimeout(function () { here.classList.remove('pt-csswait'); }, 1300); /* 兜底：沉下去就得浮上来 */
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var next = doc.querySelector(ROOT_SEL);
    if (!next) { location.href = url; return; }
    if (push !== false) history.pushState({ pt: 1, url: url }, '', url);
    syncHead(doc);
    releaseForeign(true);
    sweepStale(); /* 先清掉上一页遗留的 body 层播放器，再换内容 */
    here.innerHTML = next.innerHTML;
    rerun(here);
    reskin(url);
    adoptStyles(here); /* 正文私有样式表挂到 head，否则换了内容也不生效 */
    reloadSkin();
    /* 新页的私有样式还没到手时，先让内容在底下等着：宁可晚一拍浮出来，
       也不让读者看见一屏没穿衣服的大字。最多等 800ms，等不到就照常露。 */
    var pend = [].filter.call(document.head.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      return /\/css\/(post-|diary-)/.test(l.getAttribute('href') || '') && !l.sheet;
    });
    var off = false;
    var unveilNow = function () {
      if (off) return; off = true;
      here.classList.remove('pt-csswait');
    };
    if (pend.length) {
      var tick = setInterval(function () {
        var still = [].some.call(pend, function (l) { return !l.sheet; });
        if (!still) { clearInterval(tick); unveilNow(); }
      }, 40);
      setTimeout(function () { clearInterval(tick); unveilNow(); }, 800);
    } else {
      /* 样式本来就在手里：让它沉一帧再浮，别让换页“啪”一下硬切 */
      requestAnimationFrame(function () { requestAnimationFrame(unveilNow); });
    }
    newSheets = [];
    window.scrollTo(0, 0);
    sync();
    ui();
    setTimeout(sweepStale, 800); /* 新页脚本若又建了实例，一并清掉 */
    document.documentElement.classList.remove('pt-nav');
    document.title = doc.title; /* 换页后难免有脚本把标题改回站点名，末尾再正一次 */
    document.dispatchEvent(new CustomEvent('pt:navigated', { detail: { url: url } }));
    prefetchWhenQuiet(400); /* 当前页的图先下来，安顿好了再预取；下面再补一次拿后插入的链接 */
    whenIdle(function () { if (pageQuiet()) prefetchNeighbors(); }, 2600);
  }

  var NAV_SLOW = 3000; /* 换页最长等这么久，再不走就交给浏览器整页加载 */
  function go(url, push) {
    var mine = ++seq;
    var here = document.querySelector(ROOT_SEL);
    if (!here) { location.href = url; return; }
    here.classList.add('pt-leaving'); /* 手一按就先退半格：让人知道点上了，而不是卡住 */
    setTimeout(function () { here.classList.remove('pt-leaving'); }, 1600); /* 万一后面哪步炸了，别把页面留在半透明里 */
    window.__pageTrack = null; /* 旧页的专属音源声明不能跟着新页活下去 */

    /* 已经预取过：直接换，不发请求 */
    var k = keyOf(url);
    var hit = k && pageCache[k];
    if (hit && Date.now() - hit.at < PAGE_TTL) {
      delete pageCache[k];
      preloadStyles(hit.html).then(function () {
        try { paint(hit.html, url, push); }
        catch (e) { location.href = url; }
      });
      return;
    }
    document.documentElement.classList.add('pt-nav');
    /* 看门狗：换页链路不许把页面锁住。超时或出错都直接交给浏览器，绝不留在原地 */
    var wd = setTimeout(function () {
      if (mine !== seq) return;
      document.documentElement.classList.remove('pt-nav');
      location.href = url;
    }, NAV_SLOW);
    loadDoc(url, true)
      .then(function (html) {
        clearTimeout(wd);
        if (mine !== seq) return;
        preloadStyles(html).then(function () {
          if (mine !== seq) return;
          try { paint(html, url, push); }
          catch (e) { location.href = url; }
        });
      })
      .catch(function () { clearTimeout(wd); location.href = url; });
  }

  document.addEventListener('click', function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || skip(a)) return;
    e.preventDefault();
    try { go(a.href); }
    catch (err) { location.href = a.href; } /* 脚本哪一步炸了也不能让点击白点 */
  });

  window.addEventListener('popstate', function () {
    go(location.href, false);
  });

  /* ---------------- 5. 起步 ---------------- */
  /* 系统音量键、手机侧键这些，网页监听不到，所以第一回进首页先把这句话露一次；
     之后每次真正动音量（顶栏滚轮 / 上下键）还会再浮一次。每台设备只提示这一回。 */
  function welcomeHint() {
    if (!isHome()) return;
    try {
      if (localStorage.getItem('pt-hint-home') === '1') return;
      localStorage.setItem('pt-hint-home', '1');
    } catch (e) { return; }
    setTimeout(function () { showHint('', 5600); }, 1200);
  }

  function boot() {
    injectCSS();
    sweepStale(); /* 起手先掐掉同页里可能存在的旧播放器实例 */
    window.addEventListener('load', function () { setTimeout(sweepStale, 300); });
    armIntent(); /* 划过 / 触到就先取，点击数得着时已经在手里 */
    var tries = 0;
    (function wait() {
      if (ensureBar()) {
        sync(); ui(); welcomeHint();
        /* 当前页自己的图先下来，再预取相邻篇章，不跟首屏抢带宽 */
        prefetchWhenQuiet(600);
        return;
      }
      if (++tries > 60) return;
      setTimeout(wait, 60);
    })();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PT_AUDIO = {
    el: audio,
    setTrack: setTrack,
    next: nextSite,
    volume: function (v) { setVolume(v); },
    hint: showHint,
    tracks: SITE_TRACKS,
    play: function () { audio.play().catch(function () {}); ui(); },
    pause: function () { audio.pause(); ui(); },
    toggle: toggle,
    current: function () { return cur; }
  };

  /* ---------------- 篇首播放器：一篇挂多首，点一下换下一首 ---------------- */
  (function pageBgm() {
    function box() {
      var el = document.querySelector('.gx-bgm[data-list]');
      if (!el || el.__ptList) return el;
      try { el.__ptList = JSON.parse(el.getAttribute('data-list')) || []; } catch (e) { el.__ptList = []; }
      return el;
    }
    function listOf(el) { return (el && el.__ptList) || []; }
    function idxOf(el, src) {
      var l = listOf(el), i;
      for (i = 0; i < l.length; i++) if (l[i].src === src) return i;
      return -1;
    }
    function paint(el, i) {
      var l = listOf(el), t = el.querySelector('.gx-bgm-t'), n = el.querySelector('.gx-bgm-n');
      if (t && l[i]) t.textContent = l[i].title || '';
      if (n) n.textContent = ('0' + (i + 1)).slice(-2) + ' / 0' + l.length;
    }
    document.addEventListener('pt:track', function (e) {
      var el = box();
      if (!el || !e.detail || !e.detail.src) return;
      var i = idxOf(el, e.detail.src);
      if (i >= 0) paint(el, i);
    });
    /* 一首放完自动接下一首，回到第一首继续，整组循环 */
    audio.addEventListener('ended', function () {
      var el = box();
      if (!el) return;
      var l = listOf(el);
      if (l.length < 2) return;
      var i = idxOf(el, cur && cur.src);
      if (i < 0) return;
      i = (i + 1) % l.length;
      setTrack({ src: l[i].src, title: l[i].title || '', artist: l[i].artist || '', vol: 0.26, loop: false });
      paint(el, i);
      unlocked = true;
      audio.play().catch(function () {});
      ui();
    });
    document.addEventListener('click', function (e) {
      var el = box();
      if (!el || !el.contains(e.target)) return;
      var l = listOf(el);
      if (l.length < 2) return;
      e.preventDefault();
      e.stopPropagation();
      var i = idxOf(el, cur && cur.src);
      i = (i + 1) % l.length;
      setTrack({ src: l[i].src, title: l[i].title || '', artist: l[i].artist || '', vol: 0.26, loop: false });
      paint(el, i);
      unlocked = true;
      audio.muted = false;
      audio.play().catch(function () {});
      ui();
      showHint(1200);
    });
  })();

  /* ---------------- 影像段动图：停在成品 → 放一遍 → 回到成品 → 再放 ----------------
     两处老毛病：
     1) 一次几十个 video 同时 play()，浏览器解码器有上限，超出的被静默挡掉；
     2) 脚本只在首屏跑一次，站内换页（pt:navigated）之后新页面上的 video 根本没人接，
        整片影像段全是死图 —— 这就是「动图没有播放」的主因。
     现在：小池子轮流放，每次换页重新绑定；刚滚到的那张先放一遍，不让人第一眼看到死图。 */
  var gxLive = (function () {
    var HOLD = 900;      /* 停在成品上的时间 */
    var MAX = 4;         /* 同屏最多几张同时在走 */
    var items = [], timer = 0;

    function bind() {
      if (timer) { clearTimeout(timer); timer = 0; }
      items = [];
      var arr = [].slice.call(document.querySelectorAll('.gx-th video, .content video[data-live]'));
      if (!arr.length) return;
      arr.forEach(function (v) {
        v.autoplay = false;
        v.loop = false;
        v.muted = true;
        var it = { el: v, next: 0, seen: false };
        items.push(it);
        v.__gxIt = it;
        if (v.__gxLive) return;                 /* 事件只挂一次，重绑只换状态 */
        v.__gxLive = 1;
        v.addEventListener('ended', function () {
          try { v.currentTime = 0; } catch (e) {}
          if (v.__gxIt) v.__gxIt.next = Date.now() + HOLD;
        });
        v.addEventListener('pointerdown', function () { if (v.__gxIt) play(v.__gxIt); });
      });
      tick();
    }

    function play(it) {
      var v = it.el, p, wrap = v.closest ? v.closest('.gx-live') : null;
      it.seen = true;
      it.next = Date.now() + HOLD;
      if (!v.muted) v.muted = true;
      try { p = v.play(); } catch (e) { it.next = Date.now() + 500; return; }
      if (p && p.catch) p.catch(function () { it.next = Date.now() + 700; });
      /* 真出画了才把上面那张照片抽掉：抽早了就是黑闪，抽晚了是影子上盖了张照片 */
      if (wrap) reveal(v, wrap);
    }
    function reveal(v, wrap) {
      if (wrap.classList.contains('playing')) return;
      var done = function () { wrap.classList.add('playing'); };
      if (v.requestVideoFrameCallback) {
        try { v.requestVideoFrameCallback(function () { done(); }); return; } catch (e) {}
      }
      setTimeout(done, 130);
    }
    function park(it) {
      try { it.el.pause(); } catch (e) {}
      try { it.el.currentTime = 0; } catch (e) {}
      /* 退回静止时把照片盖回去：要不看到的是还没解出来的黑帧 */
      var wrap = it.el.closest ? it.el.closest('.gx-live') : null;
      if (wrap) wrap.classList.remove('playing');
      it.next = Date.now() + HOLD;
    }

    function tick() {
      var vh = window.innerHeight || 800, focus = vh * 0.42, now = Date.now(), seen = [], i, it, r, wrap;
      for (i = 0; i < items.length; i++) {
        it = items[i];
        if (!it.el.isConnected) continue;
        r = it.el.getBoundingClientRect();
        if (!r.height || r.bottom < 40 || r.top > vh - 40) {
          if (!it.el.paused) park(it);
          else {                                 /* 已经停了好一会儿的，照片要盖回去 */
            wrap = it.el.closest ? it.el.closest('.gx-live') : null;
            if (wrap && wrap.classList.contains('playing')) wrap.classList.remove('playing');
          }
          continue;
        }
        it.d = Math.abs((r.top + r.bottom) / 2 - focus);
        seen.push(it);
      }
      seen.sort(function (a, b) { return a.d - b.d; });
      for (i = 0; i < seen.length; i++) {
        it = seen[i];
        if (i >= MAX) {
          if (!it.el.paused) park(it);
          else {
            wrap = it.el.closest ? it.el.closest('.gx-live') : null;
            if (wrap && wrap.classList.contains('playing')) wrap.classList.remove('playing');
          }
          continue;
        }
        if (it.el.ended) {
          try { it.el.currentTime = 0; } catch (e) {}
          it.next = now + HOLD;
          wrap = it.el.closest ? it.el.closest('.gx-live') : null;
          if (wrap) wrap.classList.remove('playing');
        } else if (it.el.paused) {
          if (now >= it.next || !it.seen) {
            play(it);                          /* 刚滚到的先放一遍；放完停够了再放 */
          } else {                             /* 停着的时候让人看见那张照片，不是一帧模糊 */
            wrap = it.el.closest ? it.el.closest('.gx-live') : null;
            if (wrap && wrap.classList.contains('playing')) wrap.classList.remove('playing');
          }
        }
      }
      timer = setTimeout(tick, 380);           /* 轮询兜底：事件漏了也能接上 */
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) items.forEach(function (it) { park(it); });
    });
    /* 站内换页：脚本只加载一次，必须自己重新接上 */
    document.addEventListener('pt:navigated', function () { setTimeout(bind, 140); });
    return { bind: bind };
  })();
  gxLive.bind();
})();
