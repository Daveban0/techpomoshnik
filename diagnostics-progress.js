(() => {
  "use strict";
  const VERSION = 1;
  const allowedScreens = new Set(["device", "issues", "detail", "done"]);

  function key(language) {
    return `techpomoshnik-diagnostics-v${VERSION}-${language === "en" ? "en" : "ru"}`;
  }

  function readSaved(language) {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(key(language)) || "null");
      return saved?.version === VERSION ? saved : null;
    } catch (_) {
      return null;
    }
  }

  function restore(data, language) {
    try {
      const saved = readSaved(language);
      if (!saved || typeof saved.device !== "string" || !Object.prototype.hasOwnProperty.call(data,saved.device) || !Array.isArray(data[saved.device])) return null;
      const issue = typeof saved.issueId === "string"
        ? data[saved.device].find(item => item.id === saved.issueId)
        : null;
      if (saved.issueId && !issue) return null;
      const screen = allowedScreens.has(saved.screen) ? saved.screen : (issue ? "detail" : "issues");
      const categories = new Set(data[saved.device].map(item => item.category));
      const filter = typeof saved.filter === "string" && categories.has(saved.filter) ? saved.filter : "";
      const checked = issue && Array.isArray(saved.checked)
        ? [...new Set(saved.checked.filter(index => Number.isInteger(index) && index >= 0 && index < issue.steps.length))]
        : [];
      return {
        device: saved.device,
        issue,
        issueId: issue ? issue.id : null,
        screen,
        filter,
        query: typeof saved.query === "string" ? saved.query.slice(0, 180) : "",
        checked,
        resolvedStep: checked.includes(saved.resolvedStep) ? saved.resolvedStep : null
      };
    } catch (_) {
      return null;
    }
  }

  function restoreFromURL(data, href) {
    try {
      const url = new URL(href);
      const device = url.searchParams.get("device");
      const issueId = url.searchParams.get("issue");
      const issue = device && Array.isArray(data[device])
        ? data[device].find(item => item.id === issueId)
        : null;
      if (!issue) return null;
      url.searchParams.delete("device");
      url.searchParams.delete("issue");
      return { device, issue, issueId, screen: "detail", filter: "", query: "", checked: [], cleanUrl: url.href };
    } catch (_) {
      return null;
    }
  }

  function restoreInitial(data, language, href) {
    const saved = restore(data, language);
    const shared = restoreFromURL(data, href);
    if (!shared) {
      // The homepage link does not encode the issue or any answers.
      if (saved?.issue && saved.screen !== "done" && saved.checked.length &&
          String(href).endsWith("#detail-title")) return { ...saved, screen: "detail" };
      return saved;
    }
    if (saved?.device === shared.device && saved.issueId === shared.issueId) {
      return { ...shared, checked: saved.checked, filter: saved.filter, query: saved.query, resolvedStep: saved.resolvedStep };
    }
    return shared;
  }

  function pending(language) {
    const saved = readSaved(language);
    if (!saved || typeof saved.device !== "string" || !saved.device || typeof saved.issueId !== "string" ||
        !saved.issueId || !["issues","detail"].includes(saved.screen) || !Array.isArray(saved.checked)) return null;
    const total = Number.isInteger(saved.total) && saved.total > 0 ? saved.total : null;
    const checked = new Set(saved.checked.filter(index => Number.isInteger(index) && index >= 0 &&
      (total === null || index < total))).size;
    return checked && (total === null || checked < total) ? { checked, total } : null;
  }

  function createShareURL(href, state) {
    try {
      if (!state || !state.device || !state.issue) return "";
      const url = new URL(href);
      url.searchParams.set("device", state.device);
      url.searchParams.set("issue", state.issue.id);
      return url.href;
    } catch (_) {
      return "";
    }
  }

  function createLanguageSwitchURL(href, state) {
    try {
      const url = new URL(href);
      if (!state || !state.device || !state.issue) return url.href;
      const device = state.device === "Умные часы" ? "Smartwatches"
        : state.device === "Smartwatches" ? "Умные часы" : state.device;
      url.searchParams.set("device", device);
      url.searchParams.set("issue", state.issue.id);
      return url.href;
    } catch (_) {
      return "";
    }
  }

  function save(state, screen, language) {
    try {
      if (!state.device) {
        window.sessionStorage.removeItem(key(language));
        return;
      }
      window.sessionStorage.setItem(key(language), JSON.stringify({
        version: VERSION,
        device: state.device,
        issueId: state.issue ? state.issue.id : null,
        screen: allowedScreens.has(screen) ? screen : "device",
        filter: typeof state.filter === "string" ? state.filter.slice(0, 80) : "",
        query: typeof state.query === "string" ? state.query.slice(0, 180) : "",
        total: state.issue && Array.isArray(state.issue.steps) ? state.issue.steps.length : null,
        checked: state.issue && state.checked instanceof Set ? [...state.checked] : [],
        resolvedStep: Number.isInteger(state.resolvedStep) && state.checked?.has(state.resolvedStep) ? state.resolvedStep : null
      }));
    } catch (_) {
      // Diagnostics still works if storage is blocked or full.
    }
  }

  window.TechPomoshnikDiagnosticsProgress = { restore, restoreFromURL, restoreInitial, createShareURL, createLanguageSwitchURL, save, pending };

  const shortcut = window.document?.getElementById("continue-diagnostics");
  if (shortcut) {
    const language = window.document.documentElement.lang;
    const status = shortcut.querySelector("[data-diagnostic-resume-status]");
    const fallback = status.textContent;
    function refreshShortcut() {
      const progress = pending(language);
      shortcut.hidden = !progress;
      status.textContent = progress?.total ? (language === "en"
        ? `${progress.checked} of ${progress.total} checks marked in this tab`
        : `В этой вкладке отмечено ${progress.checked} из ${progress.total} проверок`) : fallback;
    }
    refreshShortcut();
    window.addEventListener("pageshow", refreshShortcut);
  }
})();
