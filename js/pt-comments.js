/* 全站唯一的 Valine 装载器。
   以前 post.ejs 直接写死 unpkg，国内断一次就整块空白；这里改成多源回退，
   只有容器真的在页面上才加载，失败也不留白框。 */
(function () {
  var APP_ID = 'ldZ7GUJGyRY2rCvf8gpAkXvS-gzGzoHsz';
  var APP_KEY = 'CnALuVOiJH2QVfBxHPtaxo6f';

  var JS = [
    'https://fastly.jsdelivr.net/npm/valine@1.4.14/dist/Valine.min.js',
    'https://cdn.jsdelivr.net/npm/valine@1.4.14/dist/Valine.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/valine/1.4.14/Valine.min.js',
    'https://unpkg.com/valine@1.4.14/dist/Valine.min.js'
  ];
  var CSS = [
    'https://fastly.jsdelivr.net/npm/valine@1.4.14/dist/Valine.min.css',
    'https://cdnjs.cloudflare.com/ajax/libs/valine/1.4.14/Valine.min.css'
  ];

  var started = false, booted = false;

  function css(i) {
    if (i >= CSS.length) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = CSS[i];
    l.onerror = function () { css(i + 1); };
    document.head.appendChild(l);
  }

  function js(i) {
    if (window.Valine) return boot();
    if (i >= JS.length) return;
    var s = document.createElement('script');
    s.src = JS[i]; s.async = true;
    s.onload = function () { window.Valine ? boot() : js(i + 1); };
    s.onerror = function () { js(i + 1); };
    document.head.appendChild(s);
  }

  function pathOf() {
    var p = location.pathname.replace(/index\.html$/, '');
    return p || '/';
  }

  function boot() {
    if (booted) return;
    booted = true;

    /* 文章页评论区 */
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
    }

    /* 树洞：所有人共用 /shudong 这一条记录 */
    var chat = document.getElementById('pt-chat-log');
    if (chat) {
      new Valine({
        el: '#pt-chat-log',
        appId: APP_ID,
        appKey: APP_KEY,
        path: '/shudong',
        placeholder: '说一句，不用署名',
        avatar: 'hide',
        pageSize: 300,
        recordIP: false,
        requiredFields: [],
        meta: [],
        emoji: false,
        highlight: false,
        enableQQ: false
      });
      document.documentElement.classList.add('pt-chat-ready');
      var nick = chat.querySelector('.vnick');
      if (nick) { nick.placeholder = '怎么称呼（可留空）'; }
      var sub = chat.querySelector('.vsubmit');
      if (sub) { sub.textContent = '说'; }
      var log = chat;
      var stick = function () { try { log.scrollTop = log.scrollHeight; } catch (e) {} };
      setTimeout(stick, 600);
      setTimeout(stick, 1800);
      new MutationObserver(function () { stick(); }).observe(log, { childList: true, subtree: true });
      log.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.vbtn');
        if (b) setTimeout(stick, 900);
      });
    }
  }

  function start() {
    if (started) return;
    started = true;
    css(0);
    js(0);
  }

  window.ptComments = { start: start };

  document.addEventListener('DOMContentLoaded', function () {
    var post = document.getElementById('valine-comment');
    if (post) start();
    var chat = document.getElementById('pt-chat-log');
    if (chat && !chat.hasAttribute('data-lazy')) start();
  });
})();
