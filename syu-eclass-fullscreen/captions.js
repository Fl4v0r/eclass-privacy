(() => {
  "use strict";

  // Runs in the page world because Video.js emulates these tracks there.
  const states = new WeakMap();
  const isCaption = track => track?.kind === "captions" || track?.kind === "subtitles";
  const language = track => String(track.language || "").toLowerCase();
  const captions = list => Array.from(list).filter(isCaption);

  function stateFor(player, list) {
    let state = states.get(player);
    if (state?.list === list) return state;
    if (state) state.list.removeEventListener("change", state.remember);
    state = {
      list,
      lastLanguage: state?.lastLanguage,
      remember() {
        const visible = captions(list).find(track => track.mode === "showing");
        if (visible && language(visible)) state.lastLanguage = language(visible);
      }
    };
    list.addEventListener("change", state.remember);
    state.remember();
    states.set(player, state);
    return state;
  }

  function handle(event, toggle) {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement) || !video.isConnected) return;
    try {
      const player = typeof Player3 === "undefined" ? window.Player3 : Player3;
      const root = player?.el?.();
      if (root?.id !== "test_player" || !root.contains(video)) return;
      const list = player.textTracks();
      if (!list) return;
      const state = stateFor(player, list);
      if (!toggle) return;
      const tracks = captions(list).filter(track => track.mode === "disabled" || track.mode === "hidden" || track.mode === "showing");
      if (!tracks.length) return;
      const showing = tracks.filter(track => track.mode === "showing");
      if (showing.length) {
        state.remember();
        for (const track of showing) track.mode = "disabled";
      } else {
        const selected = tracks.find(track => language(track) === state.lastLanguage) ||
          tracks.find(track => /^ko(?:-|$)/.test(language(track))) || tracks[0];
        selected.mode = "showing";
        state.remember();
      }
      event.preventDefault();
    } catch {
      // The LMS may still be initializing or may have just disposed the player.
    }
  }

  document.addEventListener("syu-eclass-caption-watch", event => handle(event, false), true);
  document.addEventListener("syu-eclass-caption-toggle", event => handle(event, true), true);
})();
