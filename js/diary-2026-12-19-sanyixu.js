/* 日记《三年一序》背景音乐：点页面任意处起播，也可点曲目条上的按钮暂停。
   起播有 1.2s 渐入，暂停立即淡出，避免突然出声。 */
(function () {
  var wrap = document.querySelector('.sy-bgm');
  if (!wrap) return;

  var btn = wrap.querySelector('.sy-bgm-btn');
  var bar = wrap.querySelector('.sy-bgm-bar i');
  var time = wrap.querySelector('.sy-bgm-time');
  var src = wrap.getAttribute('data-src') || 'audio.mp3';

  var audio = new Audio();
  audio.src = src;
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  var MAX = 0.42;
  var playing = false;
  var faded = null;

  function ramp(to, ms, done) {
    if (faded) clearInterval(faded);
    var from = audio.volume;
    var step = (to - from) / (ms / 40);
    faded = setInterval(function () {
      var v = audio.volume + step;
      if ((step > 0 && v >= to) || (step < 0 && v <= to) || step === 0) {
        audio.volume = Math.max(0, Math.min(1, to));
        clearInterval(faded);
        faded = null;
        if (done) done();
      } else {
        audio.volume = Math.max(0, Math.min(1, v));
      }
    }, 40);
  }

  function mark(on) {
    playing = on;
    wrap.classList.toggle('is-playing', on);
    if (btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function play() {
    audio.play().then(function () {
      mark(true);
      ramp(MAX, 1200);
    }).catch(function () { mark(false); });
  }

  function pause() {
    ramp(0, 260, function () { audio.pause(); });
    mark(false);
  }

  if (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      playing ? pause() : play();
    });
  }

  audio.addEventListener('timeupdate', function () {
    if (bar && audio.duration) bar.style.width = (audio.currentTime / audio.duration) * 100 + '%';
    if (time) {
      var s = Math.floor(audio.currentTime || 0);
      time.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }
  });

  /* 第一次交互起播，只触发一次 */
  var started = false;
  function kick(e) {
    if (started) return;
    if (e && e.target && wrap.contains(e.target)) return;
    started = true;
    play();
    off();
  }
  function off() {
    document.removeEventListener('click', kick);
    document.removeEventListener('keydown', kick);
    document.removeEventListener('touchstart', kick);
  }
  document.addEventListener('click', kick, { passive: true });
  document.addEventListener('keydown', kick, { passive: true });
  document.addEventListener('touchstart', kick, { passive: true });
})();
