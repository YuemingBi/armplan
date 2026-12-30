'use strict';

// Keep the GIFs available without requesting both formats. A missing source
// also prevents browsers from preloading offscreen videos on their own.
(() => {
  const visible = new Set();
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(update, {rootMargin: `-${document.querySelector('header').offsetHeight}px 0px 0px`})
    : null;

  function update(entries) {
    for (const {target, isIntersecting} of entries) {
      if (!target.isConnected) continue;
      if (isIntersecting) {
        visible.add(target);
        resume(target);
      } else {
        visible.delete(target);
        target.pause();
      }
    }
  }

  function fallback(video) {
    if (!video.isConnected) return;
    observer?.unobserve(video);
    visible.delete(video);
    const image = new Image(video.width, video.height);
    image.alt = video.getAttribute('aria-label');
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = video.dataset.src.replace(/\.mp4$/, '.gif');
    video.replaceWith(image);
    video.removeAttribute('src');
    video.load();
  }

  function resume(video) {
    if (document.hidden || !video.paused) return;
    if (!video.hasAttribute('src')) {
      video.muted = true;
      video.src = video.dataset.src;
    }
    video.play().catch(error => {
      // A quick scroll may pause an in-flight play request.
      if (error.name !== 'AbortError') fallback(video);
    });
  }

  // Keep the raw noscript markup out of the manual's text search.
  document.querySelectorAll('video[data-src] + noscript').forEach(node => node.remove());

  function start() {
    for (const video of document.querySelectorAll('video[data-src]')) {
      if (!observer || !video.canPlayType('video/mp4')) {
        fallback(video);
        continue;
      }
      video.addEventListener('error', () => fallback(video), {once:true});
      observer.observe(video);
    }
  }

  // Let the browser scroll to a bookmarked demo before choosing media to load.
  if (location.hash) window.addEventListener('pageshow', () => requestAnimationFrame(start), {once:true});
  else start();

  document.addEventListener('visibilitychange', () => {
    for (const video of visible) {
      if (document.hidden) video.pause();
      else resume(video);
    }
  });
  window.addEventListener('pageshow', () => visible.forEach(resume));
})();
