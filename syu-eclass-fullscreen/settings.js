(() => {
  "use strict";
  const defaults = Object.freeze({ fullscreen: "KeyF", fitHeight: "KeyZ" });
  const isKey = (code) => /^(Key[A-Z]|Digit[0-9])$/.test(code);
  function normalize(value) {
    if (!value || !isKey(value.fullscreen) || !isKey(value.fitHeight) ||
        value.fullscreen === value.fitHeight) return { ...defaults };
    return { fullscreen: value.fullscreen, fitHeight: value.fitHeight };
  }

  globalThis.SyuFullscreenSettings = Object.freeze({
    defaults,
    isKey,
    normalize,
    label: (code) => code.replace(/^(Key|Digit)/, "")
  });
})();
