/* 首页「感谢相逢」连点三次 → 密码层 → 树洞。
   不做可见按钮，也不给任何提示，触发点在正文里的那四个字上。 */
(function () {
  var trigger = document.getElementById('pt-thanks');
  var box = document.getElementById('pt-secret');
  if (!trigger || !box) return;

  var PASS = '0394';
  var buf = '';
  var hits = 0;
  var timer = null;
  var dots = [].slice.call(document.querySelectorAll('#ps-dots i'));
  var pad = document.getElementById('ps-pad');
  var closeEl = document.getElementById('ps-close');

  function paint() {
    dots.forEach(function (d, i) { d.classList.toggle('on', i < buf.length); });
  }
  function openBox() {
    box.classList.add('on');
    box.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    buf = ''; paint();
  }
  function closeBox() {
    box.classList.remove('on');
    box.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    buf = ''; paint();
  }
  function wrong() {
    box.classList.add('shake');
    setTimeout(function () { box.classList.remove('shake'); }, 320);
    buf = ''; paint();
  }
  function pass() {
    try { sessionStorage.setItem('pt-shudong-ok', '1'); } catch (e) {}
    location.href = '/shudong/';
  }

  trigger.addEventListener('click', function () {
    hits++;
    clearTimeout(timer);
    timer = setTimeout(function () { hits = 0; }, 1200);
    if (hits >= 3) { hits = 0; openBox(); }
  });

  pad.addEventListener('click', function (e) {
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
    if (!box.classList.contains('on')) return;
    if (/^\d$/.test(e.key)) {
      var btn = pad.querySelector('[data-k="' + e.key + '"]');
      if (btn) btn.click();
    } else if (e.key === 'Backspace') {
      buf = buf.slice(0, -1); paint();
    } else if (e.key === 'Enter') {
      buf === PASS ? pass() : wrong();
    } else if (e.key === 'Escape') {
      closeBox();
    }
  });

  closeEl.addEventListener('click', closeBox);
  box.addEventListener('click', function (e) { if (e.target === box) closeBox(); });
})();
