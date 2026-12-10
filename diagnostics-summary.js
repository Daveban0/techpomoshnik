(() => {
  "use strict";
  window.TechPomoshnikDiagnosticSummary = {
    format(issue, checkedIndexes, labels) {
      const checked = checkedIndexes instanceof Set ? checkedIndexes : new Set(checkedIndexes || []);
      const steps = issue.steps.map((step, index) => {
        const status = checked.has(index) ? labels.checked : labels.notChecked;
        return `- ${status}: ${step.title}`;
      });
      const followUp = issue.next.map(step => `- ${step}`).join("\n");
      return [
        `${labels.title}: ${issue.name}`,
        "",
        labels.checks,
        ...steps,
        "",
        labels.followUp,
        followUp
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
    }
  };
})();
