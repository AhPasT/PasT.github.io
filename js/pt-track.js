/* PasT. 访客记录 —— 静默上报，不写 cookie，不动页面 */
(function () {
  try {
    var H = location.hostname;
    if (H !== 'ahpast.top' && H !== 'www.ahpast.top') return;
    if (/^\/comments-admin/.test(location.pathname)) return;

    var API = '/c/beacon';

    function uid() {
      try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
      return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }
    function keep(k, persistent) {
      try {
        var s = persistent ? window.localStorage : window.sessionStorage;
        var v = s.getItem(k);
        if (!v) { v = uid(); s.setItem(k, v); }
        return v;
      } catch (e) { return uid(); }
    }

    var vid = keep('pt_v', true);
    var sid = keep('pt_s', false);

    var gpu = '';
    function readGPU() {
      try {
        var c = document.createElement('canvas');
        var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
        if (!gl) return '';
        var dbg = gl.getExtension('WEBGL_debug_renderer_info');
        return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').slice(0, 60) : '';
      } catch (e) { return ''; }
    }

    function spec() {
      var o = {};
      var n = navigator;
      if (n.hardwareConcurrency) o.cores = n.hardwareConcurrency;
      if (n.deviceMemory) o.mem = n.deviceMemory;
      if (n.maxTouchPoints) o.touch = n.maxTouchPoints;
      if (n.platform) o.plat = String(n.platform).slice(0, 30);
      if (screen.colorDepth) o.depth = screen.colorDepth;
      try { if (n.connection) { o.net = n.connection.effectiveType || ''; if (n.connection.rtt) o.rtt = n.connection.rtt; } } catch (e) {}
      try { o.tzo = new Date().getTimezoneOffset() / -60; } catch (e) {}
      try { if (n.standalone || window.matchMedia('(display-mode: standalone)').matches) o.app = 1; } catch (e) {}
      try { if (n.userAgentData && n.userAgentData.brands) o.br = n.userAgentData.brands.map(function (b) { return b.brand + ' ' + b.version; }).join(' / ').slice(0, 80); } catch (e) {}
      if (!gpu) gpu = readGPU();
      if (gpu) o.gpu = gpu;
      return o;
    }

    function pathNow() {
      return (location.pathname || '/').replace(/index\.html$/, '');
    }

    var cur = null;

    function flush() {
      if (!cur || !cur.id) return;
      var dw = Math.max(0, Math.round((Date.now() - cur.t0) / 1000));
      var payload = JSON.stringify({ id: cur.id, dw: dw });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(API, new Blob([payload], { type: 'text/plain;charset=UTF-8' }));
        } else {
          fetch(API, { method: 'POST', body: payload, keepalive: true, headers: { 'content-type': 'text/plain' } });
        }
      } catch (e) {}
      cur = null;
    }

    function hit() {
      var t0 = Date.now();
      var o = spec();
      var body = JSON.stringify({
        v: vid,
        s: sid,
        p: pathNow(),
        t: (document.title || '').slice(0, 120),
        r: document.referrer && document.referrer.indexOf(H) === -1 ? document.referrer : '',
        sc: screen.width + 'x' + screen.height + 'x' + (window.devicePixelRatio || 1),
        vw: (window.innerWidth || 0) + 'x' + (window.innerHeight || 0),
        lg: navigator.language || '',
        tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })(),
        md: o.model || '',
        osv: o.osv || '',
        spec: o
      });

      fetch(API, { method: 'POST', body: body, keepalive: true, headers: { 'content-type': 'text/plain' }, credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && d.id) {
            cur = { id: d.id, t0: t0 };
            enrich(d.id, o);
          }
        })
        .catch(function () {});

      // 首次带 JSON 走一次，若被拦就用信标再兜一次
      try {
        if (!window.fetch) navigator.sendBeacon(API, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      } catch (e) {}
    }

    /* Chrome 系能拿到更细的机型与系统版本 */
    function enrich(id, o) {
      try {
        if (!navigator.userAgentData || !navigator.userAgentData.getHighEntropyValues) return;
        navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion', 'architecture']).then(function (h) {
          var patch = {};
          if (h.model) patch.md = h.model;
          var plat = navigator.userAgentData.platform || '';
          if (h.platformVersion && /Android|Windows|macOS|Chrome OS|Linux/i.test(plat)) patch.osv = plat + ' ' + h.platformVersion;
          if (h.architecture) patch.md = (patch.md || '') + (patch.md ? ' · ' : '') + h.architecture;
          if (patch.md || patch.osv) {
            patch.id = id;
            try {
              navigator.sendBeacon(API, new Blob([JSON.stringify(patch)], { type: 'text/plain;charset=UTF-8' }));
            } catch (e) {}
          }
        }).catch(function () {});
      } catch (e) {}
    }

    function start() { flush(); hit(); }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else { start(); }

    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    document.addEventListener('pt:navigated', function () { setTimeout(start, 30); });
    window.addEventListener('popstate', function () { setTimeout(start, 120); });
  } catch (e) {}
})();
