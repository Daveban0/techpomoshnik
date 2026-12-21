/* Best-effort clickjacking mitigation for static hosts that cannot set response headers. */
(() => {
  "use strict";
  try {
    if (window.top === window.self) return;
    // The synchronous head script hides the document before its controls are parsed.
    // This is a fallback only: real anti-framing requires an HTTP response header.
    document.documentElement.hidden = true;
    document.documentElement.setAttribute("aria-hidden", "true");
  } catch (_) {
    try { document.documentElement.hidden = true; } catch (_) {}
  }
})();
