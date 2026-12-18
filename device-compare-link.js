(() => {
  "use strict";
  const hashPattern = /^#compare-devices=([a-z0-9-]+),([a-z0-9-]+)$/;
  const valid = (pair, ids) => Array.isArray(pair) && pair.length === 2 &&
    pair[0] !== pair[1] && pair.every(id => typeof id === "string" && /^[a-z0-9-]+$/.test(id) && ids.includes(id));
  window.TechPomoshnikCompareLink = {
    read(hash, ids) {
      const match = hashPattern.exec(String(hash || ""));
      const pair = match?.slice(1);
      return valid(pair, ids) ? pair : null;
    },
    build(href, pair, ids) {
      if (!valid(pair, ids)) return "";
      try {
        const url = new URL(href);
        if (!/^https?:$/.test(url.protocol)) return "";
        url.search = "";
        url.hash = "compare-devices=" + pair.join(",");
        return url.href;
      } catch (_) { return ""; }
    }
  };
})();
