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
  var HOME_TRACK = {
    src: '/audio/give-me-a-dream.m4a',
    title: 'Give Me A Dream',
    artist: 'Strawberry Guy',
    vol: SITE_VOL,
    loop: true
  };

  /* ---------------- 0. 样式：进度线 + 线尾键 ---------------- */
  var CSS = [
    '.pt-prog{position:absolute;left:0;right:0;bottom:-1px;height:1px;pointer-events:none;z-index:2}',
    '.pt-prog .pt-fill{position:absolute;left:0;top:0;bottom:0;width:var(--p,0%);',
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
    if (cur && cur.src === HOME_TRACK.src && !audio.paused && !audio.ended) {
      sitePos = audio.currentTime;
      try { sessionStorage.setItem('pt-audio-pos', String(sitePos)); } catch (e) {}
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
      loud = true;
      try { sessionStorage.setItem('pt-audio-ok', '1'); } catch (e2) {}
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      if (!cur || !audio.src) return;
      audio.muted = false;
      var from = (cur.src === HOME_TRACK.src && sitePos > 1) ? sitePos : 0;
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
    if (cur && cur.src === HOME_TRACK.src) mem[cur.src] = audio.currentTime;

    var target = {
      src: t.src,
      title: t.title || '',
      artist: t.artist || '',
      vol: (t.vol == null ? SITE_VOL : t.vol),
      loop: !!t.loop
    };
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
        armAudible();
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
    if (cur && cur.src !== HOME_TRACK.src) {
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
    tail.addEventListener('click', function (e) { e.preventDefault(); reveal(2600); toggle(); });
    ui();
    return true;
  }

  /* 线尾方块常态不出现：点一下顶栏才浮出来，2.6s 后自己收回去 */
  var uiTimer = null, pull = null;
  function reveal(ms) {
    document.body.classList.add('pt-ui');
    clearTimeout(uiTimer);
    uiTimer = setTimeout(function () { document.body.classList.remove('pt-ui'); }, ms || 2600);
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
  audio.addEventListener('ended', function () { if (cur && cur.loop) audio.play().catch(function () {}); ui(); });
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
    Object.keys(want).forEach(function (h) {
      if (old[h]) return;
      document.head.appendChild(want[h].cloneNode(true));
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
  function go(url, push) {
    var mine = ++seq;
    var here = document.querySelector(ROOT_SEL);
    if (!here) { location.href = url; return; }
    window.__pageTrack = null; /* 旧页的专属音源声明不能跟着新页活下去 */
    document.documentElement.classList.add('pt-nav');
    /* 绕开 Cloudflare 边缘缓存：否则刚部署后换页可能拿到旧版 HTML */
    var bust = url.split('#')[0];
    bust += (bust.indexOf('?') > -1 ? '&' : '?') + '_pt=' + Date.now();
    fetch(bust, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        if (mine !== seq) return;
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
        reloadSkin();
        window.scrollTo(0, 0);
        sync();
        ui();
        setTimeout(sweepStale, 800); /* 新页脚本若又建了实例，一并清掉 */
        document.documentElement.classList.remove('pt-nav');
        document.dispatchEvent(new CustomEvent('pt:navigated', { detail: { url: url } }));
      })
      .catch(function () { location.href = url; });
  }

  document.addEventListener('click', function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || skip(a)) return;
    e.preventDefault();
    go(a.href);
  });

  window.addEventListener('popstate', function () {
    go(location.href, false);
  });

  /* ---------------- 5. 起步 ---------------- */
  function boot() {
    injectCSS();
    sweepStale(); /* 起手先掐掉同页里可能存在的旧播放器实例 */
    window.addEventListener('load', function () { setTimeout(sweepStale, 300); });
    var tries = 0;
    (function wait() {
      if (ensureBar()) { sync(); ui(); return; }
      if (++tries > 60) return;
      setTimeout(wait, 60);
    })();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PT_AUDIO = {
    el: audio,
    setTrack: setTrack,
    play: function () { audio.play().catch(function () {}); ui(); },
    pause: function () { audio.pause(); ui(); },
    toggle: toggle,
    current: function () { return cur; }
  };
})();