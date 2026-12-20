/* PasT. 评论 / 树洞 —— 自建接口（Worker + D1），不再依赖第三方 */
(function () {
  var API = '/c';
  var MO = window.Intl && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat('zh-CN', { numeric: 'auto' }) : null;

  function rel(ts) {
    var d = Math.round((ts - Date.now()) / 1000);
    var a = Math.abs(d);
    if (a < 60) return '刚刚';
    if (a < 3600) return MO ? MO.format(Math.round(d / 60), 'minute') : Math.round(a / 60) + ' 分钟前';
    if (a < 86400) return MO ? MO.format(Math.round(d / 3600), 'hour') : Math.round(a / 3600) + ' 小时前';
    if (a < 2592000) return MO ? MO.format(Math.round(d / 86400), 'day') : Math.round(a / 86400) + ' 天前';
    var dt = new Date(ts);
    return (dt.getMonth() + 1) + ' 月 ' + dt.getDate() + ' 日';
  }

  var EMO = { bow: '🙇', smile: '🙂', cry: '😢', heart: '❤', thumbsup: '👍', thinking: '🤔', sweat: '😅', laugh: '😄', angry: '😠', ok: '👌', flower: '🌸', eyes: '👀' };
  function emojify(s) {
    return String(s || '').replace(/:([a-z0-9_+-]{2,20}):/gi, function (m, k) {
      return EMO[String(k).toLowerCase()] || m;
    });
  }
  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  function pathOf(root) {
    var p = root.getAttribute('data-path');
    if (p) return p;
    return location.pathname.replace(/index\.html$/, '');
  }

  function mount(root) {
    var mode = root.getAttribute('data-mode') || 'post';
    var path = pathOf(root);
    var state = { items: [], last: 0, busy: false };

    /* 聊天区外面还有一层滚动容器，滚要滚那一层 */
    function scrollBox() {
      /* 树洞：滚的是列表自己，不在祖先上 */
      if (mode === 'chat') {
        var self = root.querySelector('.ptc-list');
        if (self) return self;
      }
      var p = root.parentElement;
      while (p && p !== document.body) {
        var cs = getComputedStyle(p);
        if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 4) return p;
        p = p.parentElement;
      }
      return root;
    }
    function nearBottom() {
      var b = scrollBox();
      return b.scrollHeight - b.scrollTop - b.clientHeight < 160;
    }
    function toBottom() {
      var b = scrollBox();
      b.scrollTop = b.scrollHeight;
    }
    // 字体与换行回流会在落位后再长一截，补几次，确保最后一条露出来
    function toBottomSoon() {
      toBottom();
      requestAnimationFrame(toBottom);
      setTimeout(toBottom, 120);
      setTimeout(toBottom, 420);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { toBottom(); }).catch(function () {});
      }
    }

    var head = el('div', 'ptc-head');
    var title = el('span', 'ptc-title', mode === 'chat' ? '' : '评论');
    var num = el('span', 'ptc-num', '');
    head.appendChild(title); head.appendChild(num);

    var list = el('div', 'ptc-list');
    var emptyBase = mode === 'chat' ? '还没人开口。' : '还没有人说话。';
    var empty = el('div', 'ptc-empty', emptyBase);
    var tip = el('div', 'ptc-tip', '');

    var form = el('form', 'ptc-form');
    var who = el('input', 'ptc-nick');
    who.type = 'text'; who.maxLength = 20; who.placeholder = '怎么称呼'; who.autocomplete = 'off';
    who.setAttribute('aria-label', '昵称');
    if (mode === 'chat') {
      who.placeholder = '留个称呼。不填就是无名之人';
      try { var saved = localStorage.getItem('pt-nick'); if (saved) who.value = saved; } catch (e) {}
      who.addEventListener('input', function () {
        try { localStorage.setItem('pt-nick', (who.value || '').trim()); } catch (e) {}
      });
    }
    var body = el('textarea', 'ptc-body');
    body.rows = mode === 'chat' ? 2 : 3;
    body.placeholder = mode === 'chat' ? '说一句。写下来，就算丢掉了。' : '说点什么。可以短。';
    body.maxLength = 1200;
    var bar = el('div', 'ptc-bar');
    var hint = el('span', 'ptc-hint', '');
    var btn = el('button', 'ptc-send', '发 出');
    btn.type = 'submit';
    bar.appendChild(hint); bar.appendChild(btn);
    var hp = el('input', 'ptc-hp'); hp.type = 'text'; hp.tabIndex = -1; hp.autocomplete = 'off';

    form.appendChild(who);
    form.appendChild(body);
    form.appendChild(bar);
    form.appendChild(hp);

    /* 顺序：抬头 → 留言 → 空态 → 写的地方（跟预览一致） */
    if (mode !== 'chat') root.appendChild(head);
    root.appendChild(list);
    root.appendChild(empty);
    if (mode !== 'chat') root.appendChild(tip);
    root.appendChild(form);

    function renderItem(it) {
      var card = el('article', 'ptc-item');
      card.setAttribute('data-id', it.id);
      var h = el('div', 'ptc-meta');
      h.appendChild(el('span', 'ptc-who', it.nick || '匿名读者'));
      var t = el('time', 'ptc-time', rel(it.created_at));
      t.dateTime = new Date(it.created_at).toISOString();
      h.appendChild(t);
      var say = el('button', 'ptc-reply', '回应');
      say.type = 'button';
      say.addEventListener('click', function () {
        body.value = '@' + (it.nick || '匿名读者') + ' ';
        body.focus();
        try { body.setSelectionRange(body.value.length, body.value.length); } catch (e) {}
      });
      h.appendChild(say);
      card.appendChild(h);
      var txt = el('div', 'ptc-text');
      txt.innerHTML = emojify(it.body);
      card.appendChild(txt);
      return card;
    }

    function paint(items, count) {
      state.items = items.slice();
      var stick = mode === 'chat' ? nearBottom() : false;
      list.innerHTML = '';
      if (mode === 'chat') {
        items.slice().reverse().forEach(function (it) { list.appendChild(renderItem(it)); });
      } else {
        items.forEach(function (it) { list.appendChild(renderItem(it)); });
      }
      var n = typeof count === 'number' ? count : items.length;
      num.textContent = n ? n + (mode === 'chat' ? '' : ' 条') : '';
      empty.style.display = items.length ? 'none' : 'block';
      if (!items.length && !empty.onclick) empty.textContent = emptyBase;
      if (mode === 'chat' && stick) setTimeout(toBottomSoon, 30);
    }

    function load(quiet) {
      if (!quiet) { empty.textContent = '正在把话取回来…'; empty.style.display = 'block'; }
      return fetch(API + '/list?path=' + encodeURIComponent(path) + '&limit=50', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) throw new Error(d.err || '读取失败');
          paint(d.items || [], d.count);
          state.last = Date.now();
        })
        .catch(function (e) {
          empty.style.display = 'block';
          empty.textContent = '话没取回来（' + (e.message || '网络') + '），点这里再试一次';
          empty.onclick = function () { empty.onclick = null; load(); };
        });
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (state.busy) return;
      var text = (body.value || '').trim();
      if (!text) { hint.textContent = '写一句再发'; body.focus(); return; }
      state.busy = true; btn.disabled = true; hint.textContent = '正在送出去…';
      fetch(API + '/add', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: path, nick: (who.value || '').trim(), body: text, hp: hp.value })
      }).then(function (r) { return r.json(); }).then(function (d) {
        state.busy = false; btn.disabled = false;
        if (!d.ok) { hint.textContent = d.err || '没发出去'; return; }
        body.value = ''; hint.textContent = '';
        var item = d.item;
        if (mode === 'chat') {
          state.items.unshift(item);
          paint(state.items, d.count);
          toBottomSoon();
        } else {
          var card = renderItem(item);
          list.insertBefore(card, list.firstChild);
          state.items.unshift(item);
          empty.style.display = 'none';
          num.textContent = d.count + ' 条';
          if (location.hash !== '#ptc') history.replaceState(null, '', location.pathname + location.search + '#ptc');
        }
      }).catch(function (e) {
        state.busy = false; btn.disabled = false;
        hint.textContent = '没发出去（' + (e.message || '网络') + '）';
      });
    });

    load();

    if (mode === 'chat') {
      setInterval(function () {
        if (document.hidden) return;
        fetch(API + '/count?path=' + encodeURIComponent(path), { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (d) { if (d.ok && d.count !== state.items.length) load(true); })
          .catch(function () {});
      }, 12000);
    }
  }

  function boot() {
    var roots = document.querySelectorAll('[data-ptc]');
    for (var i = 0; i < roots.length; i++) {
      if (!roots[i].__ptc) { roots[i].__ptc = true; mount(roots[i]); }
    }
  }
  window.__ptcBoot = boot;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('pageshow', function (e) { if (e.persisted) boot(); });

  /* 站内换页走的是软跳转：只换主体 innerHTML，外部脚本不会重跑，
     所以这里盯着 DOM 变化补挂，否则从首页点进文章就没有评论区 */
  document.addEventListener('pt:navigated', function () { setTimeout(boot, 0); });
  window.addEventListener('popstate', function () { setTimeout(boot, 80); });
  if (window.MutationObserver) {
    var mt = null;
    new MutationObserver(function () {
      clearTimeout(mt);
      mt = setTimeout(boot, 60);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();



