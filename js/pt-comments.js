/* 全站唯一的 Valine 装载器。
   1) 本地 /js/valine.min.js 优先，CDN 只做兜底——以前只挂 CDN，
      国内一抽风评论区整块空白，看起来就是「评论没了，得刷新」。
   2) Valine 1.4.14 的坑：昵称少于 3 个字符直接判失败，还只把焦点
      丢进看不见的昵称框，人就觉得「点了没反应」。这里提交前补位。 */
(function () {
  var APP_ID = 'ldZ7GUJGyRY2rCvf8gpAkXvS-gzGzoHsz';
  var APP_KEY = 'CnALuVOiJH2QVfBxHPtaxo6f';
  var NICK_MIN = 3;

  var SRC = [
    '/js/valine.min.js',
    'https://fastly.jsdelivr.net/npm/valine@1.4.14/dist/Valine.min.js',
    'https://cdn.jsdelivr.net/npm/valine@1.4.14/dist/Valine.min.js',
    'https://unpkg.com/valine@1.4.14/dist/Valine.min.js'
  ];

  var started = false, booted = false;

  function js(i) {
    if (window.Valine) return boot();
    if (i >= SRC.length) return;
    var s = document.createElement('script');
    s.src = SRC[i]; s.async = true;
    s.onload = function () { window.Valine ? boot() : js(i + 1); };
    s.onerror = function () { js(i + 1); };
    document.head.appendChild(s);
  }

  function pathOf() {
    var p = location.pathname.replace(/index\.html$/, '');
    return p || '/';
  }

  function fire(el) {
    if (!el) return;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  var MAIL_RE = /^[\w.\-]+@([\w-]+\.)+[a-z]{2,}$/i;

  /* 昵称、邮箱：空或不合规就补一个能过的值，然后补事件让 Valine 同步 */
  function pad(root, name, mail) {
    if (!root) return;
    var n = root.querySelector('.vnick');
    if (n) {
      var nv = (n.value || '').trim();
      if (nv.length < NICK_MIN) { n.value = name; fire(n); }
      else if (nv !== n.value) { n.value = nv; fire(n); }
    }
    var m = root.querySelector('.vmail');
    if (m) {
      var mv = (m.value || '').trim();
      if (!MAIL_RE.test(mv)) { m.value = mail; fire(m); }
    }
  }

  function say(root, txt) {
    var sb = root.querySelector('.status-bar');
    if (!sb) return;
    sb.textContent = txt;
    sb.style.display = 'block';
    setTimeout(function () { sb.textContent = ''; sb.style.display = ''; }, 3000);
  }

  /* 点提交前先补位；内容为空就提醒一句，免得静默失败 */
  function guard(root, name, mail) {
    if (!root) return;
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.vsubmit');
      if (!b) return;
      pad(root, name, mail);
      var ta = root.querySelector('.veditor');
      if (ta && !(ta.value || '').trim()) say(root, '写一句再发');
    }, true);
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) pad(root, name, mail);
    }, true);
  }

  /* 早先调试留下的几条测试留言（含我自己的），从列表里剔掉并把计数改回去。
     只是前端不显示，数据还在 LeanCloud，要彻底删得进后台。 */
  var JUNK = ['6b276ba037090277efb97a48', '6b276af3fbd32e67653e5ae2',
              '6b276ad0fbd32e67653e5ac9', '6b276a214cfcf854657035b1',
              '6b276f4d4cfcf85465703c00', '6b276f21c7327336819d0a92',
              '6b276efc4cfcf85465703bae', '6b276ed5c7327336819d0a43',
              '6b276e43c7327336819d09a3', '6b276d879b588500879c156d',
              '6b276d549b588500879c153a', '6b27704bc7327336819d0c94',
              '6b2770364cfcf85465703d19', '6b27812bba190177fd765bd6',
              '6b2783d39b588500879c3346', '6b27831eba190177fd765e82',
              '6b2782714cfcf85465705559', '6b278269c7327336819d24aa',
              '6b2782474cfcf854657054c4', '6b2774b0ba190177fd764d21',
              '6b27749bba190177fd764d0e', '6b276e78c7327336819d09e3',
              '6b276c5237090277efb97b0c', '6b276c68bb86b3464ec9e937',
              '6b278479bb86b3464eca066e', '6b27851efbd32e67653e797d'];
  /* 我调试时打出去的句子，按原文再兜一层（同一句会重复发，id 追不过来） */
  var JUNK_TEXT = ['江边风大，早点回去', '风大，别站江边', '今晚风大', '手机端测试一条',
                   '自动刷新验证', '短句测试，能发出去吗。', '第三次尝试发出去',
                   '不署名也应该发得出去。', '不署名也要发得出去', '不署名也要能发出去。',
                   '最后一条自测', '发完是不是马上出现', '再来一次'];
  var swept = 0;
  function sweep(root) {
    if (!root) return;
    var hit = 0;
    JUNK.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.classList.contains('vcard')) { el.parentNode.removeChild(el); hit++; }
    });
    var cards = root.querySelectorAll('.vcard');
    for (var k = 0; k < cards.length; k++) {
      var c = cards[k], t = '', b = c.querySelector('.vcontent');
      if (!b) continue;
      t = (b.innerText || '').trim();
      if (JUNK_TEXT.indexOf(t) >= 0 && c.parentNode) { c.parentNode.removeChild(c); hit++; }
    }
    if (!hit) return;
    swept += hit;
    var cnt = root.querySelector('.vcount');
    if (cnt) {
      var m = (cnt.textContent || '').match(/\d+/);
      if (m) cnt.textContent = cnt.textContent.replace(m[0], Math.max(0, parseInt(m[0], 10) - hit));
    }
  }

  /* 全被藏掉之后列表是空的，只有一行「0 评论」，看着像坏了 —— 补一句空态 */
  function markEmpty(root) {
    if (!root) return;
    var cards = root.querySelectorAll('.vcard');
    var shown = 0;
    for (var i = 0; i < cards.length; i++) if (cards[i].offsetHeight > 0) shown++;
    var hint = root.querySelector('.pt-cmt-none');
    if (!shown && !hint) {
      var d = document.createElement('div');
      d.className = 'pt-cmt-none';
      d.textContent = root.id === 'pt-chat-log' ? '还没人开口。' : '还没有人说话。';
      (root.querySelector('.vcards') || root).appendChild(d);
    } else if (shown && hint && hint.parentNode) {
      hint.parentNode.removeChild(hint);
    }
  }

  /* 自己发的这一条：Valine 成功后插卡这一步在移动端会崩（1.4.14），
     所以树洞里不刷页，直接把卡片补上、清空输入框、把按钮解灰。 */
  function pushMine(root, nick, html) {
    if (!root) return;
    var plain = String(html || '').replace(/<[^>]+>/g, '').trim();
    var cards = root.querySelectorAll('.vcard .vcontent');
    for (var i = 0; i < cards.length; i++) {
      if ((cards[i].innerText || '').trim() === plain) return;
    }
    var card = document.createElement('div');
    card.className = 'vcard pt-sent';
    card.innerHTML = '<div class="vhead"><span class="vnick">' + (nick || '无名氏') +
      '</span><span class="vsys">刚刚</span></div><div class="vcontent">' + (html || '') + '</div>';
    (root.querySelector('.vcards') || root).appendChild(card);
    var ta = root.querySelector('.veditor');
    if (ta) { ta.value = ''; fire(ta); }
    var btn = root.querySelector('.vsubmit');
    if (btn) { btn.disabled = false; btn.removeAttribute('disabled'); }
    markEmpty(root);
  }
  function boot() {
    if (booted) return;
    booted = true;

    var post = document.getElementById('valine-comment');
    if (post) {
      new Valine({
        el: '#valine-comment',
        appId: APP_ID,
        appKey: APP_KEY,
        path: pathOf(),
        placeholder: 'PasT.因你而更加精彩',
        avatar: 'monsterid',
        visitor: true,
        recordIP: false,
        pageSize: 20
      });
      guard(post, '匿名读者', 'reader@ahpast.top');
      /* 树洞那套「无名氏／shudong@」会缓存到这个浏览器，文章页要换回读者身份 */
      (function () {
        var n = post.querySelector('.vnick'), m = post.querySelector('.vmail');
        if (n && /^(无名氏?|匿名)$/.test((n.value || '').trim())) { n.value = ''; fire(n); }
        if (m && /^shudong@/.test((m.value || '').trim())) { m.value = ''; fire(m); }
      })();
      new MutationObserver(function () { sweep(post); markEmpty(post); }).observe(post, { childList: true, subtree: true });
      setTimeout(function () { sweep(post); markEmpty(post); }, 1200);
    }

    /* 文章页：Valine 存成功了却不往上插卡片（1.4.14 这个版本的老毛病），
       干脆存完原地刷一次，位置照旧，人看到的就是刚发的那条。
       树洞没有 #valine-comment，也得挂上这个钩子，只是那里不刷页。 */
    if (post || document.getElementById('pt-chat-log')) {
      try {
        var P = window.AV && window.AV.Object && window.AV.Object.prototype;
        if (P && !P.__ptReload) {
          var origSave = P.save;
          P.save = function () {
            var self = this;
            return origSave.apply(this, arguments).then(function (r) {
              if (self.className === 'Comment') {
                var box = document.getElementById('pt-chat-log');
                if (box) {
                  /* 树洞：原地补卡，不刷页 */
                  setTimeout(function () { pushMine(box, self.get('nick'), self.get('comment')); }, 200);
                  return r;
                }
                try { sessionStorage.setItem('pt-back-y', String(window.scrollY || 0)); } catch (e) {}
                setTimeout(function () { location.reload(); }, 300);
              }
              return r;
            });
          };
          P.__ptReload = true;
        }
        var backY = sessionStorage.getItem('pt-back-y');
        if (backY) {
          sessionStorage.removeItem('pt-back-y');
          window.addEventListener('load', function () {
            setTimeout(function () { window.scrollTo(0, parseInt(backY, 10) || 0); }, 400);
          });
        }
      } catch (e) {}
    }

    /* 列表拉不下来时 Valine 什么都不显示，页面看着就是空的。
       这里盯一眼：5 秒还空着就自动重来一次，再不行给个能点的重试。 */
    if (post) {
      var failed = function () {
        if (post.querySelector('.pt-cmt-fail')) return;
        var d = document.createElement('div');
        d.className = 'pt-cmt-fail';
        d.innerHTML = '<span>评论没能加载出来，多半是网络断了。</span><button type="button">重新加载</button>';
        d.querySelector('button').addEventListener('click', function () {
          try { sessionStorage.removeItem('pt-cmt-retry'); } catch (e) {}
          location.reload();
        });
        post.appendChild(d);
      };
      setTimeout(function () {
        if (!post.isConnected) return;
        var ok = post.querySelectorAll('.vcard').length > 0;
        if (!ok) {
          var em = post.querySelector('.vempty');
          var cn = post.querySelector('.vcount');
          ok = (em && em.offsetHeight > 0) || (cn && cn.offsetHeight > 0);
        }
        if (ok) { try { sessionStorage.removeItem('pt-cmt-retry'); } catch (e) {} return; }
        var n = 0;
        try { n = parseInt(sessionStorage.getItem('pt-cmt-retry') || '0', 10) || 0; } catch (e) {}
        if (n < 1) {
          try { sessionStorage.setItem('pt-cmt-retry', '1'); } catch (e) {}
          location.reload();
        } else {
          failed();
        }
      }, 5000);
    }
    var chat = document.getElementById('pt-chat-log');
    if (chat) {
      new Valine({
        el: '#pt-chat-log',
        appId: APP_ID,
        appKey: APP_KEY,
        path: '/shudong',
        placeholder: '说一句，不用署名',
        avatar: 'mp',
        pageSize: 300,
        recordIP: false,
        visitor: false
      });
      document.documentElement.classList.add('pt-chat-ready');

      /* 不用署名：昵称预填够 3 个字，邮箱藏在占位里，
         人只看得见一个输入框 */
      var nick = chat.querySelector('.vnick');
      if (nick) { nick.value = '无名氏'; nick.placeholder = '怎么称呼（可留空）'; fire(nick); }
      var mail = chat.querySelector('.vmail');
      if (mail) { mail.value = 'shudong@ahpast.top'; fire(mail); }
      guard(chat, '无名氏', 'shudong@ahpast.top');
      new MutationObserver(function () { sweep(chat); markEmpty(chat); }).observe(chat, { childList: true, subtree: true });
      setTimeout(function () { sweep(chat); markEmpty(chat); }, 1200);

      var stick = function () { try { chat.scrollTop = chat.scrollHeight; } catch (e) {} };
      setTimeout(stick, 600);
      setTimeout(stick, 1800);
      new MutationObserver(function () { stick(); }).observe(chat, { childList: true, subtree: true });
      chat.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('.vbtn')) setTimeout(stick, 900);
      });
    }
  }

  /* av-min.js 也放本地并先加载：Valine 是点「提交」时才去 CDN 拉这个 SDK 的，
     拉不动就卡成「按钮灰了、消息没出去」。 */
  function loadAV(cb) {
    var ready = function () {
      /* 先把 SDK 初始化掉：Valine 只有在 AV 已 init 时才不再去 CDN 拉 av-min */
      try { if (!window.AV.applicationId) window.AV.init({ appId: APP_ID, appKey: APP_KEY }); } catch (e) {}
      cb();
    };
    if (window.AV) return ready();
    var s = document.createElement('script');
    s.src = '/js/av-min.js'; s.async = true;
    s.onload = ready; s.onerror = cb;
    document.head.appendChild(s);
  }

  function start() {
    if (started) return;
    started = true;
    loadAV(function () { js(0); });
  }

  window.ptComments = { start: start, pad: pad };

  function auto() {
    if (document.getElementById('valine-comment')) start();
    var chat = document.getElementById('pt-chat-log');
    if (chat && !chat.hasAttribute('data-lazy')) start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
  /* 从 bfcache 回来时容器可能已被清空，补一次 */
  window.addEventListener('pageshow', function (e) { if (e.persisted) { started = false; booted = false; auto(); } });
})();

