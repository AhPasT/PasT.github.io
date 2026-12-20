/* 首页「感谢相逢」点一下就开密码层 → 树洞。
   用事件委托挂在 document 上，页面从 bfcache 回来或局部重绘都不会掉绑。 */
(function () {
  var PASS = '0394';
  var buf = '';
  var dots = [].slice.call(document.querySelectorAll('#ps-dots i'));
  var pad = document.getElementById('ps-pad');
  var closeEl = document.getElementById('ps-close');

  function box() { return document.getElementById('pt-secret'); }

  function paint() {
    dots.forEach(function (d, i) { d.classList.toggle('on', i < buf.length); });
  }
  function openBox() {
    var b = box(); if (!b) return;
    buf = ''; paint();
    b.classList.add('on');
    b.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeBox() {
    var b = box(); if (!b) return;
    b.classList.remove('on');
    b.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    buf = ''; paint();
  }
  function wrong() {
    var b = box();
    b.classList.add('shake');
    setTimeout(function () { b.classList.remove('shake'); }, 320);
    buf = ''; paint();
  }
  function pass() {
    try { sessionStorage.setItem('pt-shudong-ok', '1'); } catch (e) {}
    document.body.style.overflow = '';
    location.href = '/shudong/';
  }

  /* 委托：点一下「感谢相逢」即开 */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#pt-thanks') : null;
    if (t) { e.preventDefault(); openBox(); return; }
    var b = box();
    if (b && e.target === b) closeBox();
  }, true);

  document.addEventListener('click', function (e) {
    if (!pad || !pad.contains(e.target)) return;
    var b = e.target.closest('button');
    if (!b) return;
    var k = b.getAttribute('data-k');
    if (k === 'back') { buf = buf.slice(0, -1); paint(); return; }
    if (k === 'ok') { buf === PASS ? pass() : wrong(); return; }
    if (buf.length >= 4) return;
    buf += k; paint();
    if (buf.length === 4) setTimeout(function () { buf === PASS ? pass() : wrong(); }, 140);
  });

  document.addEventListener('keydown', function (e) {
    var b = box();
    if (!b || !b.classList.contains('on')) return;
    if (/^\d$/.test(e.key)) {
      var btn = pad && pad.querySelector('[data-k="' + e.key + '"]');
      if (btn) btn.click();
    } else if (e.key === 'Backspace') {
      buf = buf.slice(0, -1); paint();
    } else if (e.key === 'Enter') {
      buf === PASS ? pass() : wrong();
    } else if (e.key === 'Escape') {
      closeBox();
    }
  });

  if (closeEl) closeEl.addEventListener('click', closeBox);

  /* 从树洞或别的页面回来：把残留的遮罩与滚动锁清掉 */
  function reset() { closeBox(); }
  window.addEventListener('pageshow', function (e) { if (e.persisted) reset(); else reset(); });
  window.addEventListener('pagehide', function () { document.body.style.overflow = ''; });
})();
