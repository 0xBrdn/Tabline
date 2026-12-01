export function createToastController(bannerEl) {
  let hideTimer = null;

  function show(message, { isError = false, durationMs = 3600 } = {}) {
    clearTimeout(hideTimer);
    bannerEl.textContent = message;
    bannerEl.classList.toggle('is-error', Boolean(isError));
    bannerEl.hidden = false;

    if (durationMs > 0) {
      hideTimer = setTimeout(() => {
        bannerEl.hidden = true;
      }, durationMs);
    }
  }

  function clear() {
    clearTimeout(hideTimer);
    bannerEl.hidden = true;
  }

  return { show, clear };
}