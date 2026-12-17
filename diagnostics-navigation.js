(() => {
  "use strict";
  const stateKey = "techpomoshnikDiagnosticsNavigation";
  const screens = new Set(["device", "issues", "detail", "done"]);

  window.TechPomoshnikDiagnosticsNavigation = {
    create(initialScreen, onNavigate, runtime = window) {
      const history = runtime.history;
      const currentUrl = () => runtime.location.href;
      let stack = [screens.has(initialScreen) ? initialScreen : "device"];
      let resetting = false;

      const saveCurrent = () => history.replaceState({
        ...(history.state || {}),
        [stateKey]: { stack: [...stack] }
      }, "", currentUrl());
      const render = screen => {
        if (typeof onNavigate === "function") onNavigate(screen);
      };

      saveCurrent();
      // Jump links scroll within the page without inserting a blank step into
      // the troubleshooting wizard's Back / Forward history.
      const doc = runtime.document;
      doc?.querySelector(".diagnostic-jumps")?.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const href = event.target.closest("a[href^='#']")?.getAttribute("href");
        const section = href && doc.getElementById(href.slice(1));
        if (!section) return;
        event.preventDefault();
        history.replaceState(history.state, "", href);
        if (!section.hasAttribute("tabindex")) section.setAttribute("tabindex", "-1");
        section.focus({ preventScroll: true });
        section.scrollIntoView?.({ block: "start" });
      });
      runtime.addEventListener("popstate", event => {
        if (resetting) {
          resetting = false;
          stack = ["device"];
          saveCurrent();
          render("device");
          return;
        }
        const targetStack = event.state?.[stateKey]?.stack;
        if (!Array.isArray(targetStack) || !targetStack.length || targetStack.some(screen => !screens.has(screen))) return;
        stack = [...targetStack];
        render(stack[stack.length - 1]);
      });

      return {
        forward(screen) {
          if (!screens.has(screen) || stack[stack.length - 1] === screen) return;
          stack = [...stack, screen];
          history.pushState({
            ...(history.state || {}),
            [stateKey]: { stack: [...stack] }
          }, "", currentUrl());
        },
        back(screen) {
          if (!screens.has(screen)) return;
          if (stack.length > 1 && stack[stack.length - 2] === screen) {
            history.back();
            return;
          }
          stack = [screen];
          saveCurrent();
          render(screen);
        },
        reset() {
          const distance = stack.length - 1;
          if (!distance) {
            stack = ["device"];
            saveCurrent();
            render("device");
            return;
          }
          resetting = true;
          history.go(-distance);
        }
      };
    }
  };
})();
