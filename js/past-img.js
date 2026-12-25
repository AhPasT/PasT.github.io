/* 图片占位与加载提示。
   图没到手：位置先占住，浮一个小方点 + 一行小字「图片载入中」。
   图到手：小字淡掉，占位撤走。
   图挂了：小字变成「图片没出来 · 点一下重试」，点一下重来。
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
  var TIP = '图片载入中';
  var FAIL = '图片没出来 · 点一下重试';

  function usable(im) {
    if (!im || im.tagName !== 'IMG') return false;
    var src = im.getAttribute('src') || '';
    if (!src || /^data:/i.test(src)) return false;
    if (im.getAttribute('width') === '1' || im.getAttribute('height') === '1') return false;
    if (/px\.gif/i.test(src)) return false;
    return true;
  }

  function boxOf(im) {
    var box = null;
    if (im.closest) box = im.closest('p, figure, .mm-fig, .mm-cell');
    if (!box) box = im.parentElement;
    if (!box || box === document.body) return null;
    return box;
  }

  function finish(im, box) {
    if (!box) return;
    im.style.aspectRatio = '';
    var tip = box.querySelector('.pt-iph-tip');
    if (tip) {
      tip.style.pointerEvents = 'none';
      setTimeout(function () { if (tip.parentNode) tip.parentNode.removeChild(tip); }, 320);
    }
    box.classList.add('pt-iph-done');
    setTimeout(function () { box.classList.remove('pt-iph', 'pt-iph-done'); }, 340);
  }

  function fail(im, box) {
    if (!box) return;
    box.classList.add('pt-iph', 'pt-iph-fail');
    var tip = box.querySelector('.pt-iph-tip');
    if (!tip) {
      tip = document.createElement('span');
      tip.className = 'pt-iph-tip';
      box.appendChild(tip);
    }
    tip.innerHTML = '<i></i>' + FAIL;
    tip.onclick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      box.classList.remove('pt-iph-fail');
      tip.innerHTML = '<i></i>' + TIP;
      tip.style.pointerEvents = 'none';
      var src = im.getAttribute('src') || '';
      im.setAttribute('src', src.split('#')[0].split('?')[0] + '?r=' + Date.now());
      watch(im, box, true);
    };
  }

  function watch(im, box, rebind) {
    if (im.getAttribute('data-pt-iph') && !rebind) return;
    im.setAttribute('data-pt-iph', '1');
    box = box || boxOf(im);
    if (!box) return;

    function ok() { finish(im, box); }
    function bad() { fail(im, box); }

    if (im.complete) {
      if (im.naturalWidth > 0) return; /* 已经在手里，不用占位 */
      bad();
      return;
    }

    box.classList.add('pt-iph');
    if (!box.querySelector('.pt-iph-tip')) {
      var tip = document.createElement('span');
      tip.className = 'pt-iph-tip';
      tip.innerHTML = '<i></i>' + TIP;
      box.appendChild(tip);
    }
    /* 宽高属性已在，但样式写的是 height:auto，个别情况下图没到手时盒子会塌掉；
       这里按属性算一次比例，保证“图还在路上”时占位就是照片该有的高度，图来了不跳 */
    var aw = parseInt(im.getAttribute('width'), 10);
    var ah = parseInt(im.getAttribute('height'), 10);
    if (aw > 1 && ah > 1) im.style.aspectRatio = aw + ' / ' + ah;
    im.addEventListener('load', ok, { once: true });
    im.addEventListener('error', bad, { once: true });

    /* 兜底：迟迟不来也不能一直空着提示，改口说清楚还在等 */
    setTimeout(function () {
      if (im.complete && im.naturalWidth > 0) return;
      var t = box.querySelector('.pt-iph-tip');
      if (t && !box.classList.contains('pt-iph-fail')) {
        t.innerHTML = '<i></i>图片还在加载';
      }
    }, 12000);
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

  /* 实况照片那种 <video poster=…> ：海报没到手之前也只留占位，不留一块黑洞 */
  function watchVideo(v) {
    if (!v || v.getAttribute('data-pt-iph')) return;
    var poster = v.getAttribute('poster');
    var src = v.getAttribute('src');
    if (!poster && !src) return;
    v.setAttribute('data-pt-iph', '1');
    var box = boxOf(v);
    if (!box) return;

    function done() { finish(v, box); }
    if (v.readyState >= 2) return;

    box.classList.add('pt-iph');
    if (!box.querySelector('.pt-iph-tip')) {
      var tip = document.createElement('span');
      tip.className = 'pt-iph-tip';
      tip.innerHTML = '<i></i>' + TIP;
      box.appendChild(tip);
    }
    v.addEventListener('loadeddata', done, { once: true });
    v.addEventListener('error', done, { once: true });
    if (poster) {
      var probe = new Image();
      probe.onload = done;
      probe.onerror = done;
      probe.src = poster;
    }
  }

  function boot() {
    init(document);
    /* 相册、懒加载图是后插进来的，隔几拍再看一眼 */
    [300, 900, 1800].forEach(function (d) { setTimeout(function () { init(document); }, d); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  document.addEventListener('pt:navigated', function () { setTimeout(function () { init(document); }, 30); });

  window.ptImgInit = init;
})();
