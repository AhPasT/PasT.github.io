/*!
 * diary-memories.js —— 回忆相册的渲染与灯箱
 * 只做三件事：把 #mm-data 里的图按年/天排进正文、点开看图、点一行配乐。
 * 版式、颜色、字体全部交给主题与 diary-memories.css，脚本不写任何样式。
 *
 * 2026-12 修正（换页遗留问题）：
 * 站点换页是客户端换页（past-continuity.js 直接替换正文节点），body 不重建。
 * 灯箱是挂在 body 上的固定层，如果没有在换页时拆掉，它会带着上一张相册图留在页面末尾，
 * 而 diary-memories.css 已被换页逻辑从 head 移除 —— 于是在日记页最下面出现
 * 一排按钮和一张相册大图，同时 html 的 overflow 还被锁着（页面滚不动）。
 * 现在：每次换页先拆灯箱、解锁滚动；换页后 if 正文里有相册容器就重新渲染一遍。
 */
(function () {
  'use strict';

  var LB_ID = 'mm-lightbox';
  var bound = null;   /* 当前已绑定的 #mm-body 节点 */

  function unlockScroll() {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }

  function removeLightbox() {
    var old = document.getElementById(LB_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    unlockScroll();
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function boot() {
    var holder = document.getElementById('mm-data');
    var box = document.getElementById('mm-body');
    if (!holder || !box || box === bound) return;

    var DATA;
    try { DATA = JSON.parse(holder.textContent); } catch (e) { return; }
    if (!DATA || !DATA.days || !DATA.days.length) return;

    bound = box;
    removeLightbox();

    var items = [];

    /* ---------- 1. 排版：年 → 天 → 图 ---------- */
    var html = '';
    var year = null;
    var dayCount = {};
    DATA.days.forEach(function (d) { dayCount[d.year] = (dayCount[d.year] || 0) + 1; });

    DATA.days.forEach(function (d) {
      if (d.year !== year) {
        if (year !== null) html += '</div>';
        year = d.year;
        html += '<h2 class="mm-year" id="y' + year + '">' + year +
                '<em>' + dayCount[year] + ' 天</em></h2><div>';
      }
      var many = d.items.length > 1;
      html += '<section class="mm-day" id="d' + d.date + '">' +
              '<p class="mm-day-h"><b>' + pad2(d.month) + '.' + pad2(d.day) + '</b>　' +
              d.weekday + (many ? '　' + d.items.length + ' 张' : '') + '</p>' +
              '<div class="mm-grid' + (many ? '' : ' one') + '">';

      d.items.forEach(function (it) {
        var idx = items.length;
        items.push(it);
        /* 比例只写在 figure 上当“占位”，不写在 img 上：
           data 里的 w/h 偶尔和实际图不一致（视频帧转过方向、被裁过），
           写在 img 上就会按错的比例把图拉变形。图一加载完就清掉占位，
           高度交给图片自己的真实比例。 */
        var ratio = (it.w && it.h) ? ' style="aspect-ratio:' + it.w + '/' + it.h + '"' : '';
        html += '<figure class="mm-fig"' + ratio + '><img src="' + it.poster + '" alt="" loading="lazy"' +
                ' decoding="async" data-i="' + idx + '"></figure>';
      });

      html += '</div></section>';
    });
    if (year !== null) html += '</div>';
    box.innerHTML = html;

    /* 图到位就撤掉占位比例，让真实比例接管 */
    [].forEach.call(box.querySelectorAll('.mm-fig > img'), function (img) {
      var fig = img.parentNode;
      var free = function () { if (fig) fig.style.aspectRatio = ''; };
      if (img.complete && img.naturalWidth) { free(); return; }
      img.addEventListener('load', free);
      img.addEventListener('error', free);
    });

    /* 深链接：#y2024 / #d2024-04-23 这类锚点要等图排完才存在，这里补一次滚动 */
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) setTimeout(function () { target.scrollIntoView({ block: 'start' }); }, 0);
    }

    /* ---------- 2. 灯箱 ---------- */
    var lb = document.createElement('div');
    lb.id = LB_ID;
    lb.className = 'mm-lb';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-label', '照片');
    lb.innerHTML =
      '<button class="mm-close" aria-label="关闭">×</button>' +
      '<button class="mm-btn mm-prev" aria-label="上一张">‹</button>' +
      '<img alt="">' +
      '<button class="mm-btn mm-next" aria-label="下一张">›</button>' +
      '<div class="mm-cap"></div>';
    document.body.appendChild(lb);

    var lbImg = lb.querySelector('img');
    var lbCap = lb.querySelector('.mm-cap');
    var cur = 0;

    var fmt = function (it) {
      var t = (it.time || '').replace(/-/g, '.').slice(0, 16);
      return t + (it.name ? '　' + it.name : '') + '　' + (cur + 1) + ' / ' + items.length;
    };

    function show(i) {
      if (!items.length) return;
      cur = (i + items.length) % items.length;
      lbImg.src = items[cur].poster;
      lbCap.textContent = fmt(items[cur]);
    }

    function open(i) {
      lb.classList.add('on');
      show(i);
      document.documentElement.style.overflow = 'hidden';
    }

    function close() {
      lb.classList.remove('on');
      lbImg.removeAttribute('src');
      unlockScroll();
    }

    box.addEventListener('click', function (e) {
      var img = e.target.closest ? e.target.closest('img[data-i]') : null;
      if (!img) return;
      open(+img.dataset.i || 0);
    });

    lb.querySelector('.mm-close').addEventListener('click', close);
    lb.querySelector('.mm-prev').addEventListener('click', function () { show(cur - 1); });
    lb.querySelector('.mm-next').addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('click', function (e) {
      if (e.target === lb) close();
    });

    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('on') || !lb.isConnected) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') show(cur - 1);
      else if (e.key === 'ArrowRight') show(cur + 1);
    });

    var sx = 0, sy = 0;
    lb.addEventListener('touchstart', function (e) {
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx;
      var dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1));
    });

    /* ---------- 3. 配乐：交给站点播放器，不另造一个 ----------
       页面在 diary.ejs 里已经用 window.__pageTrack 声明了主配乐，
       所以进相册就自己响；这里只负责把列表里正在放的那首标出来。 */
    var tracks = document.querySelectorAll('.mm-track');
    var pageSrc = window.__pageTrack && window.__pageTrack.src;
    var markOn = function (src) {
      Array.prototype.forEach.call(tracks, function (x) {
        var on = !!src && x.dataset.src === src;
        x.classList.toggle('on', on);
      });
    };
    if (pageSrc) markOn(pageSrc);
    if (!window.__ptMmTrackBound) {
      window.__ptMmTrackBound = true;
      document.addEventListener('pt:track', function (e) {
        if (!e.detail || !e.detail.src) return;
        Array.prototype.forEach.call(document.querySelectorAll('.mm-track'), function (x) {
          x.classList.toggle('on', x.dataset.src === e.detail.src);
        });
      });
    }

    Array.prototype.forEach.call(tracks, function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var P = window.PT_AUDIO;
        if (!P || !P.setTrack) return;
        markOn(a.dataset.src);
        P.setTrack({ src: a.dataset.src, title: a.dataset.title, artist: 'PasT.', vol: 0.4, loop: true });
        P.play();
      });
    });
  }

  boot();

  /* 换页：先拆掉上一页的灯箱与滚动锁，再看新正文里有没有相册 */
  document.addEventListener('pt:navigated', function () {
    bound = null;
    removeLightbox();
    setTimeout(boot, 60);
  });
  window.addEventListener('pagehide', removeLightbox);
})();
