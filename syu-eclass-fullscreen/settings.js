(() => {
  "use strict";
  const defaults = Object.freeze({
    fullscreen: "KeyF", fitHeight: "KeyZ", speedDown: "Minus", speedUp: "Equal", captions: "KeyC"
  });
  const isKey = code => typeof code === "string" && /^(Key[A-Z]|Digit[0-9]|Minus|Equal)$/.test(code);
  const fallbackKeys = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(letter => "Key" + letter);

  function normalize(value) {
    const actions = Object.keys(defaults);
    const keys = {};
    const used = new Set();
    for (const action of actions) {
      const code = value?.[action];
      if (!isKey(code) || used.has(code)) continue;
      keys[action] = code;
      used.add(code);
    }
    for (const action of actions) {
      if (keys[action]) continue;
      const code = [defaults[action], ...fallbackKeys].find(candidate => !used.has(candidate));
      keys[action] = code;
      used.add(code);
    }
    return keys;
  }

  function keyFromEvent(event) {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return null;
    if (event.key === "+" || event.key === "＝" || event.key === "＋" ||
        event.code === "NumpadAdd" || event.code === "Equal") return "Equal";
    if (event.key === "-" || event.key === "−" || event.code === "NumpadSubtract") return "Minus";
    if (event.shiftKey || event.isComposing || !isKey(event.code)) return null;
    return event.code;
  }

  globalThis.SyuFullscreenSettings = Object.freeze({
    defaults,
    keyFromEvent,
    normalize,
    label: code => code === "Equal" ? "+" : code === "Minus" ? "−" : code.replace(/^(Key|Digit)/, "")
  });
})();
