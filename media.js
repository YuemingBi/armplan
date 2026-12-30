'use strict';

(() => {
  // iOS 16.0 can accept AVIF without animating the sequence.
  const stillOnly = /\bOS 16_0(?:_|\b)/.test(navigator.userAgent);
  const narrow = matchMedia('(max-width: 700px)');
  function preferWebP(root) {
    if (!stillOnly) return;
    root.querySelectorAll('source[type="image/avif"]').forEach(source => source.remove());
  }

  function matchesScreen(source) {
    return !source.media || matchMedia(source.media).matches;
  }

  function limitDownloads() {
    const network = navigator.connection;
    if (network && (network.saveData || network.effectiveType === 'slow-2g' ||
        network.effectiveType === '2g')) return true;
    for (const img of document.querySelectorAll('picture.demo img')) {
      if (/\.gif(?:[?#]|$)/i.test(img.currentSrc)) return true;
    }
    return false;
  }

  // Browsers may skip a format altogether. Drop the candidate that actually
  // failed so a bad response cannot prevent the next format or GIF loading.
  document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.matches('picture.demo > img')) return;
    const sources = [...img.parentElement.querySelectorAll('source')];
    const failed = sources.find(s => new URL(s.srcset, document.baseURI).href === img.currentSrc);
    if (failed) failed.remove();
    else if (!img.currentSrc) {
      const candidate = sources.find(matchesScreen);
      if (candidate) candidate.remove();
    }
  }, true);

  function show(slot, ahead = false) {
    const content = slot.querySelector('template').content;
    preferWebP(content);
    const img = content.querySelector('img');
    if (ahead) {
      img.setAttribute('fetchpriority', 'low');
      // The browser's own lazy threshold can be closer than the next swipe.
      if (narrow.matches && slot.closest('.home')) img.loading = 'eager';
    } else if (slot.closest('#planning, #sequence') && narrow.matches &&
             slot.getBoundingClientRect().top < innerHeight / 2) {
      img.setAttribute('fetchpriority', 'high');
      img.loading = 'eager';
    }
    slot.replaceWith(content);
    return img;
  }

  function observe(slots, slowStart) {
    if (!('IntersectionObserver' in window)) {
      slots.forEach(slot => show(slot));
      return;
    }
    const margin = 100, lookahead = 580;
    const remaining = new Set(slots);
    const pending = new Map();
    const home = document.body.classList.contains('home');
    let warmTimer, movingUntil = 0;
    function activate(target, ahead = false) {
      observer.unobserve(target);
      remaining.delete(target);
      if (!remaining.size) {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('hashchange', focusSection);
        document.removeEventListener('load', afterImage, true);
        document.removeEventListener('visibilitychange', queueNext);
        clearTimeout(warmTimer);
      }
      return show(target, ahead);
    }
    function schedule(target, deferrals = 0) {
      const y = scrollY;
      pending.set(target, setTimeout(() => {
        pending.delete(target);
        // A prior download may have fallen back to GIF since this was queued.
        if (!focused && limitDownloads()) return focusSection();
        // During a fling one screenful can pass before an observer update.
        if (Math.abs(scrollY - y) > innerHeight / 4) return schedule(target, deferrals);
        // On a jump, give the leading animation a head start over the clipped
        // bottom row. Never wait for a stalled request or delay playback.
        if (focused && deferrals < 6 && narrow.matches) {
          const section = target.closest('#planning, #sequence');
          const lead = section && section.querySelector('picture img[fetchpriority="high"]');
          if (lead && !lead.complete && target.getBoundingClientRect().bottom > innerHeight) {
            return schedule(target, deferrals + 1);
          }
        }
        activate(target);
      }, 70));
    }
    let observer, focused;
    function update(entries, sender) {
      if (sender !== observer) return;
      for (const {target, isIntersecting} of entries) {
        clearTimeout(pending.get(target));
        pending.delete(target);
        if (isIntersecting && remaining.has(target)) schedule(target);
      }
    }
    // A section link should not compete with the preceding and following rows.
    function watch(visibleOnly) {
      if (focused === visibleOnly) return;
      focused = visibleOnly;
      if (observer) observer.disconnect();
      pending.forEach(id => clearTimeout(id));
      pending.clear();
      // A small strip of the preceding demo can remain behind the sticky nav.
      const header = visibleOnly && document.querySelector('.home header');
      const covered = header ? header.offsetHeight : 0;
      observer = new IntersectionObserver(update, {
        rootMargin: visibleOnly ? -covered + 'px 0px 0px' : margin + 'px 0px'
      });
      remaining.forEach(slot => observer.observe(slot));
    }
    function focusSection() {
      watch(true);
    }
    watch(Boolean(location.hash || limitDownloads()));
    window.addEventListener('hashchange', focusSection);

    // On phones most of the reading time is between swipes. Refill a small
    // window from image completions as well as scrolls, even while stationary.
    function queueNext() {
      if (!home || !narrow.matches || !remaining.size || document.hidden) return;
      // Leave room for a navigation tap after a quick first paint. If the first
      // request already timed out, overlap network waits instead of serializing.
      if (!slowStart && !scrollY && !location.hash) {
        clearTimeout(warmTimer);
        warmTimer = setTimeout(warmNext, 800);
      } else if (!warmTimer) {
        warmTimer = setTimeout(warmNext, 140);
      }
    }
    function afterImage(event) {
      if (event.target instanceof HTMLImageElement && event.target.matches('picture.demo img')) queueNext();
    }
    function warmNext() {
      warmTimer = null;
      if (!narrow.matches || document.hidden || limitDownloads()) return;
      if (pending.size || performance.now() < movingUntil) return queueNext();
      // Visible images bypass the queue. Limit only speculative requests.
      let free = 3;
      for (const img of document.querySelectorAll('picture.demo img')) {
        if (img.complete) continue;
        if ((focused || (!scrollY && !slowStart)) && img.getAttribute('fetchpriority') !== 'low') {
          const rect = img.getBoundingClientRect();
          if (rect.bottom > 0 && rect.top < innerHeight) return;
        }
        free--;
      }
      if (free <= 0) return;
      const next = [];
      for (const slot of remaining) {
        const top = slot.getBoundingClientRect().top;
        if (top > 3.5 * innerHeight) break;
        if (top >= innerHeight) next.push(slot);
        if (next.length === free) break;
      }
      for (const slot of next) activate(slot, true);
    }
    if (home) {
      document.addEventListener('load', afterImage, true);
      document.addEventListener('visibilitychange', queueNext);
      queueNext();
    }

    // Desktop and manual previews still follow the current scroll direction.
    let lastY = scrollY, lastTime = -Infinity, nextCheck = 0, ahead;
    function onScroll() {
      const now = performance.now(), elapsed = now - lastTime, delta = scrollY - lastY;
      const leftTop = !lastY && scrollY > 0, jumped = Math.abs(delta) > innerHeight / 2;
      lastY = scrollY;
      lastTime = now;
      if (jumped) focusSection();
      if (home && narrow.matches) {
        if (leftTop) {
          clearTimeout(warmTimer);
          warmTimer = null;
        }
        if (jumped || Math.abs(delta) > 2 * elapsed) {
          movingUntil = now + 180;
        }
        queueNext();
        return;
      }
      if (jumped) return;
      // Ignore isolated jumps, flings and the first sample after a pause.
      if (!delta || elapsed > 250 || Math.abs(delta) > 2 * elapsed ||
          now < nextCheck || pending.size || document.hidden) return;
      nextCheck = now + 50;
      if (limitDownloads()) return focusSection();
      for (const img of document.querySelectorAll('picture.demo img')) {
        if (!img.complete) return;
      }
      watch(false);
      function distance(el) {
        const rect = el.getBoundingClientRect();
        return delta > 0 ? rect.top - innerHeight : -rect.bottom;
      }
      const gap = ahead && distance(ahead);
      if (gap > margin && gap <= lookahead) return;
      let next, nearest = lookahead;
      for (const slot of remaining) {
        const gap = distance(slot);
        if (gap > margin && gap <= nearest) {
          next = slot;
          nearest = gap;
        }
      }
      if (!next) return;
      // Wide desktop Viewer recordings fall back to the large original GIF.
      const sources = next.querySelector('template').content.querySelectorAll('source');
      if (![...sources].some(matchesScreen)) return;
      ahead = activate(next, true);
    }
    window.addEventListener('scroll', onScroll, {passive:true});
  }

  function init() {
    preferWebP(document);
    const first = document.querySelector('#fk-ik img');
    let timer;
    function positioned() {
      clearTimeout(timer);
      window.removeEventListener('scroll', positioned);
      observe(document.querySelectorAll('.demo-slot'), first && !first.complete);
    }
    function start() {
      clearTimeout(timer);
      if (first) first.removeEventListener('load', start);
      window.removeEventListener('scroll', start);
      // Wait for the browser to position an incoming fragment before observing.
      if (location.hash && !scrollY) {
        window.addEventListener('scroll', positioned, {passive:true});
        timer = setTimeout(positioned, 350);
        return;
      }
      const second = document.querySelector('#dual_ik .demo-slot');
      if (second && !location.hash && !scrollY && !limitDownloads()) show(second);
      positioned();
    }
    // Don't let a stalled first request block the rest of the page.
    if (!first || location.hash || scrollY || first.complete) return start();
    timer = setTimeout(start, narrow.matches ? 1000 : 2500);
    first.addEventListener('load', start);
    window.addEventListener('scroll', start, {passive:true});
  }

  // The inline script is in the head. Don't wait for unrelated deferred scripts.
  document.addEventListener('readystatechange', init, {once:true});
})();
