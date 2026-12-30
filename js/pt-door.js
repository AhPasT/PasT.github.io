/* 篇末「感谢，亦感念」上的一扇门。
   点这四个字 → 时间锁；轴上的刻度能拖，拖到二〇二七、停一下，门就开，
   后面是留言板。全部走 document 级委托，站内软跳转换了主体也不会掉绑定。 */
(function () {
  var MSG = 'gx-door-40-msgs';
  /* 门定的时间：2026-12-30 22:00 → 2027-01-01 00:00（北京时间，用 UTC 算） */
  var T0 = Date.UTC(2026, 11, 30, 14, 0);
  var T1 = Date.UTC(2026, 11, 31, 16, 0);
  var p = 0, grab = false, opened = false, st1 = 0, st2 = 0, st3 = 0, st4 = 0, st5 = 0, st6 = 0;
  /* 解开之后的三拍：先把锁上的东西清空（T_CLEAR），
     第一句落一会儿（T_STAY1），退下去换第二句（T_STAY2），再穿过去到板子。 */
  var T_CLEAR = 430, T_STAY1 = 1900, T_STAY2 = 1800;

  function q(sel) { return document.querySelector('#gxDoor ' + sel); }
  function box() { return document.getElementById('gxDoor'); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmt(ts) {
    var d = new Date(ts + 8 * 3600 * 1000);
    return d.getUTCFullYear() + ' · ' + pad(d.getUTCMonth() + 1) + ' · ' + pad(d.getUTCDate()) +
      ' · ' + pad(d.getUTCHours()) + 'h';
  }
  function rel(ts) {
    var s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return '刚刚';
    if (s < 3600) return Math.round(s / 60) + ' 分钟前';
    if (s < 86400) return Math.round(s / 3600) + ' 小时前';
    if (s < 86400 * 30) return Math.round(s / 86400) + ' 天前';
    var d = new Date(ts);
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  }

  /* ---------- 刻度 ---------- */
  function paint() {
    var knob = q('[data-knob]'), rd = q('[data-read]'), qq = q('[data-q]'), ax = q('[data-axis]');
    if (knob) knob.style.left = (p * 100).toFixed(3) + '%';
    if (rd) rd.textContent = fmt(T0 + (T1 - T0) * p);
    if (qq) qq.style.setProperty('--p', (p * 100).toFixed(2));
    if (ax) ax.setAttribute('aria-valuenow', Math.round(p * 100));
    /* 走过的这一段线亮起来：靠一个 --p 变量交给 CSS 去切渐变的断点 */
    if (ax) ax.style.setProperty('--p', (p * 100).toFixed(2));
    /* 十二个月：滑过哪个月，那个月的数字就亮起来 */
    var mo = document.querySelectorAll('#gxDoor .gx-door-mo'), m = p * 12;
    for (var i = 0; i < mo.length; i++) {
      var k = i + 1;
      mo[i].style.opacity = m >= k ? '1' : (m >= k - 0.85 ? '.4' : '0');
    }
    var b = box();
    if (b) b.classList.toggle('near', p > 0.72);
    /* 一口气拉到底就开，中间不许松手 */
    if (p >= 0.995 && !opened) unlock();
  }
  function setP(v) {
    var n = Math.max(0, Math.min(1, v));
    p = n;
    paint();
  }
  /* 没拉到底就松手：轴抖一下，滑块退回起点，月份暗回去，手机跟着震一下 */
  function retreat() {
    var ax = q('[data-axis]');
    if (ax) {
      ax.classList.add('shake');
      setTimeout(function () { if (ax) ax.classList.remove('shake'); }, 380);
    }
    setP(0);
    try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) {}
  }

  /* ---------- 开 / 关 ---------- */
  /* 解开：锁上的一切先退干净，两句话分两次单独落在屏中央（第二句是留给读者的那个动作），
     最后整块散开穿过去，后面才是留言板。 */
  function unlock() {
    if (opened) return;
    opened = true;
    var b = box(); if (!b) return;
    clearTimeout(st1); clearTimeout(st2); clearTimeout(st3);
    b.classList.remove('via', 'via2', 'through', 'instant');
    b.classList.add('unlock');
    /* 这里不记"已经进来过"：下一次再点门，还是得把这一年重新拖一遍 */
    logDoor('enter');
    loadMsg();
    st1 = setTimeout(function () { var x = box(); if (x) x.classList.add('via'); }, T_CLEAR);
    st2 = setTimeout(function () { var x = box(); if (x) x.classList.add('via2'); }, T_CLEAR + T_STAY1);
    st3 = setTimeout(function () { var x = box(); if (x) x.classList.add('through'); }, T_CLEAR + T_STAY1 + T_STAY2);
  }
  /* 本会话已经解开过：不再重播，直接落到板子 */
  function straight() {
    var b = box(); if (!b) return;
    var sw = q('[data-sweep]');
    if (sw) { sw.classList.remove('run', 'gone'); sw.style.width = '0px'; }
    var en0 = document.querySelector('.gx-end');
    if (en0) en0.classList.remove('sweeped', 'lifted');
    opened = true;
    clearTimeout(st1); clearTimeout(st2); clearTimeout(st3);
    b.classList.remove('unlock', 'via', 'via2');
    b.classList.add('show', 'built', 'instant', 'through', 'grown');
    loadMsg();
  }
  function hoist() {
    /* 门是 fixed 的，但 .content 那一串祖先里有 z-index 的层叠上下文，
       留在里面会被顶栏压住；直接挂到 body 下，才盖得住整屏。 */
    var b = box(); if (!b) return;
    if (b.parentElement !== document.body) document.body.appendChild(b);
  }
  /* 进入的那条线：入口是一支朝右的箭头，所以线也从箭头杆的左端起步、接着往右划出去，
     颜色由墨转朱；接着还是这条线，自己抬到屏幕正中、收成那根时间轴。
     方向跟箭头一致，线是箭头顺着指的方向飞出去，不是倒着往回划。
     轴不在原地重新剪开长一遍——线本身就是轴的前身，所以中间没有断点。 */
  function sweep() {
    var sw = q('[data-sweep]');
    if (!sw) return;
    var endp = document.querySelector('.gx-end');
    if (endp) endp.classList.remove('lifted');
    if (endp) endp.classList.add('sweeped');   /* 句让位给线 */
    var dot = document.querySelector('.gx-end .gx-end-dot');
    var r = dot ? dot.getBoundingClientRect() : null;
    var ax = q('[data-axis]');
    var ar = ax ? ax.getBoundingClientRect() : null;   /* 轴最后落在哪儿，先量出来 */
    sw.classList.remove('run', 'gone', 'cool');
    sw.style.transition = 'none';
    sw.style.width = '0px';
    if (!r || !r.width) return;
    var vw = window.innerWidth || 800;
    sw.style.top = (r.top + r.height / 2 - 0.5) + 'px';
    sw.style.left = r.left + 'px';   /* 线左端压在箭头杆的起点上，线从这一头接着往右长 */
    void sw.offsetWidth;                        /* 先把 0 落地，过渡才画得出来 */
    sw.style.transition = '';
    void sw.offsetWidth;
    sw.classList.add('run');
    /* 线往右划，一直划到轴最终右端的位置为止——这样箭头的头正好落在轴的右端，
       下一拍轴只要从这一端往左铺开就行，不会先冲过头再缩回来。 */
    var w1 = Math.max(120, (ar && ar.width ? ar.right : vw - 24) - r.left);
    requestAnimationFrame(function () { sw.style.width = w1 + 'px'; });
    if (ar && ar.width) {
      setTimeout(function () {
        var vw2 = window.innerWidth || vw;
        if (endp) endp.classList.add('lifted');   /* 原地那头把光交给线上的这一头 */
        sw.style.transition = 'width .5s cubic-bezier(.34,0,.2,1), top .54s cubic-bezier(.34,0,.2,1), left .5s cubic-bezier(.34,0,.2,1), background .46s ease, opacity .3s ease';
        sw.style.top = (ar.top + ar.height / 2 - 0.5) + 'px';
        sw.style.left = ar.left + 'px';
        sw.style.width = ar.width + 'px';
        /* 飞过去的这一段自己就是轴的前身。等它冷成刻度尺的灰，再收掉——
           轴一显影，它立刻退场，不在轴上叠一根更亮的 1.5px 旧线。 */
        setTimeout(function () {
          sw.classList.add('cool');
          setTimeout(function () { sw.classList.add('gone'); }, 560);
        }, 640);
      }, 520);
    }
  }
  function openDoor(skip) {
    var b = box(); if (!b) return;
    hoist();
    b.classList.add('on');
    b.setAttribute('aria-hidden', 'false');
    document.body.classList.add('gx-door-on');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    /* 谁把这道门点开了：一次会话记一次，别刷屏 */
    try {
      if (sessionStorage.getItem('gx-door-cnt') !== '1') {
        sessionStorage.setItem('gx-door-cnt', '1');
        logDoor('open');
      }
    } catch (e) { logDoor('open'); }
    clearTimeout(st4); clearTimeout(st5);
    if (skip) { straight(); }
    else {
      b.classList.remove('unlock', 'via', 'via2', 'through', 'instant', 'near', 'grab', 'show', 'built', 'grown');
      opened = false; setP(0);
      sweep();
      /* 雾等到线抬到正中、铺好之后才起；年份和轴跟着雾后面一点点显影，
         全程只有那一条线在动，没有第二根东西冒出来。 */
      st4 = setTimeout(function () { var x = box(); if (x) x.classList.add('show'); }, 1020);
      st5 = setTimeout(function () { var x = box(); if (x) x.classList.add('built'); }, 1260);
      /* 轴长开那一下是用 clip-path 裁出来的，会把滑块左右各裁掉半粒；
         长完就摘掉裁剪，滑块才是完整的一颗。 */
      st6 = setTimeout(function () { var x = box(); if (x) x.classList.add('grown'); }, 1800);
    }
  }
  function closeDoor() {
    var b = box(); if (!b) return;
    b.classList.remove('on', 'show', 'built', 'grown');
    b.classList.remove('near', 'grab', 'unlock', 'via', 'via2', 'through', 'instant');
    b.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('gx-door-on');
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    clearTimeout(st1); clearTimeout(st2); clearTimeout(st3);
    clearTimeout(st4); clearTimeout(st5); clearTimeout(st6);
    var sw = q('[data-sweep]');
    /* cool 也要摘：灰底和头上那粒点的 opacity:0 会留在元素上，
       不摘的话第二次进门，飞出去的那根线是灰的、还不带点。 */
    if (sw) { sw.classList.remove('run', 'gone', 'cool'); sw.style.width = '0px'; }
    var endp = document.querySelector('.gx-end');
    if (endp) endp.classList.remove('sweeped', 'lifted');
    opened = false;
  }

  /* ---------- 记录：谁看过这道门、谁进来了 ---------- */
  var VID = 'gx-door-vid';
  function vid() {
    try {
      var v = localStorage.getItem(VID);
      if (!v) {
        v = 'd' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
        localStorage.setItem(VID, v);
      }
      return v;
    } catch (e) { return ''; }
  }
  function logDoor(kind, extra) {
    var rec = { id: vid(), e: kind, t: Date.now(), p: location.pathname };
    try {
      var a = JSON.parse(localStorage.getItem('gx-door-log') || '[]');
      a.push(rec);
      localStorage.setItem('gx-door-log', JSON.stringify(a.slice(-200)));
    } catch (e) {}
    try {
      var body = {
        id: rec.id, e: kind, t: rec.t, p: rec.p,
        w: window.innerWidth || 0,
        u: (navigator.userAgent || '').slice(0, 140)
      };
      if (extra) { body.n = extra.n || ''; body.m = extra.m || ''; }
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/door-log', new Blob([JSON.stringify(body)], { type: 'application/json' }));
      } else {
        fetch('/api/door-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true });
      }
    } catch (e) {}
  }
  function loadTally() {
    /* 这些数字不再挂在留言板里：留言板只留留言本身，
       看过多少人、进来多少人、留过几句话，全在管理台 /door-admin 看。 */
  }

  /* ---------- 留言 ---------- */
  /* 别人的话不在 localStorage 里，得从服务端念回来；本机那几笔只做即时回显。 */
  var msgs = null;
  function readMsg() {
    try { return JSON.parse(localStorage.getItem(MSG) || '[]') || []; } catch (e) { return []; }
  }
  function writeMsg(a) {
    try { localStorage.setItem(MSG, JSON.stringify(a.slice(-60))); return true; } catch (e) { return false; }
  }
  function keyOf(m) { return (m.m || m.c || '') + '|' + Math.round((Number(m.t) || 0) / 60000); }
  function listOf() {
    if (msgs && msgs.length) return msgs;
    var local = readMsg().map(function (x) { return { n: x.n, m: x.c, t: x.t }; });
    return local;
  }
  function pullMsg(done) {
    fetch('/api/door-log?words=1', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (a) {
        if (!Array.isArray(a)) return;
        var seen = {}, out = [];
        a.concat(readMsg().map(function (x) { return { n: x.n, m: x.c, t: x.t }; }))
          .sort(function (x, y) { return (x.t || 0) - (y.t || 0); })
          .forEach(function (m) {
            if (!m || !(m.m || '').trim()) return;
            var k = keyOf(m);
            if (seen[k]) return;
            seen[k] = 1; out.push(m);
          });
        msgs = out.slice(-120);
        if (done) done();
      })
      .catch(function () {});
  }
  function drawMsg() {
    var ul = q('[data-list]'); if (!ul) return;
    var a = listOf();
    while (ul.firstChild) ul.removeChild(ul.firstChild);
    if (!a.length) {
      var e = document.createElement('li');
      e.className = 'gx-door-empty';
      e.textContent = '还没有人丢过东西。';
      ul.appendChild(e);
      return;
    }
    a.slice().reverse().forEach(function (m) {
      var li = document.createElement('li');
      var h = document.createElement('p'); h.className = 'gx-door-mt';
      var b = document.createElement('b'); b.textContent = m.n || '无名';
      var s = document.createElement('span'); s.textContent = rel(m.t || Date.now());
      h.appendChild(b); h.appendChild(s);
      var c = document.createElement('p'); c.className = 'gx-door-mc'; c.textContent = m.m || m.c || '';
      li.appendChild(h); li.appendChild(c);
      ul.appendChild(li);
    });
  }
  function loadMsg() {
    drawMsg();
    pullMsg(function () { drawMsg(); });
  }

  function send() {
    var ta = q('[data-text]'), nm = q('[data-name]'), hint = q('[data-hint]');
    if (!ta) return;
    var c = (ta.value || '').trim();
    if (!c) { if (hint) hint.textContent = '空的'; ta.focus(); return; }
    var n = ((nm && nm.value) || '').trim().slice(0, 12);
    var a = readMsg();
    a.push({ n: n, c: c.slice(0, 200), t: Date.now() });
    if (!writeMsg(a)) { if (hint) hint.textContent = '这台设备存不下'; return; }
    ta.value = '';
    if (hint) hint.textContent = '丢下了';
    /* 一句话要真的丢到门那边去，不只是搁在这台手机里 */
    logDoor('word', { n: n, m: c.slice(0, 200) });
    if (!msgs) msgs = [];
    msgs.push({ n: n, m: c.slice(0, 200), t: Date.now() });
    drawMsg();
    var ul = q('[data-list]'); if (ul) ul.scrollTop = ul.scrollHeight;
    setTimeout(function () { if (hint) hint.textContent = ''; }, 1600);
    pullMsg(function () { drawMsg(); });
  }

  /* ---------- 事件 ---------- */
  /* 门露在外面，点一下就开。门里的机关——拖到尽头、停一停——不写任何说明。 */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;

    if (t.closest('.gx-end')) { e.preventDefault(); openDoor(); return; }
    var b = box(); if (!b || !b.classList.contains('on')) return;

    if (t.closest('[data-shut]')) { if (grab) return; closeDoor(); return; }
    if (t.closest('[data-send]')) { send(); return; }
  }, true);

  document.addEventListener('keydown', function (e) {
    var b = box(); if (!b || !b.classList.contains('on')) return;
    if (e.key === 'Escape') { closeDoor(); return; }
    var ax = q('[data-axis]');
    if (!ax || !ax.contains(document.activeElement)) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setP(p - 0.02); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setP(p + 0.02); }
    else if (e.key === 'Home') { e.preventDefault(); setP(0); }
    else if (e.key === 'End') { e.preventDefault(); setP(1); }
  });

  /* 拖动：轴上任一点直接跳，按住拖到底；手机上 touch-action 关掉 */
  function pos(e) {
    var ax = q('[data-axis]'); if (!ax) return 0;
    var r = ax.getBoundingClientRect();
    if (!r.width) return 0;
    return (e.clientX - r.left) / r.width;
  }
  document.addEventListener('pointerdown', function (e) {
    var b = box(); if (!b || !b.classList.contains('on') || opened) return;
    var ax = q('[data-axis]'); if (!ax) return;
    /* 命中区比那根线宽一点：手指压在轴上下 16px、左右 20px 里，都算按住了刻度，
       免得按偏一点就变成"没抓住"，手一横滑去触发浏览器的返回手势。 */
    var r = ax.getBoundingClientRect(), hit = false;
    hit = (e.clientX >= r.left - 20 && e.clientX <= r.right + 20 &&
           e.clientY >= r.top - 16 && e.clientY <= r.bottom + 16);
    if (!ax.contains(e.target) && !hit) return;
    grab = true;
    b.classList.add('grab');
    try { ax.setPointerCapture(e.pointerId); } catch (er) {}
    setP(pos(e));
    e.preventDefault();
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!grab || opened) return;
    setP(pos(e));
  });
  /* 松手：没拉到底就是没到，抖一下退回起点，不许半路就地开门 */
  function release() {
    if (!grab) return;
    grab = false;
    var b = box();
    if (b) b.classList.remove('grab');
    if (b && b.classList.contains('on') && !opened && p < 0.995) retreat();
  }
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);

  /* 换页 / 回退：遮罩与滚动锁不许留下来 */
  document.addEventListener('pt:navigated', function () {
    closeDoor();
    /* 换页后新页面自带一份 #gxDoor；body 下那份是上一页遗留的，清掉，别越攒越多 */
    var stray = [].slice.call(document.body.children).filter(function (n) { return n.id === 'gxDoor'; });
    var fresh = document.querySelector('.content #gxDoor');
    if (fresh && stray.length) stray.forEach(function (n) { if (n !== fresh) n.remove(); });
  });
  window.addEventListener('pageshow', function () { closeDoor(); });
  window.addEventListener('pagehide', function () {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  });

  /* 手机上键盘顶上来：面板往上收，别被盖住 */
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      var b = box();
      if (!b || !b.classList.contains('on')) return;
      b.classList.toggle('kb', window.visualViewport.height < window.innerHeight * 0.72);
    });
  }

  /* 不记"这一会话已经开过"：入口永远是那句带闪点的句子，每一次都得重新拖到底 */
})();
