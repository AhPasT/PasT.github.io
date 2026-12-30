/* 媒体占位与加载提示。
   图/视频没到手：位置先占住（宽高属性已经写好），浮一个小方点 + 一行小字「正在加载中」，
   媒体本身 opacity:0 —— 所以看不到半张图、黑块、或卡住的封面。
   到手：媒体淡入，占位撤走。
   挂了：小字变成「没出来 · 点一下重试」，点一下重来。
   只给“快要进视口”的媒体做占位，长页面里躺着的图不占着动画不放。
   换页（past-continuity 的 pt:navigated）之后重新扫一遍。 */
(function () {
  'use strict';

  var SEL = [
    '.content img',
    '.post img',
    '.diary-post img',
    '.mm-fig img',
    '.mm-body img'
  ].join(',');
  var TIP_IMG = '图片加载中';
  var TIP_VID = '视频加载中';
  var FAIL_IMG = '图没出来 · 点一下重试';
  var FAIL_VID = '视频没出来 · 点一下重试';
  var SLOW = '还在加载';
  var TIPS = [];   /* {tip, host, box}：窗口尺寸一变，全部重新对准正中 */
  var AHEAD = 1100;   /* 提前这么多像素就开始准备占位 */

  function usable(im) {
    if (!im || im.tagName !== 'IMG') return false;
    var src = im.getAttribute('src') || '';
    if (!src || /^data:/i.test(src)) return false;
    if (im.getAttribute('width') === '1' || im.getAttribute('height') === '1') return false;
    if (/px\.gif/i.test(src)) return false;
    return true;
  }

  function boxOf(el) {
    var box = null;
    if (el.closest) box = el.closest('p, figure, .mm-fig, .mm-cell');
    if (!box) box = el.parentElement;
    if (!box || box === document.body) return null;
    return box;
  }

  function nearViewport(el) {
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return true;
    return r.top < (window.innerHeight || 800) + AHEAD && r.bottom > -AHEAD;
  }

  var io = null;
  function observer() {
    if (io || !('IntersectionObserver' in window)) return io;
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var en = entries[i];
        if (!en.isIntersecting) continue;
        io.unobserve(en.target);
        var box = boxOf(en.target);
        if (box) paint(en.target, box);
      }
    }, { rootMargin: AHEAD + 'px 0px' });
    return io;
  }

  /* 小字必须落在媒体自己的正中间，不是落在包着它的 p / figure 的正中间：
     带说明的图、p 里还夹着别的节点的图，包盒子的几何中心跟图不一样，直接 50% 会偏。
     所以按媒体在 box 里的实际位置算绝对坐标。 */
  function centerOn(tip, host, box) {
    if (!tip || !host || !box) return;
    var hr, br;
    try { hr = host.getBoundingClientRect(); br = box.getBoundingClientRect(); } catch (e) { return; }
    if (!hr.width || !hr.height) {
      tip.style.left = '50%';
      tip.style.top = '50%';
      return;
    }
    var vh = window.innerHeight || 800;

    /* 媒体还没撑开（video 在 metadata 之前可能只有 2×2）：那时以它为准会把字推到框外，
       改成以盒子为准，字才落在人看见的那块纸面上。
       坐标一进页面就写死，之后滚到天边也不动 —— 跟着“可见区域”对位会让那行字上下跑。 */
    var tiny = hr.width < 40 || hr.height < 40;
    var base = tiny ? br : hr;

    var x = base.left + base.width / 2;
    var y = base.top + base.height / 2;

    /* 一整格相片比屏幕还高时，字放中间就落到屏外，人只看见空框：
       压到这块的上三分之一处，位置仍然是死的，不随滚动移动。 */
    if (base.height > vh * 1.15) y = base.top + Math.min(base.height / 2, vh * 0.38);

    tip.style.left = (x - br.left - (box.clientLeft || 0)) + 'px';
    tip.style.top = (y - br.top - (box.clientTop || 0)) + 'px';
  }

  function recenter() {
    for (var i = TIPS.length - 1; i >= 0; i--) {
      var it = TIPS[i];
      if (!it.tip || !it.tip.parentNode) { TIPS.splice(i, 1); continue; }
      centerOn(it.tip, it.host, it.box);
    }
  }
  window.addEventListener('resize', recenter, { passive: true });
  window.addEventListener('orientationchange', recenter, { passive: true });

  /* 盒子会自己长个子：封面一到、比例一钉、min-height 一生效，几何中心就换了位置。
     不跟着改，小字就会“错位”到框外去 —— 所以盯住媒体和盒子，尺寸一变就重新对准。 */
  var RO = ('ResizeObserver' in window) ? new ResizeObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var tip = entries[i].target.__ptTip;
      if (tip && tip.parentNode) centerOn(tip, tip.__host, tip.__box);
    }
  }) : null;

  function bindRO(tip, host, box) {
    if (!RO) return;
    tip.__host = host;
    tip.__box = box;
    host.__ptTip = tip;
    box.__ptTip = tip;
    try { RO.observe(host); RO.observe(box); } catch (e) {}
  }

  function tipIn(box, host) {
    var tip = box.querySelector('.pt-iph-tip');
    if (!tip) {
      tip = document.createElement('span');
      tip.className = 'pt-iph-tip';
      box.appendChild(tip);
    }
    var seen = false;
    for (var i = 0; i < TIPS.length; i++) {
      if (TIPS[i].tip === tip) { TIPS[i].host = host; TIPS[i].box = box; seen = true; }
    }
    if (!seen) TIPS.push({ tip: tip, host: host, box: box });
    bindRO(tip, host, box);
    centerOn(tip, host, box);
    return tip;
  }

  function dropTip(box) {
    var tip = box && box.querySelector('.pt-iph-tip');
    if (!tip) return;
    for (var i = TIPS.length - 1; i >= 0; i--) if (TIPS[i].tip === tip) TIPS.splice(i, 1);
    if (RO) {
      try { if (tip.__host) { RO.unobserve(tip.__host); tip.__host.__ptTip = null; } if (tip.__box) { RO.unobserve(tip.__box); tip.__box.__ptTip = null; } } catch (e) {}
    }
    return tip;
  }

  function finish(el, box) {
    if (!box) return;
    if (el.style) el.style.aspectRatio = '';
    if (box.style && box.style.minHeight) box.style.minHeight = '';
    var tip = dropTip(box);
    if (tip) {
      tip.style.pointerEvents = 'none';
      setTimeout(function () { if (tip.parentNode) tip.parentNode.removeChild(tip); }, 320);
    }
    box.classList.add('pt-iph-done');
    setTimeout(function () { box.classList.remove('pt-iph', 'pt-iph-done'); }, 340);
  }

  /* 一个盒子里塞着好几张图（.tj-imgs 这种相片格子）：那是整块一起等，
     不是给每张图各配一行字。小字落在这块的正中，图一张张自己冒出来，
     最后一张到齐再撤掉这块纸面。 */
  var GMAP = ('WeakMap' in window) ? new WeakMap() : null;

  function groupOf(box) {
    if (!GMAP) return null;
    var g = GMAP.get(box);
    if (!g) {
      g = { left: 0, done: false };
      GMAP.set(box, g);
      box.classList.add('pt-iph-g');
      tipIn(box, box).innerHTML = '<i></i>' + TIP_IMG;
    }
    return g;
  }

  function groupFinish(box, g) {
    var tip = dropTip(box);
    if (tip) {
      tip.style.pointerEvents = 'none';
      setTimeout(function () { if (tip.parentNode) tip.parentNode.removeChild(tip); }, 320);
    }
    box.classList.add('pt-iph-g-done');
    setTimeout(function () { box.classList.remove('pt-iph-g', 'pt-iph-g-done'); }, 340);
    g.done = true;
  }

  function groupWatch(im, box, g) {
    if (!g || g.done || im.__ptSettled) return;
    g.left++;
    var settle = function (ok) {
      if (im.__ptSettled) return;
      im.__ptSettled = true;
      if (ok) im.classList.add('pt-m-shown');
      g.left--;
      if (g.left <= 0 && !g.done) groupFinish(box, g);
    };
    if (im.complete) { settle(im.naturalWidth > 0); return; }
    im.addEventListener('load', function () { settle(true); }, { once: true });
    im.addEventListener('error', function () { settle(false); }, { once: true });
    setTimeout(function () { if (!im.__ptSettled) settle(im.complete && im.naturalWidth > 0); }, 15000);
  }

  function fail(im, box) {
    if (!box) return;
    if (box.querySelectorAll('img, video').length > 1) return;  /* 多图格子不挂单张的失败提示 */
    var isVid = im.tagName === 'VIDEO';
    box.classList.add('pt-iph', 'pt-iph-fail');
    var tip = tipIn(box, im);
    tip.innerHTML = '<i></i>' + (isVid ? FAIL_VID : FAIL_IMG);
    tip.onclick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      box.classList.remove('pt-iph-fail');
      tip.innerHTML = '<i></i>' + (isVid ? TIP_VID : TIP_IMG);
      tip.style.pointerEvents = 'none';
      var src = (im.getAttribute('src') || im.getAttribute('poster') || '').split('#')[0].split('?')[0];
      if (!src) return;
      if (isVid) {
        im.removeAttribute('data-pt-iph');
        if (im.load) im.load();
        var q = im.play && im.play();
        if (q && q.catch) q.catch(function () {});
        watchVideo(im);
        return;
      }
      im.setAttribute('src', src + '?r=' + Date.now());
      watch(im, box, true);
    };
  }

  /* 真的开始占位：加底色、加小字、按宽高属性把高度占住 */
  function paint(im, box) {
    if (!box) return;
    if (box.querySelectorAll('img, video').length > 1) { groupWatch(im, box, groupOf(box)); return; }
    if (im.complete) { if (im.naturalWidth > 0) return; fail(im, box); return; }

    box.classList.add('pt-iph');
    tipIn(box, im).innerHTML = '<i></i>' + TIP_IMG;

    /* 宽高属性已在，但样式写的是 height:auto，个别情况下图没到手时盒子会塌掉；
       这里按属性算一次比例，保证“图还在路上”时占位就是照片该有的高度，图来了不跳 */
    var aw = parseInt(im.getAttribute('width'), 10);
    var ah = parseInt(im.getAttribute('height'), 10);
    if (aw > 1 && ah > 1) { im.style.aspectRatio = aw + ' / ' + ah; recenter(); }

    im.addEventListener('load', function () { finish(im, box); }, { once: true });
    im.addEventListener('error', function () { fail(im, box); }, { once: true });

    /* 挂完监听的这一瞬间图可能正好到手（慢网常见），补一次判定，别让占位一直挂着 */
    if (im.complete) {
      if (im.naturalWidth > 0) { finish(im, box); return; }
      fail(im, box);
      return;
    }

    /* 兜底：迟迟不来也不能一直空着提示，改口说清楚还在等 */
    setTimeout(function () {
      if (im.complete && im.naturalWidth > 0) return;
      var t = box.querySelector('.pt-iph-tip');
      if (t && !box.classList.contains('pt-iph-fail')) t.innerHTML = '<i></i>' + SLOW;
    }, 12000);
  }

  function watch(im, box, rebind) {
    if (!usable(im)) return;
    if (im.getAttribute('data-pt-iph') && !rebind) return;
    im.setAttribute('data-pt-iph', '1');
    box = box || boxOf(im);
    if (!box) return;

    if (im.complete) {
      if (im.naturalWidth > 0) return;  /* 已经在手里，不用占位 */
      fail(im, box);
      return;
    }
    var ob = observer();
    if (ob && !nearViewport(im)) { ob.observe(im); return; }
    paint(im, box);
  }

  /* 视频：封面（poster）解码完、自动播放的还要等到真有一帧才放出来。
     在此之前只留占位，绝不让黑块或者“卡在封面”的半成品露在纸面上。 */
  function watchVideo(v) {
    if (!v || v.getAttribute('data-pt-iph')) return;
    var src = v.getAttribute('src');
    var poster = v.getAttribute('poster');
    if (!src && !poster) return;
    v.setAttribute('data-pt-iph', '1');

    var box = boxOf(v);
    if (!box) return;

    var autoplay = v.hasAttribute('autoplay') || v.autoplay === true;
    var posterOk = !poster;
    var frameOk = v.videoWidth > 0;
    var settled = false;

    box.classList.add('pt-iph');
    tipIn(box, v).innerHTML = '<i></i>' + TIP_VID;

    function check() {
      if (settled) return;
      /* 尺寸到手之前不放出来：否则 video 还是 300×150（甚至 2×2）的空壳，露出来更难看 */
      if (posterOk && frameOk && (!autoplay || v.readyState >= 2)) { settled = true; finish(v, box); }
    }

    if (poster) {
      var probe = new Image();
      probe.onload = function () {
        /* 按封面的比例先把这块占住：既不让竖屏视频等到 300×150 才跳，
           也不让加载提示落在一个跟最终版面不一样的框里。 */
        if (probe.naturalWidth > 1 && probe.naturalHeight > 1) {
          var bw = box.clientWidth || 360;
          var h = bw * probe.naturalHeight / probe.naturalWidth;
          if (probe.naturalHeight > probe.naturalWidth) {
            h = Math.min(h, (window.innerHeight || 800) * 0.78);
          }
          if (h > 60) { box.style.minHeight = Math.round(h) + 'px'; recenter(); }
        }
        posterOk = true; check();
      };
      probe.onerror = function () { posterOk = true; check(); };
      probe.src = poster;
    } else {
      /* 没封面的：至少等 metadata 到手，尺寸和控件才站得住 */
      posterOk = v.readyState >= 1;
      v.addEventListener('loadedmetadata', function () { posterOk = true; frameOk = v.videoWidth > 0; recenter(); check(); });
    }

    v.addEventListener('loadeddata', function () { if (v.videoWidth > 0) frameOk = true; check(); });
    v.addEventListener('canplay', function () { if (v.videoWidth > 0) frameOk = true; check(); });
    v.addEventListener('playing', function () { if (v.videoWidth > 0) frameOk = true; check(); });
    v.addEventListener('error', function () { if (!settled) { settled = true; fail(v, box); } });

    /* 自动播放的视频自己推一把：手机端 border 里被拦了自动播放时，
       光等首帧会永远等不到，占位就一直挂着“视频加载中”，人还得点一下才动。 */
    function kick() {
      if (settled || !autoplay || v.readyState >= 2) return;
      try {
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
    setTimeout(kick, 900);
    setTimeout(kick, 2200);

    check();

    /* 自动播放被系统拦下（省电模式 / 后台标签 / 数据保护）：
       只要尺寸和封面都已就绪，就别再卡着占位，四点五秒放出来，
       让人看见封面和控制条自己点一下；尺寸都没到就继续等，露个空壳更难看。 */
    if (autoplay) {
      setTimeout(function () {
        if (settled || !frameOk) return;
        settled = true;
        finish(v, box);
        try { var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      }, 4500);
    }

    /* 其余情况：小字先改口说清楚在等；二十秒后还没齐就认命放出来，别整块永远空着 */
    setTimeout(function () {
      if (settled) return;
      var t = box.querySelector('.pt-iph-tip');
      if (t) t.innerHTML = '<i></i>' + SLOW;
      setTimeout(function () {
        if (settled) return;
        settled = true;
        finish(v, box);
      }, 20000);
    }, 20000);
  }

  function init(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var list = scope.querySelectorAll(SEL);
    for (var i = 0; i < list.length; i++) {
      if (usable(list[i])) watch(list[i], null, false);
    }
    var vids = scope.querySelectorAll('.content video, .post video, .diary-post video');
    for (var j = 0; j < vids.length; j++) watchVideo(vids[j]);
  }

  function boot() {
    init(document);
    /* 脚本已经接手，样式兜底那套整体撤掉 */
    document.documentElement.classList.add('pt-img-on');
    /* 相册、懒加载、实况照片替换是后插进来的，隔几拍再看一眼 */
    [300, 900, 1800].forEach(function (d) { setTimeout(function () { init(document); }, d); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  document.addEventListener('pt:navigated', function () { setTimeout(function () { init(document); }, 30); });

  window.ptImgInit = init;
})();
