/* ============================================================
   PasT. past.js —— 皮肤层（无依赖，约 4 KB）
   做什么：把 solar 的旧外壳换成新设计，不改 EJS、不动文章页。
   只在“列表类页面”（首页 / 归档 / 日记索引）运行；文章页原样保留。
   ============================================================ */
(function () {
  var root = document.documentElement, doc = document;
  var KEY = 'past-theme';

  /* ---- 1. 明暗：本地记忆优先，其次跟随系统 ---- */
  var saved = null, forced = (location.search.match(/[?&]theme=(dark|light|ink)/) || [])[1];
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  if (forced) saved = (forced === 'ink' ? 'dark' : forced);
  if (saved !== 'dark' && saved !== 'light') {
    saved = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', saved);
  if ((window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      /[?&]still=1/.test(location.search)) root.setAttribute('data-still', '');

  function onTheme(e) {
    var t = e.target.closest ? e.target.closest('.pt-theme') : null;
    if (!t) return;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (err) {}
    doc.dispatchEvent(new Event('pt:theme'));
  }

  /* 换页会重跑本文件，事件只绑一次 */
  if (!doc.__ptThemeBound) { doc.__ptThemeBound = 1; doc.addEventListener('click', onTheme); }

  /* ---- 版本哨兵：站点一更新，仍开着旧版的页面自己刷一次 ----
     页面记住自己的构建号（<meta name="pt-build">），线上 /version.json 永远是最新一版；
     两者不一致就带着新构建号重载，既绕开 CDN 上也已缓存的老 HTML，也保证只刷一次不会打转。 */
  (function () {
    var meta = doc.querySelector('meta[name="pt-build"]');
    if (!meta || !window.fetch) return;
    var mine = meta.getAttribute('content');
    if (!mine) return;

    var checking = 0;

    function busy() {
      var el = doc.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true;
      if (el && el.isContentEditable) return true;
      var fields = doc.querySelectorAll('textarea, input[type="text"], input[type="search"], input:not([type])');
      for (var i = 0; i < fields.length; i++) if (fields[i].value) return true;
      return false;
    }

    function reload(id) {
      try {
        if (sessionStorage.getItem('pt-reload') === id) return; /* 这一版已经刷过了 */
        sessionStorage.setItem('pt-reload', id);
      } catch (e) {}
      var u = new URL(location.href);
      u.searchParams.set('_r', id);
      location.replace(u.toString());
    }

    /* 先探一探新版的 HTML 到底下发了没有：CDN 上老 HTML 还有残影时别白刷一遍让人干等 */
    function probeThenReload(id) {
      fetch('/?_pt=' + encodeURIComponent(id), { cache: 'no-store', credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (t) {
          var m = t.match(/name="pt-build"\s+content="([^"]+)"/);
          if (m && m[1] === id) reload(id);
          else setTimeout(check, 60000); /* 新 HTML 还没到边缘：一分钟后再看 */
        })
        .catch(function () { setTimeout(check, 60000); });
    }

    function check() {
      if (checking) return;
      checking = 1;
      fetch('/version.json?t=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          checking = 0;
          if (!j || !j.id || j.id === mine) return;
          if (busy()) return; /* 正在写评论/留言：别把字冲掉，等下次 */
          if ((window.scrollY || 0) > 60) return; /* 正在读长文：别把人从半篇里拽走，回到顶部或切回来再刷 */
          probeThenReload(j.id);
        })
        .catch(function () { checking = 0; });
    }

    /* 首屏稳定后再查，别跟首屏字体与图片抢带宽 */
    setTimeout(check, 1600);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) check(); });
    window.addEventListener('focus', check);
    doc.addEventListener('pt:theme', check);
    setInterval(check, 600000);
  })();

  /* ---- 2. 全站接管：列表页与阅读页共用顶栏 ---- */
  if (doc.querySelector('.n-wrap')) doc.body.classList.add('pt-notice');
  var isList = !!doc.querySelector('#writing, .diary-list, .post-list');
  var isDiarySingle = !isList && /^\/diary\/./.test(location.pathname) && !!doc.querySelector('.diary-post') && !doc.querySelector('.n-wrap');
  doc.body.classList.add('pt-skin');
  var isCustomPost = !isList && !isDiarySingle && !!doc.querySelector('link[href*="/css/post-"]');
  /* 没有专属 CSS 的日记：给一套中性衬线排版，别落到旧主题的绿色标题上 */
  if (isDiarySingle && !doc.querySelector('link[href*="/css/diary-"]')) doc.body.classList.add('pt-diary-plain');
  if (!isList) doc.body.classList.add(isDiarySingle ? 'pt-diary-single' : (isCustomPost ? 'pt-post-custom' : 'pt-post'));
  /* 日记里套了专属排版 CSS 的那几篇（如《三年一序》），按专属阅读页处理，别只给日记外壳 */
  if (isDiarySingle && doc.querySelector('link[href*="/css/post-"]')) doc.body.classList.add('pt-post-custom');
  var isHome = !!doc.querySelector('#writing');
  if (isHome) doc.body.classList.add('pt-home');
  if (/^\/diary(\/|$)/.test(location.pathname)) doc.body.classList.add('pt-on-diary');
  if (/^\/archives(\/|$)/.test(location.pathname)) doc.body.classList.add('pt-on-archives');
  if (/^\/404(\.html)?$/.test(location.pathname)) doc.body.classList.add('pt-404');

  /* 日记详情：判定原稿是“深底浅字”还是“浅底深字”，与当前主题相反时由 CSS 整块反相 */
  if (isDiarySingle) {
    var dc = doc.querySelector('.post.diary-post > .content');
    var ownCss = !!doc.querySelector('link[href*="/css/diary-"]');
    if (dc && ownCss) {
      /* 本篇样式表是写在正文里的 <link>，脚本跑的时候它可能还在下载：
         那一刻量到的还是主题字色，判反了就会“浅底浅字”，整页发灰看不见。
         所以判定不能只做一次——样式表 load、窗口 load、两次兜底延时都要重判。 */
      var tone = function () {
        if (!dc.isConnected) return;
        /* 取正文实际字色（有的稿子把浅色写在段落上，不在容器上） */
        var probe = dc.querySelector('p, li, .ws-line, .cmu-line, .tj-line') || dc;
        var rgb = (getComputedStyle(probe).color.match(/[\d.]+/g) || [26, 25, 22]).map(Number);
        var lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        var next = lum > 150 ? 'pt-native-dark' : 'pt-native-light';
        if (!doc.body.classList.contains(next)) {
          doc.body.classList.remove('pt-native-dark');
          doc.body.classList.remove('pt-native-light');
          doc.body.classList.add(next);
        }
      };
      tone();
      var dlink = doc.querySelector('link[href*="/css/diary-"]');
      if (dlink) dlink.addEventListener('load', tone);
      window.addEventListener('load', tone);
      doc.addEventListener('pt:theme', tone);
      setTimeout(tone, 150);
      setTimeout(tone, 700);

      /* 原稿自带同名大标题时，页面标题就是重复的一份，收掉它，只留日期 */
      var h1 = dc.querySelector(':scope > h1');
      if (h1) {
        var title = (h1.textContent || '').trim();
        var dup = null;
        Array.prototype.forEach.call(dc.querySelectorAll('*'), function (el) {
          if (dup || el === h1 || h1.contains(el)) return;
          /* 篇末那句「感谢，亦感念」是刻意重复一次的收口，不算同名标题 */
          if (el.closest && el.closest('.gx-end')) return;
          if ((el.textContent || '').trim() !== title) return;
          var fs = parseFloat(getComputedStyle(el).fontSize) || 0;
          if (fs >= 18) dup = el;
        });
        if (dup) h1.classList.add('pt-dup-title');
      }
    }
  }
  /* 列表摘要：Hexo 已经截过一次并带“…”，CSS 再裁一行会出两个省略号，先把末尾的省掉 */
  Array.prototype.forEach.call(doc.querySelectorAll('.post-summary'), function (el) {
    var t = (el.textContent || '').replace(/[\s.…]+$/, '');
    if (t) el.textContent = t;
  });
  /* ---- 3.5 首屏字标：加载页落版 ---- */
  (function splash() {
    if (!root.classList.contains('pt-loading')) return;
    var sp = doc.getElementById('pt-splash');
    if (!sp) { root.classList.remove('pt-loading'); return; }
    var mark = sp.querySelector('.sp-mark'), done = false;

    function unveil() {
      /* 纸层化开与正文浮出同时进行：视觉上是“纸被揭起来”，不是“页面闪一下” */
      sp.classList.add('sp-out');
      root.classList.add('pt-revealing');
      root.classList.remove('pt-loading');
    }

    function finish() {
      if (done) return; done = true;
      /* 飞行终点已经按落点的真实宽高对齐，这里不再做任何矫正，拆掉纸层就是同一幅画面 */
      if (sp.parentNode) sp.parentNode.removeChild(sp);
      root.classList.remove('pt-loading');
      root.classList.add('pt-landed');
      setTimeout(function () {
        root.classList.remove('pt-revealing');
        root.classList.remove('pt-landed');
        doc.dispatchEvent(new Event('pt:ready'));
      }, 460);
    }

    /* 加载页只是层纸，不是路障：动画没演完之前也不许挡住点击。
       任何一次输入都当作“我看见了，快点”，立刻揭纸收尾。 */
    var skipped = false;
    function skipNow() {
      if (skipped || done) return; skipped = true;
      try { unveil(); } catch (e) {}
      setTimeout(finish, 90);
    }
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, skipNow, { passive: true, once: true });
    });
    /* 硬兜底：字体、动画任何一环卡住，也不许把整页锁在加载态 */
    setTimeout(function () {
      root.classList.remove('pt-loading');
      root.classList.remove('pt-revealing');
      if (sp.parentNode) sp.parentNode.removeChild(sp);
      done = true;
    }, 4200);

    function morph() {
      var target = doc.querySelector('.pt-home .pt-mark') || doc.querySelector('.pt-bar .pt-mark-mini');
      if (!target || !mark) { finish(); return; }
      var a = mark.getBoundingClientRect(), b = target.getBoundingClientRect();
      if (!a.width || !b.width) { finish(); return; }
      /* 加载页与首屏同一套字标度量（as 同字号），所以等比缩放到落点宽度，落到哪就是哪，不再有 1px 误差 */
      var sc = b.width / a.width;
      var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
      var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      var tf = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
      var scEnd = 'scale(' + sc.toFixed(5) + ')';

      if (mark.animate) {
        /* 三段：加速下落 → 轻微过冲 → 回弹收住，落点比单一缓动更像“落”而不是“滑” */
        try {
          mark.animate([
            { transform: 'translate(0px,0px) scale(1)', offset: 0 },
            { transform: tf + ' scale(' + (sc * 1.055).toFixed(4) + ')', offset: 0.84, easing: 'cubic-bezier(.3,.72,.3,1)' },
            { transform: tf + ' ' + scEnd, offset: 1 }
          ], { duration: 700, easing: 'cubic-bezier(.24,.68,.28,1)', fill: 'forwards' });
        } catch (e) {
          mark.style.transition = 'transform .7s cubic-bezier(.24,.68,.28,1)';
          mark.style.transform = tf + ' ' + scEnd;
        }
      } else {
        mark.style.transition = 'transform .7s cubic-bezier(.24,.68,.28,1)';
        mark.style.transform = tf + ' ' + scEnd;
      }
      /* 落点前 60ms 就开始揭纸：字标一停，正文已经从纸下面浮出来，不留空白等待 */
      setTimeout(unveil, 640);
      /* 纸层与正文用 .40s，全部化开后再拆加载页，落点那枚同帧接管，不会闪 */
      setTimeout(finish, 1080);
    }

    /* 字宽要按真实字体量：字体没好就等一小会儿，量完才放行动画 */
    function start() {
      /* 子页落点是顶栏那枚小字标：它的行高/字距与首屏大标不同，先把加载页字标切成同一套度量 */
      if (!doc.querySelector('.pt-home .pt-mark') && mark.classList) mark.classList.add('sp-mini');
      var P = sp.querySelector('.sp-P'), T = sp.querySelector('.sp-T');
      if (P && T) {
        var a = P.getBoundingClientRect(), b = T.getBoundingClientRect();
        if (a.width && b.width) {
          var d = ((b.left + b.width / 2) - (a.left + a.width / 2)) / 2;
          P.style.setProperty('--sp-x', d.toFixed(2) + 'px');
          T.style.setProperty('--sp-x', (-d).toFixed(2) + 'px');
        }
      }
      sp.classList.add('sp-run');
      setTimeout(function () { try { morph(); } catch (e) { finish(); } }, 1740);
      setTimeout(finish, 1740 + 1700);
    }

    if (doc.fonts && doc.fonts.ready && doc.fonts.status !== 'loaded') {
      var go = false, kick = function () { if (go) return; go = true; start(); };
      try { doc.fonts.ready.then(kick); } catch (e) {}
      setTimeout(kick, 420);
    } else {
      start();
    }
  })();
  /* 从 bfcache 回来时，加载态/换页态可能还挂在 html 上：一律清掉，否则整页点不动 */
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    root.classList.remove('pt-loading');
    root.classList.remove('pt-revealing');
    root.classList.remove('pt-landed');
    root.classList.remove('pt-nav');
    var s = doc.getElementById('pt-splash');
    if (s && s.parentNode) s.parentNode.removeChild(s);
  });

  /* ---- 3. 顶栏：字标 + 导航（从旧 header 搬运）+ 明暗开关 ---- */
  (function buildBar() {
    if (doc.querySelector('.pt-bar')) return; /* 换页重跑时不再建第二个顶栏 */
    var old = doc.getElementById('header') || doc.getElementById('header-post');
    var ul = old ? old.querySelector('#nav ul') : null;
    var bar = doc.createElement('div'); bar.className = 'pt-bar';
    var inn = doc.createElement('div'); inn.className = 'pt-bar-in';

    var mk = doc.createElement('a');
    mk.className = 'pt-mark-mini'; mk.href = '/'; mk.setAttribute('aria-label', 'PasT.');
    mk.innerHTML = '<span class="P">P</span><span class="as">as</span><span class="T">T</span><span class="dot">.</span>';

    var nav = doc.createElement('nav'); nav.className = 'pt-nav';
    if (ul) {
      var items = ul.querySelectorAll('li:not(.icon) > a');
      for (var i = 0; i < items.length; i++) {
        var src = items[i], c = doc.createElement('a');
        c.href = src.getAttribute('href') || '/';
        c.textContent = src.textContent.trim();
        if (src.target) { c.target = src.target; c.rel = 'noopener'; }
        var cur = location.pathname.replace(/index\.html$/, '');
        var h = c.getAttribute('href');
        if (h !== '/' && cur.indexOf(h) === 0) c.className = 'on';
        else if (h === '/' && cur === '/') c.className = 'on';
        nav.appendChild(c);
      }
    }

    var btn = doc.createElement('button');
    btn.className = 'pt-theme'; btn.type = 'button'; btn.setAttribute('aria-label', '切换明暗');
    btn.innerHTML =
      '<span class="ics">' +
        '<span class="ic sun"><svg viewBox="0 0 16 16" aria-hidden="true">' +
          '<circle cx="8" cy="8" r="3"/>' +
          '<path d="M8 .9V2.4M8 13.6v1.5M.9 8H2.4M13.6 8h1.5M2.98 2.98l1.06 1.06M11.96 11.96l1.06 1.06M13.02 2.98l-1.06 1.06M4.04 11.96l-1.06 1.06"/>' +
        '</svg></span>' +
        '<span class="ic moon"><svg viewBox="0 0 16 16" aria-hidden="true">' +
          '<path d="M14 8.53A6 6 0 1 1 7.47 2a4.67 4.67 0 0 0 6.53 6.53z"/>' +
        '</svg></span>' +
      '</span><span class="lbl"></span>';

    inn.appendChild(mk); inn.appendChild(nav); inn.appendChild(btn);
    bar.appendChild(inn);
    var gap = doc.createElement('div');
    gap.className = 'pt-bar-gap'; gap.setAttribute('aria-hidden', 'true');
    doc.body.insertBefore(gap, doc.body.firstChild);
    doc.body.insertBefore(bar, doc.body.firstChild);
    /* 顶栏是 fixed 的（sticky 在 iOS 上滚动会整条被甩出屏幕），用一块占位撑住文档流高度 */
    var syncGap = function () { gap.style.height = bar.offsetHeight + 'px'; };
    syncGap();
    if (!root.__ptGapBound) {
      root.__ptGapBound = true;
      window.addEventListener('resize', function () {
        var g = doc.querySelector('.pt-bar-gap'), b = doc.querySelector('.pt-bar');
        if (g && b) g.style.height = b.offsetHeight + 'px';
      }, { passive: true });
      if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(syncGap).catch(function () {});
    }
  })();

  /* ---- 3.6 阅读页目录：宽屏常驻右侧；窄屏和自带设计稿的篇目收成标题下方一行 ----
     两种落位都贴着标题走。目录绝不能追加到 .content.index 末尾——那里是页面底部，
     没人会滚到底下找章节 */
  if (!isList && !isDiarySingle) (function buildToc() {
    var art = doc.querySelector('.content.index > article.post');
    var body = art && art.querySelector('.content');
    if (!body) return;
    var hs = [].slice.call(body.querySelectorAll('h2')).filter(function (h) {
      return !h.classList.contains('pt-dup-title') && h.offsetParent !== null;
    });
    /* 自带设计稿的篇目里已经有手写目录卡（.lsj-toc 那种）：不叠自动目录，
       但底栏那颗「目录」也不能是个死钮——改成从卡片里读条目，照样拉抽屉 */
    var card = body.querySelector('.lsj-toc');
    var host = doc.querySelector('.content.index');
    if (!host) return;
    /* 既没有可自动生成的章节、也没有手写目录卡：把这颗钮收起来，
       留着一个点不动的「目录」比没有更糟 */
    if (hs.length < 2 && !card) {
      var slot = doc.querySelector('#footer-post #actions-footer #toc');
      if (slot) slot.style.cssText += ';display:none!important;';
      return;
    }

    var wide = window.matchMedia('(min-width:1280px)').matches;
    var custom = doc.body.classList.contains('pt-post-custom');

    var ol = doc.createElement('ol');
    var links = [];
    if (card) {
      var cas = [].slice.call(card.querySelectorAll('a[href^="#"]'));
      for (var ci = 0; ci < cas.length; ci++) {
        var ca = cas[ci];
        var cid = (ca.getAttribute('href') || '').replace(/^#/, '');
        var ct = cid ? doc.getElementById(cid) : null;
        if (!ct) continue;
        var depth = 0, pn = ca;
        while (pn && pn !== card) { if (pn.tagName === 'LI') depth++; pn = pn.parentElement; }
        var cli = doc.createElement('li');
        cli.className = depth > 1 ? 'lv3' : 'lv2';
        var cl = doc.createElement('a');
        cl.href = '#' + cid;
        cl.textContent = (ca.textContent || '').replace(/\s+/g, ' ').trim() || ('§' + (ci + 1));
        if (depth <= 1 && /^(写在前面|写在最后|第[一二三四五六七八九十百0-9]+章)/.test(cl.textContent)) cli.className = 'lv2 grp';
        cli.appendChild(cl); ol.appendChild(cli);
        links.push({ a: cl, h: ct });
      }
      hs = links.map(function (o) { return o.h; });
    } else {
      for (var i = 0; i < hs.length; i++) {
        var h = hs[i];
        if (!h.id) h.id = 'sec-' + (i + 1);
        var li = doc.createElement('li');
        li.className = h.tagName === 'H3' ? 'lv3' : 'lv2';
        var a = doc.createElement('a');
        a.href = '#' + h.id;
        a.textContent = (h.textContent || '').replace(/^#+\s*/, '').trim() || ('§' + (i + 1));
        li.appendChild(a); ol.appendChild(li);
        links.push({ a: a, h: h });
      }
    }
    if (!links.length) {
      var slot2 = doc.querySelector('#footer-post #actions-footer #toc');
      if (slot2) slot2.style.cssText += ';display:none!important;';
      return;
    }
    if (card) hs = links.map(function (o) { return o.h; });

    var aside;
    if (wide && !custom) {
      aside = doc.createElement('aside');
      aside.className = 'pt-toc';
      var cap = doc.createElement('div'); cap.className = 't'; cap.textContent = 'Contents';
      aside.appendChild(cap);
      aside.appendChild(ol);
      host.appendChild(aside);
    } else {
      /* 窄屏：篇头那行「目录」往上拉一张底部抽屉。目录本体固定在抽屉里，
         不参与正文排版，也就不存在跟着页面滚走、点一下跳位的问题 */
      ptSheet(ol, links.length, '节');
    }

    /* 用视口上沿当读数线：滚到哪一节，目录就在哪一行点灯 */
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        for (var k = 0; k < es.length; k++) {
          if (!es[k].isIntersecting) continue;
          for (var j = 0; j < links.length; j++) {
            links[j].a.className = links[j].h === es[k].target ? 'on' : '';
          }
        }
      }, { rootMargin: '-96px 0px -68% 0px', threshold: 0 });
      for (var q = 0; q < hs.length; q++) io.observe(hs[q]);
    }
  })();

  /* ---- 3.7 篇头一行工具条：目录 / 分享 / 菜单 ----
     原来这三个功能是一条吸在屏幕底部的固定栏，滚动时一直压着正文。
     现在收成一行，钉在开头（文章的标题元信息之下、首页字标之下），
     文章页只在窄屏出现（宽屏右侧常驻一栏目录），首页始终给这一行 */
  if (!isList && !isDiarySingle) (function buildTools() {
    var art = doc.querySelector('.content.index > article.post');
    if (!art) return;
    var head = art.querySelector('header');
    var row = ptToolsRow('文章工具');
    if (head && head.parentNode) head.parentNode.insertBefore(row, head.nextSibling);
    else art.insertBefore(row, art.firstChild);
    if (!doc.body.__ptSheet) row.querySelector('[data-act="toc"]').style.display = 'none';
  })();

  /* 底部抽屉：正文目录和首页分区共用同一套 */
  function ptSheet(list, count, unit) {
    var sheet = doc.createElement('div');
    sheet.className = 'pt-sheet';
    sheet.setAttribute('aria-hidden', 'true');
    sheet.innerHTML =
      '<div class="pt-sheet-mask" data-close="1"></div>' +
      '<div class="pt-sheet-panel" role="dialog" aria-modal="true" aria-label="目录">' +
        '<div class="pt-sheet-grip" aria-hidden="true"><i></i></div>' +
        '<div class="pt-sheet-head">' +
          '<span class="t">目录</span><span class="c">' + count + ' ' + (unit || '节') + '</span>' +
          '<button class="pt-sheet-x" type="button" aria-label="关闭目录">' +
            '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 3.6l8.8 8.8M12.4 3.6L3.6 12.4"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="pt-sheet-body"></div>' +
      '</div>';
    sheet.querySelector('.pt-sheet-body').appendChild(list);
    doc.body.appendChild(sheet);

    var y0 = 0, isOpen = false;
    function open() {
      if (isOpen) return;
      isOpen = true;
      y0 = window.pageYOffset || doc.documentElement.scrollTop || 0;
      sheet.classList.add('open');
      sheet.setAttribute('aria-hidden', 'false');
      doc.documentElement.classList.add('pt-sheet-on');
    }
    function close(restore) {
      if (!isOpen) return;
      isOpen = false;
      sheet.classList.remove('open');
      sheet.setAttribute('aria-hidden', 'true');
      doc.documentElement.classList.remove('pt-sheet-on');
      if (restore !== false) window.scrollTo(0, y0);
    }
    function jumpTo(target) {
      if (!target) return;
      close(false);
      var bar = doc.querySelector('.pt-bar');
      var off = (bar ? bar.offsetHeight : 0) + 22;
      var y = target.getBoundingClientRect().top + (window.pageYOffset || 0) - off;
      window.scrollTo(0, Math.max(0, y));
      if (history.replaceState) history.replaceState(null, '', '#' + target.id);
    }
    sheet.addEventListener('click', function (e) {
      var t = e.target;
      if (!t.closest) return;
      if (t === sheet || t.closest('[data-close]') || t.closest('.pt-sheet-x')) { close(); return; }
      var link = t.closest('a[href^="#"]');
      if (link) {
        e.preventDefault();
        var id = (link.getAttribute('href') || '').replace(/^#/, '');
        jumpTo(id ? doc.getElementById(id) : null);
      }
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    doc.body.__ptSheet = { open: open, close: close, count: count };
    return doc.body.__ptSheet;
  }

  /* 一行三钮 + 分享 + 菜单浮片；首页和文章页共用 */
  function ptToolsRow(label) {
    var row = doc.createElement('div');
    row.className = 'pt-tools';
    row.setAttribute('role', 'toolbar');
    row.setAttribute('aria-label', label || '工具');
    row.innerHTML =
      '<button type="button" class="pt-tool" data-act="toc">目录</button>' +
      '<button type="button" class="pt-tool" data-act="share">分享</button>' +
      '<button type="button" class="pt-tool" data-act="menu">菜单</button>';

    row.querySelector('[data-act="toc"]').addEventListener('click', function (e) {
      e.preventDefault();
      row.querySelector('.pt-menu').classList.remove('on');
      row.querySelector('[data-act="menu"]').setAttribute('aria-expanded', 'false');
      if (doc.body.__ptSheet) doc.body.__ptSheet.open();
    });

    /* 分享：优先系统分享面板，桌面退回复制链接 */
    row.querySelector('[data-act="share"]').addEventListener('click', function () {
      var ti = doc.querySelector('.posttitle');
      var title = (ti ? ti.textContent : doc.title || '').replace(/\s+/g, ' ').trim();
      var url = location.href.split('#')[0];
      if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { ptToast('链接已复制'); },
          function () { ptToast('长按地址栏复制'); });
        return;
      }
      var ta = doc.createElement('textarea');
      ta.value = url;
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0;';
      doc.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = doc.execCommand('copy'); } catch (err) { ok = false; }
      doc.body.removeChild(ta);
      ptToast(ok ? '链接已复制' : '长按地址栏复制');
    });

    /* 菜单：一小张浮片，站点三条主路 + 明暗切换 */
    var pop = doc.createElement('div');
    pop.className = 'pt-menu';
    pop.innerHTML =
      '<a href="/">Home<span>首页</span></a>' +
      '<a href="/archives/">Writing<span>写作</span></a>' +
      '<a href="/diary/">Diary<span>日记</span></a>' +
      '<button type="button" data-act="theme"><span class="lb">Theme</span><span>白昼 / 暗黑</span></button>';
    row.appendChild(pop);
    var menuBtn = row.querySelector('[data-act="menu"]');
    menuBtn.setAttribute('aria-expanded', 'false');
    function closeMenu() {
      pop.classList.remove('on');
      menuBtn.setAttribute('aria-expanded', 'false');
    }
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var on = pop.classList.toggle('on');
      menuBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
    pop.addEventListener('click', function (e) {
      if (e.target.closest('[data-act="theme"]')) {
        var sw = doc.querySelector('.pt-theme');
        if (sw) sw.click();
        return;
      }
      if (e.target.closest('a')) closeMenu();
      e.stopPropagation();
    });
    doc.addEventListener('click', function (e) {
      if (!row.contains(e.target)) closeMenu();
    });
    return row;
  }

  function ptToast(msg) {
    var old = doc.querySelector('.pt-toast');
    if (old) old.parentNode.removeChild(old);
    var t = doc.createElement('div');
    t.className = 'pt-toast';
    t.textContent = msg;
    doc.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('on'); });
    setTimeout(function () {
      t.classList.remove('on');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 320);
    }, 1500);
  }

  /* 阅读页到此为止，只需顶栏与主题 */
  if (!isList) return;

  /* ---- 4. 首页：字标、按钮组、分区标题 ---- */
  if (isHome) {
    var content = doc.querySelector('.content.index');
    var about = doc.getElementById('about');

    (function buildHero() {
      var hero = doc.createElement('section'); hero.className = 'pt-hero';
      hero.innerHTML =
        '<div class="pt-mark" role="img" aria-label="PasT.">' +
          '<span class="P">P</span><span class="as">as</span><span class="T">T</span><span class="dot">.</span>' +
          '<span class="sweep"></span>' +
        '</div>' +
        '<div class="pt-legend">' +
          '<span><b>P</b> progress</span><span class="sep">/</span>' +
          '<span><b>as</b> as-if</span><span class="sep">/</span>' +
          '<span><b>T</b> thinking</span>' +
        '</div>';
      content.insertBefore(hero, about || content.firstChild);
    })();

    (function buildActs() {
      if (!about) return;
      var links = about.querySelectorAll('#sociallinks a');
      if (!links.length) return;
      var box = doc.createElement('div'); box.className = 'pt-acts';
      for (var i = 0; i < links.length; i++) {
        var a = links[i], label = a.getAttribute('title') || 'link';
        var n = doc.createElement('a');
        n.href = a.href;
        if (a.target) { n.target = a.target; n.rel = 'noopener'; }
        n.innerHTML = label.toUpperCase() + ' <em>→</em>';
        box.appendChild(n);
      }
      about.appendChild(box);
      // 清掉旧的 “Find me on …, and .” 残句与图标列表
      var kids = [].slice.call(about.children);
      for (var m = 1; m < kids.length; m++) {
        if (kids[m].className !== 'pt-acts') kids[m].parentNode.removeChild(kids[m]);
      }
      var keep = about.firstElementChild, n;
      for (n = about.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3 && !n.textContent.trim().replace(/[,，.·、\s]/g, '')) n.textContent = '';
      }
    })();

    (function decorateWriting() {
      var sec = doc.querySelector('#writing'), h = sec && sec.querySelector('.h1');
      if (!h) return;
      /* 与 Diary 段同构：标题 + 条目数 + 右侧入口，三段对齐，不会一边只有标题一边多一截 */
      var n = sec.querySelectorAll('.post-item').length;
      var cnt = doc.createElement('span');
      cnt.textContent = n + ' posts';
      h.appendChild(cnt);
      var a = doc.createElement('a');
      a.className = 'pt-all'; a.href = '/archives/'; a.textContent = 'ALL WRITING';
      h.appendChild(a);
    })();
  }

  /* ---- 5a. 归档页：给纯列表补一行分区标题 ---- */
  (function archiveHead() {
    var c = doc.querySelector('.content.index');
    var list = c && c.querySelector('.post-list');
    if (!list || doc.querySelector('#writing')) return;
    var head = doc.createElement('div'); head.className = 'pt-sec-head';
    /* 归档页本身就是全量列表，右侧再放一个 ALL WRITING 只会指向当前页，去掉 */
    head.innerHTML = '<h2>Writing</h2><span>' + list.querySelectorAll('.post-item').length +
                     ' on this page</span>';
    c.insertBefore(head, list);
  })();

  /* ---- 5. 列表页：日记索引的标题行 ---- */
  var dip = doc.querySelector('.post.diary-post');
  if (dip) {
    var h1 = dip.querySelector('.content > h1');
    if (h1) {
      var wrap = doc.createElement('div'); wrap.className = 'pt-sec-head';
      h1.parentNode.insertBefore(wrap, h1);
      wrap.appendChild(h1);
      var cnt = dip.querySelectorAll('.diary-item').length;
      var sp = doc.createElement('span');
      sp.textContent = cnt + ' entries';
      wrap.appendChild(sp);
    }
  }


  /* ---- 5b. 旧列表补标签与箭头列，和 Diary 段对齐 ---- */
  (function tagRows() {
    var rows = doc.querySelectorAll('.post-list .post-item');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].querySelector('.k')) continue;
      var k = doc.createElement('span'); k.className = 'k';
      k.textContent = (rows[i].getAttribute('data-cat') || '').trim() || 'Writing';
      var ar = doc.createElement('span'); ar.className = 'ar'; ar.textContent = '\u2192';
      var host = rows[i].querySelector('.post-item-main') || rows[i];
      host.appendChild(k); host.appendChild(ar);
    }
    var drows = doc.querySelectorAll('.diary-list .diary-item');
    for (var j = 0; j < drows.length; j++) {
      if (drows[j].querySelector('.k')) continue;
      var k2 = doc.createElement('span'); k2.className = 'k'; k2.textContent = 'Diary';
      var ar2 = doc.createElement('span'); ar2.className = 'ar'; ar2.textContent = '\u2192';
      drows[j].appendChild(k2); drows[j].appendChild(ar2);
    }
  })();

  /* ---- 6. 首页补一段 Diary（同源读取 /diary/，失败就静默不显示） ---- */
  if (isHome && window.fetch && !/no-?diary/.test(location.search)) {
    fetch('/diary/', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html) return;
        var d = new DOMParser().parseFromString(html, 'text/html');
        var items = d.querySelectorAll('.diary-item');
        if (!items.length) return;
        var sec = doc.createElement('section');
        sec.className = 'pt-sec'; sec.id = 'pt-diary';
        var head = doc.createElement('div'); head.className = 'pt-sec-head';
        head.innerHTML = '<h2>Diary</h2><span>' + items.length + ' entries</span>' +
                         '<a class="pt-all" href="/diary/">ALL ENTRIES</a>';
        var ul = doc.createElement('ul'); ul.className = 'pt-rows';
        for (var i = 0; i < Math.min(4, items.length); i++) {
          var a = items[i].querySelector('a'), dt = items[i].querySelector('.diary-date');
          if (!a) continue;
          var li = doc.createElement('li');
          li.innerHTML = '<a href="' + a.getAttribute('href') + '">' +
            '<span class="d">' + (dt ? dt.textContent : '') + '</span>' +
            '<span class="t">' + a.textContent + '</span>' +
            '<span class="k">Diary</span><span class="ar">→</span></a>';
          ul.appendChild(li);
        }
        sec.appendChild(head); sec.appendChild(ul);
        var w = doc.getElementById('writing');
        if (w && w.parentNode) w.parentNode.insertBefore(sec, w.nextSibling);
        else doc.querySelector('.content.index').appendChild(sec);
      })
      .catch(function () {});
  }

  /* ---- 7. 字标重播（顶栏改成 fixed 常驻，不再需要滚动监听切状态） ---- */
  var mark = doc.querySelector('.pt-mark');
  if (mark) {
    mark.style.cursor = 'pointer';
    mark.addEventListener('click', function () {
      if (root.hasAttribute('data-still')) return;
      var kids = mark.querySelectorAll('.P,.T,.as,.dot');
      var i;
      for (i = 0; i < kids.length; i++) kids[i].style.animation = 'none';
      void mark.offsetWidth;
      for (i = 0; i < kids.length; i++) kids[i].style.animation = '';
    });
  }

})();
