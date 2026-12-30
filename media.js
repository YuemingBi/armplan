'use strict';

// A detached decoder keeps browser-specific video buttons off the page.
// Only visible canvases need a decoder or frame callbacks.
(() => {
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const visible = new Set();
  const players = new Map();
  const blocked = new Set();
  const pending = new Map();
  let initial = true;
  let spare;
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
    image.src = mobile ? canvas.dataset.cover : canvas.dataset.src.replace(/\.mp4$/, '.gif');
    image.style.cssText = canvas.style.cssText;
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
    function frame() {
      if (video.paused || !visible.has(canvas) || document.hidden) return;
      if (video.readyState >= 2) ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      // Older WebViews deliver timeupdate much less often than the 15 fps clips.
      player.frame = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(frame)
        : setTimeout(frame, 1000 / 15);
    }
    video.onplaying = () => {
      cancelFrame(player);
      frame();
    };
    video.onerror = () => fallback(canvas);
    video.src = (mobile && canvas.dataset.lite) || canvas.dataset.src;
    return player;
  }

  function cancelFrame(player) {
    if (player.frame == null) return;
    if (player.video.requestVideoFrameCallback) player.video.cancelVideoFrameCallback(player.frame);
    else clearTimeout(player.frame);
    player.frame = null;
  }

  function release(canvas) {
    const player = players.get(canvas);
    if (!player) return;
    if (spare === canvas) spare = null;
    const {video, timer} = player;
    clearTimeout(timer);
    blocked.delete(canvas);
    players.delete(canvas);
    video.pause();
    cancelFrame(player);
    video.onerror = video.onplaying = null;
    video.removeAttribute('src');
    video.load();
  }

  function pause(canvas) {
    clearTimeout(pending.get(canvas));
    pending.delete(canvas);
    const player = players.get(canvas);
    if (!player) return;
    player.video.pause();
    cancelFrame(player);
    // Keep at most one offscreen decoder on phones for short reverse scrolls.
    if (mobile) {
      if (spare && spare !== canvas) release(spare);
      spare = canvas;
    }
    clearTimeout(player.timer);
    player.timer = setTimeout(() => release(canvas), mobile ? 800 : 5000);
  }

  function resume(canvas) {
    if (document.hidden || !visible.has(canvas)) return;
    if (spare === canvas) spare = null;
    const player = players.get(canvas) || create(canvas);
    if (!player) return;
    clearTimeout(player.timer);
    const {video} = player;
    if (blocked.has(canvas) || !video.paused) return;
    video.play().catch(error => {
      if (players.get(canvas) !== player || error.name === 'AbortError') return;
      if (!mobile || error.name !== 'NotAllowedError') return fallback(canvas);
      // Only load a still after an actual autoplay denial.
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

  // Avoid opening decoders and competing for bandwidth during a fast fling.
  // Start every visible demo immediately on initial load, including deep links.
  function schedule(canvas) {
    const y = scrollY;
    pending.set(canvas, setTimeout(() => {
      pending.delete(canvas);
      if (Math.abs(scrollY - y) > innerHeight / 3) schedule(canvas);
      else resume(canvas);
    }, 80));
  }

  function update(entries) {
    for (const {target, isIntersecting} of entries) {
      if (!target.isConnected) continue;
      if (isIntersecting) {
        visible.add(target);
        if (initial || !mobile || players.has(target)) resume(target);
        else schedule(target);
      } else {
        visible.delete(target);
        pause(target);
      }
    }
    initial = false;
  }

  function start() {
    for (const canvas of document.querySelectorAll('canvas[data-src]')) {
      if (mobile && canvas.dataset.lite) {
        // Match the 640px H.264 frame, keeping the original CSS geometry.
        const {width, height} = canvas;
        canvas.style.setProperty('--source-ratio', width + '/' + height);
        canvas.width = 640;
        canvas.height = 2 * Math.round(320 * height / width);
      }
      if (observer) observer.observe(canvas);
      else fallback(canvas);
    }
  }

  // Exclude fallback markup from the manual's full-text search.
  document.querySelectorAll('canvas[data-src] + noscript').forEach(node => node.remove());
  if (location.hash) window.addEventListener('pageshow', () => requestAnimationFrame(start), {once:true});
  else start();

  if (mobile) document.addEventListener('touchend', () => {
    for (const canvas of blocked) {
      if (visible.has(canvas)) {
        blocked.delete(canvas);
        resume(canvas);
      }
    }
  }, {passive:true});
  document.addEventListener('visibilitychange', () => visible.forEach(document.hidden ? pause : resume));
  window.addEventListener('pagehide', () => {
    pending.forEach(clearTimeout);
    pending.clear();
    for (const canvas of players.keys()) release(canvas);
  });
  window.addEventListener('pageshow', () => visible.forEach(resume));
})();
