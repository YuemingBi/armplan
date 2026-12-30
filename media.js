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
    const demos = document.querySelectorAll('video[data-src]');
    const ua = navigator.userAgent;
    const mobile = /Android|iPhone|iPad|iPod/i.test(ua) ||
      (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    if (mobile && /MicroMessenger/i.test(ua)) {
      startWeChat(demos);
      return;
    }
    for (const video of demos) {
      if (!observer || !video.canPlayType('video/mp4')) {
        fallback(video);
        continue;
      }
      video.addEventListener('error', () => fallback(video), {once:true});
      observer.observe(video);
    }
  }

  // Mobile WeChat may reject autoplay. Keep the small poster
  // and retry on a natural touch instead of downloading the full-size GIF.
  function startWeChat(demos) {
    const bar = document.querySelector('header');
    let active, candidate, timer, frame;
    let blocked = false;

    function stop() {
      active?.pause();
      active = null;
    }

    function showPoster(video) {
      if (active === video) stop();
      video.removeAttribute('src');
      video.load();
    }

    function play() {
      const video = candidate;
      if (!video || document.hidden || blocked || video.error || video.dataset.failed) return;
      if (video === active && !video.paused) return;
      stop();
      active = video;
      video.muted = true;
      if (!video.hasAttribute('src')) video.src = video.dataset.lite || video.dataset.src;
      video.play().catch(error => {
        if (video !== active || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') blocked = true;
        else video.dataset.failed = '1';
        showPoster(video);
      });
    }

    function select() {
      frame = 0;
      clearTimeout(timer);
      const top = bar.offsetHeight;
      const middle = (top + innerHeight) / 2;
      let nearest = Infinity;
      candidate = null;
      for (const video of demos) {
        const box = video.getBoundingClientRect();
        const shown = Math.min(innerHeight, box.bottom) - Math.max(top, box.top);
        if (shown <= 0) {
          if (active === video) stop();
          continue;
        }
        if (!video.hasAttribute('poster')) video.poster = video.dataset.still || video.dataset.cover;
        const distance = Math.abs((box.top + box.bottom) / 2 - middle);
        if (shown >= Math.min(box.height, innerHeight - top) * 0.4 && distance < nearest) {
          candidate = video;
          nearest = distance;
        }
      }
      // Ignore demos that only flash past during a fling.
      if (active !== candidate || active?.paused) timer = setTimeout(play, 120);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(select);
    }

    for (const video of demos) {
      video.addEventListener('error', () => {
        video.dataset.failed = '1';
        showPoster(video);
      }, {once:true});
    }
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else schedule();
    });
    document.addEventListener('touchend', () => {
      if (!blocked) return;
      blocked = false;
      select();
      play();
    }, {passive:true});
    select();
    play();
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
