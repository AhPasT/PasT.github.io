/* 首页「感谢相逢」点一下就开密码层 → 树洞。
   全部走 document 级委托，元素随软跳转被换掉也不会掉绑定。 */
(function () {
  var PASS = '0394';
  var buf = '';

  function box() { return document.getElementById('pt-secret'); }
  function pad() { return document.getElementById('ps-pad'); }
  function dots() { return [].slice.call(document.querySelectorAll('#ps-dots i')); }

  /* 首页这一门也算进管理台那本门的账：看过一次、进来一次，都记成同一批事件，
     只是页面记成 /，好和日记末的那道门分开看。 */
  function vid() {
    try {
      var v = localStorage.getItem('gx-door-vid');
      if (!v) {
        v = 'd' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
        localStorage.setItem('gx-door-vid', v);
      }
      return v;
    } catch (e) { return ''; }
  }
  function logDoor(kind) {
    try {
      var body = {
        id: vid(), e: kind, t: Date.now(), p: '/',
        w: window.innerWidth || 0,
        u: (navigator.userAgent || '').slice(0, 140)
      };
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/door-log', new Blob([JSON.stringify(body)], { type: 'application/json' }));
      } else {
        fetch('/api/door-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true });
      }
    } catch (e) {}
  }

  function paint() {
    dots().forEach(function (d, i) { d.classList.toggle('on', i < buf.length); });
  }
  function openBox() {
    var b = box(); if (!b) return;
    buf = ''; paint();
    b.classList.add('on');
    b.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    logDoor('open');
  }
  function closeBox() {
    var b = box(); if (!b) return;
    b.classList.remove('on');
    b.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    buf = ''; paint();
  }
  function wrong() {
    var b = box(); if (!b) return;
    b.classList.add('shake');
    setTimeout(function () { b.classList.remove('shake'); }, 320);
    buf = ''; paint();
  }
  function pass() {
    try { sessionStorage.setItem('pt-shudong-ok', '1'); } catch (e) {}
    logDoor('enter');
    document.body.style.overflow = '';
    location.href = '/shudong/';
  }

  function hit(k) {
    if (k === 'back') { buf = buf.slice(0, -1); paint(); return; }
    if (k === 'ok') { buf === PASS ? pass() : wrong(); return; }
    if (buf.length >= 4) return;
    buf += k; paint();
    if (buf.length === 4) setTimeout(function () { buf === PASS ? pass() : wrong(); }, 140);
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    if (t.closest('#pt-thanks')) { e.preventDefault(); openBox(); return; }
    if (t.closest('#ps-close')) { closeBox(); return; }

    var b = box();
    if (!b || !b.classList.contains('on')) return;

    var key = t.closest('[data-k]');
    if (key && b.contains(key)) { hit(key.getAttribute('data-k')); return; }

    /* 点层本身（黑底）也收起 */
    if (t === b) closeBox();
  }, true);

  document.addEventListener('keydown', function (e) {
    var b = box();
    if (!b || !b.classList.contains('on')) return;
    if (/^\d$/.test(e.key)) { hit(e.key); }
    else if (e.key === 'Backspace') { buf = buf.slice(0, -1); paint(); }
    else if (e.key === 'Enter') { buf === PASS ? pass() : wrong(); }
    else if (e.key === 'Escape') { closeBox(); }
  });

  /* 从树洞或别的页面回来：把残留的遮罩与滚动锁清掉 */
  window.addEventListener('pageshow', function () { closeBox(); });
  window.addEventListener('pagehide', function () { document.body.style.overflow = ''; });
})();
