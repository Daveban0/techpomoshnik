(() => {
  "use strict";
  window.TechPomoshnikDiagnosticSummary = {
    format(issue, checkedIndexes, labels, result = null) {
      const checked = checkedIndexes instanceof Set ? checkedIndexes : new Set(checkedIndexes || []);
      const steps = issue.steps.map((step, index) => {
        const status = checked.has(index) ? labels.checked : labels.notChecked;
        return `- ${status}: ${step.title}`;
      });
      const outcome = result?.solved && labels.resolved ? [labels.resolved] : [];
      if (outcome.length && labels.helped && Number.isInteger(result.step) && checked.has(result.step) && issue.steps[result.step]) {
        outcome.push(`${labels.helped}: ${issue.steps[result.step].title}`);
      }
      const followUp = issue.next.map(step => `- ${step}`).join("\n");
      return [
        `${labels.title}: ${issue.name}`,
        ...(outcome.length ? ["", ...outcome] : []),
        "",
        labels.checks,
        ...steps,
        ...(!result?.solved ? ["", labels.followUp, followUp] : [])
      ].join("\n");
    },
    async copyToClipboard(text, clipboard, secureContext) {
      if (!secureContext || !clipboard || typeof clipboard.writeText !== "function") return false;
      try {
        await clipboard.writeText(text);
        return true;
      } catch (_) {
        return false;
      }
    },
    async shareLink(data, environment) {
      const runtime = environment || {};
      if (runtime.nativeBridge && typeof runtime.nativeBridge.shareDiagnostic === "function") {
        try {
          runtime.nativeBridge.shareDiagnostic(data.title, data.text, data.url);
          return "shared";
        } catch (_) { /* Continue to browser sharing or clipboard fallback. */ }
      }
      if (runtime.navigator && typeof runtime.navigator.share === "function") {
        try {
          await runtime.navigator.share(data);
          return "shared";
        } catch (error) {
          if (error && error.name === "AbortError") return "cancelled";
        }
      }
      const copied = await this.copyToClipboard(data.copyText || data.url, runtime.clipboard, runtime.secureContext);
      return copied ? "copied" : "manual";
    }
  };
})();
