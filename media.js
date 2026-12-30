'use strict';

// If the animation cannot be fetched or decoded, let <picture> use its GIF.
// Capture errors before the first image request, even on cached pages.
document.addEventListener('error', event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.matches('picture.demo > img')) {
    image.parentElement.querySelector('source')?.remove();
  }
}, true);
