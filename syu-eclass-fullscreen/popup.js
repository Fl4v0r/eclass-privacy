(() => {
  "use strict";
  const settings = SyuFullscreenSettings;
  const form = document.querySelector("#settings");
  const fieldset = document.querySelector("fieldset");
  const status = document.querySelector("#status");
  const inputs = Object.keys(settings.defaults).map(id => document.getElementById(id));
  let draft = { ...settings.defaults };

  function render() {
    for (const input of inputs) {
      input.value = settings.label(draft[input.id]);
      input.removeAttribute("aria-invalid");
    }
  }

  function announce(text, error = false) {
    status.textContent = text;
    status.classList.toggle("error", error);
  }

  for (const input of inputs) {
    input.addEventListener("keydown", event => {
      if (event.key === "Tab" || event.key === "Escape") return;
      event.preventDefault();
      if (event.key === "Shift") return;
      const code = settings.keyFromEvent(event);
      if (!code) {
        announce("영문·숫자 또는 −/+ 키를 눌러주세요.", true);
        return;
      }
      draft[input.id] = code;
      render();
      announce("저장을 누르면 열려 있는 강의에도 적용됩니다.");
    });
  }

  async function save() {
    const conflicts = inputs.filter(input => inputs.some(other => other !== input && draft[other.id] === draft[input.id]));
    if (conflicts.length) {
      for (const input of conflicts) input.setAttribute("aria-invalid", "true");
      announce("각 기능에 서로 다른 키를 지정해주세요.", true);
      return;
    }
    fieldset.disabled = true;
    try {
      await chrome.storage.local.set({ shortcuts: { ...draft } });
      announce("저장했습니다.");
    } catch {
      announce("저장하지 못했습니다. 다시 시도해주세요.", true);
    } finally {
      fieldset.disabled = false;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    save();
  });
  document.querySelector("#reset").addEventListener("click", () => {
    draft = { ...settings.defaults };
    render();
    save();
  });
  chrome.storage.local.get("shortcuts").then(value => {
    draft = settings.normalize(value.shortcuts);
    render();
    fieldset.disabled = false;
    announce("");
  }).catch(() => announce("설정을 불러오지 못했습니다. 팝업을 다시 열어주세요.", true));
})();
