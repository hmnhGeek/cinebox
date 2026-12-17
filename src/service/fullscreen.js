/**
 * Whole-screen mode (the laptop's full display, not just the browser window).
 * Browsers only allow it from a click, so call this straight from the click handler.
 */
export function enterScreenFullscreen() {
  const element = document.documentElement;

  if (document.fullscreenElement || !element.requestFullscreen) return;

  element.requestFullscreen({ navigationUI: "hide" }).catch(() => {
    // Refused (for example inside an embedded view): the slideshow still fills the window.
  });
}

export function leaveScreenFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  }
}
