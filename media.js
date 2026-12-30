'use strict';

(() => {
  // iOS 16.0 can accept AVIF without animating the sequence.
  const stillOnly = /\bOS 16_0(?:_|\b)/.test(navigator.userAgent);
  function preferWebP(root) {
    if (stillOnly) root.querySelector('source[type="image/avif"]')?.remove();
  }

  // Browsers may skip a format altogether. Drop the candidate that actually
  // failed so a bad response cannot prevent the next format or GIF loading.
  document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.matches('picture.demo > img')) return;
    const sources = [...img.parentElement.querySelectorAll('source')];
    const failed = sources.find(s => new URL(s.srcset, document.baseURI).href === img.currentSrc);
    if (failed) failed.remove();
    else if (!img.currentSrc) sources[0]?.remove();
  }, true);

  function show(slot) {
    const content = slot.querySelector('template').content;
    preferWebP(content);
    slot.replaceWith(content);
  }

  function observe(slots) {
    if (!('IntersectionObserver' in window)) {
      slots.forEach(show);
      return;
    }
    const pending = new Map();
    function schedule(target) {
      const y = scrollY;
      pending.set(target, setTimeout(() => {
        pending.delete(target);
        // During a fling one screenful can pass before an observer update.
        if (Math.abs(scrollY - y) > innerHeight / 4) return schedule(target);
        observer.unobserve(target);
        show(target);
      }, 70));
    }
    const observer = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        clearTimeout(pending.get(target));
        pending.delete(target);
        if (isIntersecting) schedule(target);
      }
    }, {rootMargin:'100px 0px'});
    slots.forEach(slot => observer.observe(slot));
  }

  function init() {
    preferWebP(document);
    const first = document.querySelector('#fk-ik img');
    let timer;
    function start() {
      clearTimeout(timer);
      first?.removeEventListener('load', start);
      window.removeEventListener('scroll', start);
      const second = document.querySelector('#dual_ik .demo-slot');
      if (second && !location.hash && !scrollY) show(second);
      observe(document.querySelectorAll('.demo-slot'));
    }
    // Don't let a stalled first request block the rest of the page.
    if (!first || location.hash || scrollY || first.complete) return start();
    timer = setTimeout(start, 2500);
    first.addEventListener('load', start);
    window.addEventListener('scroll', start, {passive:true});
  }

  // The inline script is in the head. Don't wait for unrelated deferred scripts.
  document.addEventListener('readystatechange', init, {once:true});
})();
