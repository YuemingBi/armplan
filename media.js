'use strict';

// A detached decoder keeps browser-specific video buttons off the page.
// Only visible canvases need a decoder or frame callbacks.
(() => {
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const wechat = mobile && /MicroMessenger/i.test(ua);
  const visible = new Set();
  const players = new Map();
  const blocked = new Set();
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(update, {rootMargin: `-${document.querySelector('header').offsetHeight}px 0px 0px`})
    : null;

  function fallback(canvas) {
    observer?.unobserve(canvas);
    visible.delete(canvas);
    release(canvas);
    const image = new Image(canvas.width, canvas.height);
    image.alt = canvas.getAttribute('aria-label');
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = wechat ? canvas.dataset.cover : canvas.dataset.src.replace(/\.mp4$/, '.gif');
    canvas.replaceWith(image);
  }

  function create(canvas) {
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('x5-playsinline', '');
    video.disablePictureInPicture = true;
    const ctx = canvas.getContext('2d', {alpha:false});
    if (!ctx || !video.canPlayType('video/mp4')) return fallback(canvas);

    const player = {video};
    players.set(canvas, player);
    function draw() {
      if (video.paused || video.readyState < 2 || !visible.has(canvas) || document.hidden) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    function frame() {
      if (video.paused) return;
      draw();
      player.frame = video.requestVideoFrameCallback(frame);
    }
    video.onplaying = () => {
      draw();
      if (video.requestVideoFrameCallback) {
        if (player.frame != null) video.cancelVideoFrameCallback(player.frame);
        player.frame = video.requestVideoFrameCallback(frame);
      } else {
        video.ontimeupdate = draw;
      }
    };
    video.onerror = () => fallback(canvas);
    video.src = (wechat && canvas.dataset.lite) || canvas.dataset.src;
    return player;
  }

  function release(canvas) {
    const player = players.get(canvas);
    if (!player) return;
    const {video, frame, timer} = player;
    clearTimeout(timer);
    blocked.delete(canvas);
    players.delete(canvas);
    video.pause();
    if (frame != null) video.cancelVideoFrameCallback(frame);
    video.onerror = video.onplaying = video.ontimeupdate = null;
    video.removeAttribute('src');
    video.load();
  }

  function pause(canvas) {
    const player = players.get(canvas);
    if (!player) return;
    player.video.pause();
    // Reuse the decoder on short scrolls without keeping every video in memory.
    clearTimeout(player.timer);
    player.timer = setTimeout(() => release(canvas), 5000);
  }

  function resume(canvas) {
    if (document.hidden) return;
    const player = players.get(canvas) || create(canvas);
    if (!player) return;
    clearTimeout(player.timer);
    const {video} = player;
    if (blocked.has(canvas) || !video.paused) return;
    video.play().catch(error => {
      if (players.get(canvas) !== player || error.name === 'AbortError') return;
      if (!wechat || error.name !== 'NotAllowedError') return fallback(canvas);
      // Load a small still only if WeChat actually denies autoplay.
      blocked.add(canvas);
      const image = new Image();
      image.onload = () => {
        if (players.get(canvas) === player && blocked.has(canvas)) {
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        }
      };
      image.src = canvas.dataset.cover;
    });
  }

  function update(entries) {
    for (const {target, isIntersecting} of entries) {
      if (!target.isConnected) continue;
      if (isIntersecting) {
        visible.add(target);
        resume(target);
      } else {
        visible.delete(target);
        pause(target);
      }
    }
  }

  function start() {
    for (const canvas of document.querySelectorAll('canvas[data-src]')) {
      if (observer) observer.observe(canvas);
      else fallback(canvas);
    }
  }

  // Exclude fallback markup from the manual's full-text search.
  document.querySelectorAll('canvas[data-src] + noscript').forEach(node => node.remove());
  if (location.hash) window.addEventListener('pageshow', () => requestAnimationFrame(start), {once:true});
  else start();

  if (wechat) document.addEventListener('touchend', () => {
    for (const canvas of blocked) {
      if (visible.has(canvas)) {
        blocked.delete(canvas);
        resume(canvas);
      }
    }
  }, {passive:true});
  document.addEventListener('visibilitychange', () => visible.forEach(document.hidden ? pause : resume));
  window.addEventListener('pagehide', () => visible.forEach(release));
  window.addEventListener('pageshow', () => visible.forEach(resume));
})();
