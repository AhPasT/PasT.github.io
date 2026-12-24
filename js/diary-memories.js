/*!
 * diary-memories.js —— 回忆相册的渲染与灯箱
 * 只做三件事：把 #mm-data 里的 196 张按年/天排进正文、点开看图、点一行配乐。
 * 版式、颜色、字体全部交给主题与 diary-memories.css，脚本不写任何样式。
 */
(function () {
  'use strict';

  var holder = document.getElementById('mm-data');
  var box = document.getElementById('mm-body');
  if (!holder || !box) return;

  var DATA;
  try { DATA = JSON.parse(holder.textContent); } catch (e) { return; }
  if (!DATA || !DATA.days || !DATA.days.length) return;

  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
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
      var ratio = (it.w && it.h) ? ' style="aspect-ratio:' + it.w + '/' + it.h + '"' : '';
      html += '<figure class="mm-fig"><img src="' + it.poster + '" alt="" loading="lazy"' +
              ' decoding="async" data-i="' + idx + '"' + ratio + '></figure>';
    });

    html += '</div></section>';
  });
  if (year !== null) html += '</div>';
  box.innerHTML = html;

  /* 深链接：#y2024 / #d2024-04-23 这类锚点要等图排完才存在，这里补一次滚动 */
  if (location.hash) {
    var target = document.getElementById(location.hash.slice(1));
    if (target) setTimeout(function () { target.scrollIntoView({ block: 'start' }); }, 0);
  }

  /* ---------- 2. 灯箱 ---------- */
  var lb = document.createElement('div');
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
    document.documentElement.style.overflow = '';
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
    if (!lb.classList.contains('on')) return;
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

  /* ---------- 3. 配乐：交给站点播放器，不另造一个 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.mm-track'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var P = window.PT_AUDIO;
      if (!P || !P.setTrack) return;
      Array.prototype.forEach.call(document.querySelectorAll('.mm-track'), function (x) {
        x.classList.remove('on');
      });
      a.classList.add('on');
      P.setTrack({ src: a.dataset.src, title: a.dataset.title, artist: 'PasT.', vol: 0.4, loop: true });
      P.play();
    });
  });
})();
