/* 实况照片（Live Photo）渲染：同名 jpg + mp4 同时存在时，渲染成循环、静音、自动播放的视频（poster 用 jpg）；
   没有同名 mp4 就保持静态图。2026-10-03 / 10-05 / 10-06 三篇用它。
   2026-12 修正：
   1) 站点是客户端换页（past-continuity.js 的 pt:navigated），脚本只会加载一次，
      换页后必须自己再跑一遍，否则从别的实况照片日记跳过来就只剩静态图 —— 这就是"动图没了"。
   2) 系统开了「减弱动态效果」时不再整段跳过，只去掉自动播放，点一下照样能看。
   3) 加 data-live-done 标记，重复跑也不会把同一个位置换成两个视频。 */
(function () {
  'use strict';

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function mount(img, mp4) {
    if (!img || !img.parentNode || img.getAttribute('data-live-done')) return;
    img.setAttribute('data-live-done', '1');

    var video = document.createElement('video');
    video.className = (img.className ? img.className + ' ' : '') + 'live-photo';
    video.src = mp4;
    video.poster = img.currentSrc || img.src;
    video.loop = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = !reduceMotion;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('preload', 'auto');
    video.setAttribute('disablepictureinpicture', '');
    video.setAttribute('controlslist', 'nodownload nofullscreen noplaybackrate');
    video.setAttribute('aria-label', img.getAttribute('alt') || '实况照片');

    /* 解码失败就退回静态图，内容不丢 */
    video.addEventListener('error', function () {
      if (video.parentNode) video.parentNode.replaceChild(img, video);
    });

    img.parentNode.replaceChild(video, img);

    /* 减弱动效：不自动播，点一下播 */
    if (reduceMotion) {
      video.style.cursor = 'pointer';
      video.addEventListener('click', function () {
        if (video.paused) { var q = video.play(); if (q && q.catch) q.catch(function () {}); }
        else video.pause();
      });
      return;
    }

    var p = video.play();
    if (p && typeof p.catch === 'function') { p.catch(function () {}); }

    /* 进出视口停 / 续：省流量也省电，仍是循环、静音、无控件 */
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!video.isConnected) { io.disconnect(); return; }
          if (en.isIntersecting) {
            var q = video.play();
            if (q && typeof q.catch === 'function') { q.catch(function () {}); }
          } else if (!video.paused) {
            video.pause();
          }
        });
      }, { rootMargin: '200px 0px' });
      io.observe(video);
    }
  }

  function upgrade(img) {
    if (!img || img.getAttribute('data-live-done') || img.getAttribute('data-live-probed')) return;
    var src = img.getAttribute('src') || '';
    if (!/\.(jpe?g)$/i.test(src)) return;
    img.setAttribute('data-live-probed', '1');
    var mp4 = src.replace(/\.(jpe?g)$/i, '.mp4');
    fetch(mp4, { method: 'HEAD' })
      .then(function (res) {
        if (!res.ok) return;                                   /* 无同名 mp4：保持静态图 */
        var type = res.headers.get('content-type') || '';
        if (type && type.indexOf('video') === -1) return;
        if (!img.isConnected) return;                           /* 已经换页了，别往新页面上挂 */
        mount(img, mp4);
      })
      .catch(function () { /* 探测失败：保持静态图 */ });
  }

  function run() {
    var imgs = document.querySelectorAll('.diary-post .content img');
    Array.prototype.forEach.call(imgs, upgrade);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  /* 客户端换页后重跑（脚本不会重新加载，只能靠这个事件） */
  document.addEventListener('pt:navigated', function () { setTimeout(run, 60); });
})();
