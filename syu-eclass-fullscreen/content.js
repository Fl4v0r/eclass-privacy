(() => {
  "use strict";

  if (window.__syuEclassFullscreenLoaded) {
    return;
  }
  window.__syuEclassFullscreenLoaded = true;

  const MESSAGE_CHANNEL = "SYU_ECLASS_FULLSCREEN_V1";
  const LMS_ORIGIN = "https://lms.suwings.syu.ac.kr";
  const BUTTON_SIZE = 34;
  const BUTTON_MARGIN = 10;
  const SPEED_WIDTH = 74;
  const MIN_SPEED = 5;
  const MAX_SPEED = 30;
  const SPEED_PRESETS = [5, 10, 15, 20, 25, 30];
  const MIN_VIDEO_WIDTH = 160;
  const MIN_VIDEO_HEIGHT = 90;
  const videos = new Map();
  const childCandidates = new Map();
  const settingsApi = SyuFullscreenSettings;
  let shortcuts = settingsApi.normalize();
  let settingsRevision = 0;
  let lastAvailability = null;
  let nativeTarget = null;
  let entryPending = false;
  let exitHost = null;

  let updateQueued = false;
  let localCssTarget = null;
  let expandedChildFrame = null;
  let backdrop = null;
  let presentation = null;

  chrome.runtime.sendMessage(
    { type: "SYU_ECLASS_FULLSCREEN_CHECK" },
    (response) => {
      if (chrome.runtime.lastError || !response?.enabled) {
        return;
      }
      start();
    }
  );

  function start() {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.shortcuts) return;
      settingsRevision += 1;
      shortcuts = settingsApi.normalize(changes.shortcuts.newValue);
      queueButtonUpdate();
    });
    const revision = settingsRevision;
    chrome.storage.local.get("shortcuts").then(value => {
      if (revision === settingsRevision) shortcuts = settingsApi.normalize(value.shortcuts);
      queueButtonUpdate();
    }).catch(() => {});
    scan(document);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            scan(node);
          }
        }
      }
      pruneRemovedVideos();
      queueButtonUpdate();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });

    window.addEventListener("scroll", queueButtonUpdate, true);
    window.addEventListener("resize", queueButtonUpdate, { passive: true });
    window.addEventListener("message", onFrameMessage);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("pointermove", onPointerMove, true);
    document.addEventListener("load", event => {
      if (event.target instanceof HTMLIFrameElement) {
        if (event.target === expandedChildFrame) exitExpandedView();
        childCandidates.delete(event.target.contentWindow);
        event.target.contentWindow?.postMessage({ channel: MESSAGE_CHANNEL, type: "PROBE" }, LMS_ORIGIN);
        queueButtonUpdate();
      }
    }, true);
    document.addEventListener("fullscreenchange", queueButtonUpdate);
  }

  function scan(root) {
    if (root instanceof HTMLVideoElement) {
      registerVideo(root);
    }
    root.querySelectorAll?.("video").forEach(registerVideo);
    const frames = [...(root.querySelectorAll?.("iframe, frame") || [])];
    if (root.matches?.("iframe, frame")) frames.push(root);
    for (const frame of frames) {
      frame.contentWindow?.postMessage({ channel: MESSAGE_CHANNEL, type: "PROBE" }, LMS_ORIGIN);
    }
  }

  function registerVideo(video) {
    if (videos.has(video)) {
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "syu-eclass-fs-button";
    const svgNS = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(svgNS, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const screen = document.createElementNS(svgNS, "path");
    screen.setAttribute("d", "M10 5H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4");
    const arrow = document.createElementNS(svgNS, "path");
    icon.append(screen, arrow);
    button.append(icon);
    setButtonIcon(button, arrow, false);

    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleFullscreen(video, event.shiftKey);
    });

    const { speed, syncRate, adjustRate } = createSpeedMenu(video);
    document.documentElement.append(button, speed);

    const resizeObserver = new ResizeObserver(queueButtonUpdate);
    resizeObserver.observe(video);
    video.addEventListener("resize", queueButtonUpdate);
    video.addEventListener("loadedmetadata", watchCaptions);
    watchCaptions({ currentTarget: video });

    videos.set(video, { button, arrow, speed, syncRate, adjustRate, resizeObserver });
    queueButtonUpdate();
  }

  function createSpeedMenu(video) {
    const speed = document.createElement("details");
    speed.className = "syu-eclass-speed";
    speed.hidden = true;
    const summary = document.createElement("summary");
    summary.className = "syu-eclass-fs-button";
    summary.setAttribute("aria-label", "강의 영상 배속");
    const panel = document.createElement("div");
    panel.className = "syu-speed-panel";
    const steps = document.createElement("div");
    steps.className = "syu-speed-steps";
    const value = document.createElement("output");
    value.setAttribute("aria-label", "현재 배속");
    const presets = document.createElement("div");
    presets.className = "syu-speed-presets";
    presets.setAttribute("role", "group");
    presets.setAttribute("aria-label", "배속 프리셋");

    const format = rate => rate.toFixed(1) + "×";
    const current = () => Number.isFinite(video.playbackRate) ? video.playbackRate : 1;

    function applyRate(tenths) {
      if (!video.isConnected) return;
      const target = Math.min(MAX_SPEED, Math.max(MIN_SPEED, tenths));
      try {
        if (video.playbackRate !== target / 10) video.playbackRate = target / 10;
      } catch {
        // The media source can reject a playback rate. Keep showing its actual value.
      }
      syncRate();
    }

    function adjustRate(step) {
      const rate = current();
      if ((step < 0 && rate <= MIN_SPEED / 10) || (step > 0 && rate >= MAX_SPEED / 10)) return;
      applyRate(Math.round(rate * 10) + step);
    }

    function control(text, label, action) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      if (label) button.setAttribute("aria-label", label);
      button.addEventListener("click", event => {
        if (event.isTrusted) action();
      });
      return button;
    }

    const decrease = control("−", "배속 낮추기", () => adjustRate(-1));
    const increase = control("+", "배속 높이기", () => adjustRate(1));
    const choices = SPEED_PRESETS.map(rate => [rate, control(format(rate / 10), null, () => applyRate(rate))]);
    steps.append(decrease, value, increase);
    presets.append(...choices.map(([, button]) => button));
    panel.append(steps, presets);
    speed.append(summary, panel);
    speed.addEventListener("click", event => event.stopPropagation());

    function syncRate() {
      const rate = current();
      const display = format(rate);
      if (summary.textContent !== display) summary.textContent = display;
      if (value.textContent !== display) value.textContent = display;
      decrease.disabled = rate <= MIN_SPEED / 10;
      increase.disabled = rate >= MAX_SPEED / 10;
      for (const [preset, button] of choices) {
        button.setAttribute("aria-pressed", String(Math.abs(rate - preset / 10) < 1e-8));
      }
    }

    video.addEventListener("ratechange", syncRate);
    syncRate();
    return { speed, syncRate, adjustRate };
  }

  function setButtonIcon(button, arrow, expanded) {
    const label = expanded ? "원래 크기로" : "강의 영상 전체화면";
    button.title = expanded
      ? "원래 크기로 · " + settingsApi.label(shortcuts.fitHeight) + "로 높이 맞춤 전환"
      : "강의 영상 전체화면 · " + settingsApi.label(shortcuts.fullscreen) + " · Shift+클릭하면 높이 맞춤";
    if (button.getAttribute("aria-label") === label) return;
    arrow.setAttribute("d", expanded
      ? "M21 3l-8 8m0-6v6h6"
      : "M12 12l9-9m-7 0h7v7");
    button.setAttribute("aria-label", label);
  }

  function pruneRemovedVideos() {
    for (const [video, entry] of videos) {
      if (!video.isConnected) {
        entry.resizeObserver.disconnect();
        video.removeEventListener("resize", queueButtonUpdate);
        video.removeEventListener("loadedmetadata", watchCaptions);
        video.removeEventListener("ratechange", entry.syncRate);
        entry.button.remove();
        entry.speed.remove();
        videos.delete(video);
      }
    }
  }

  function queueButtonUpdate() {
    if (updateQueued) {
      return;
    }
    updateQueued = true;
    requestAnimationFrame(() => {
      updateQueued = false;
      updateButtons();
    });
  }

  function updateButtons() {
    const nativeFullscreen = document.fullscreenElement;
    if (nativeTarget && nativeTarget !== nativeFullscreen) {
      nativeTarget = null;
      exitCssMode(true);
      clearPresentation();
    }
    if (expandedChildFrame && !expandedChildFrame.isConnected) exitCssMode(true);
    if (presentation) {
      const { video, target } = presentation;
      if (target !== nativeFullscreen && target !== localCssTarget) {
        clearPresentation();
      } else if (!video.isConnected || !target.contains(video)) {
        const next = target.isConnected && [...target.querySelectorAll("video")].find(candidate => visibleArea(candidate));
        if (next) fitPresentation(next, target, presentation.fitHeight, presentation.videoOnly);
        else if (localCssTarget) exitCssMode(true);
        else clearPresentation();
      }
      updateVideoFit();
    }
    if (!presentation) hideExitButton();

    for (const [video, entry] of videos) {
      const rect = video.getBoundingClientRect();
      const style = getComputedStyle(video);
      const isUsable = video.isConnected &&
        rect.width >= MIN_VIDEO_WIDTH &&
        rect.height >= MIN_VIDEO_HEIGHT &&
        rect.bottom > 0 &&
        rect.right > 0 &&
        rect.top < innerHeight &&
        rect.left < innerWidth &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        Number(style.opacity) !== 0;

      const expanded = Boolean(localCssTarget?.contains(video));
      entry.button.hidden = !isUsable || Boolean(nativeFullscreen) || Boolean(expandedChildFrame) ||
        (Boolean(localCssTarget) && !expanded);
      const ownNativeFullscreen = Boolean(nativeFullscreen && presentation?.video === video &&
        nativeFullscreen === presentation.target);
      entry.speed.hidden = entry.button.hidden && !ownNativeFullscreen;
      const speedHint = "배속 조절 · 키보드 " + settingsApi.label(shortcuts.speedDown) +
        " / " + settingsApi.label(shortcuts.speedUp);
      const summary = entry.speed.firstElementChild;
      if (summary.title !== speedHint) summary.title = speedHint;
      const menuHost = ownNativeFullscreen ? nativeFullscreen : document.documentElement;
      if (entry.speed.hidden || entry.speed.parentElement !== menuHost) entry.speed.open = false;
      if (entry.speed.parentElement !== menuHost) menuHost.append(entry.speed);
      if (!entry.button.hidden || !entry.speed.hidden) {
        const left = Math.max(
          BUTTON_MARGIN,
          Math.min(innerWidth - BUTTON_SIZE - BUTTON_MARGIN, rect.right - BUTTON_SIZE - BUTTON_MARGIN)
        );
        const top = Math.max(
          BUTTON_MARGIN,
          Math.min(innerHeight - BUTTON_SIZE - BUTTON_MARGIN, rect.top + BUTTON_MARGIN)
        );
        entry.button.style.left = `${left}px`;
        entry.button.style.top = `${top}px`;
        const speedRight = innerWidth - left - BUTTON_SIZE + (entry.button.hidden ? 0 : BUTTON_SIZE + 6);
        const edge = Math.min(speedRight, innerWidth - SPEED_WIDTH - BUTTON_MARGIN);
        entry.speed.style.right = `${Math.max(BUTTON_MARGIN, edge)}px`;
        const panelWidth = Math.min(308, innerWidth - 2 * BUTTON_MARGIN);
        entry.speed.style.setProperty("--syu-panel-shift", `${Math.max(0, edge + panelWidth + BUTTON_MARGIN - innerWidth)}px`);
        entry.speed.style.top = `${top}px`;
        entry.speed.style.setProperty("--syu-panel-height", `${Math.max(0, innerHeight - top - BUTTON_SIZE - 16)}px`);
        if (!entry.button.hidden) setButtonIcon(entry.button, entry.arrow, expanded);
      }
    }
    reportAvailability();
  }

  function visibleArea(element) {
    if (!element.isConnected) return 0;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (rect.width < MIN_VIDEO_WIDTH || rect.height < MIN_VIDEO_HEIGHT ||
        style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return 0;
    return Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0)) *
      Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
  }

  function bestCandidate() {
    let best = null;
    let score = 0;
    const elements = [...videos.keys()];
    for (const [source, frame] of childCandidates) {
      if (!frame.isConnected || frame.contentWindow !== source) childCandidates.delete(source);
      else elements.push(frame);
    }
    for (const element of elements) {
      const area = visibleArea(element);
      if (area > score) {
        best = element;
        score = area;
      }
    }
    return best;
  }

  function reportAvailability(force = false) {
    if (window.parent === window) return;
    const available = Boolean(bestCandidate());
    if (!force && lastAvailability === available) return;
    lastAvailability = available;
    window.parent.postMessage({ channel: MESSAGE_CHANNEL, type: "AVAILABLE", available }, LMS_ORIGIN);
  }

  function enterCandidate(candidate, fitHeight = false, useNative = true) {
    if (candidate instanceof HTMLVideoElement) {
      if (useNative) toggleFullscreen(candidate, fitHeight);
      else {
        const { target, videoOnly } = findPlayerTarget(candidate);
        enterCssMode(target);
        fitPresentation(candidate, target, fitHeight, videoOnly);
      }
      return;
    }
    expandChild(candidate);
    candidate.contentWindow?.postMessage({ channel: MESSAGE_CHANNEL, type: "ENTER", fitHeight }, LMS_ORIGIN);
    // A key press in the outer document provides activation for its iframe.
    if (useNative && candidate.requestFullscreen && !entryPending) {
      entryPending = true;
      candidate.requestFullscreen({ navigationUI: "hide" }).then(() => {
        nativeTarget = candidate;
        queueButtonUpdate();
      }).catch(() => {}).finally(() => { entryPending = false; });
    }
  }

  function exitExpandedView(closedChild) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    exitCssMode(true, closedChild);
    hideExitButton();
  }

  // Keep the popover inside the fullscreen subtree so Chrome permits pointer input.
  function showExitButton() {
    if (!exitHost) {
      exitHost = document.createElement("div");
      exitHost.className = "syu-eclass-fs-exit";
      exitHost.setAttribute("popover", "manual");
      const exitButton = document.createElement("button");
      exitButton.type = "button";
      exitButton.textContent = "×";
      exitButton.setAttribute("aria-label", "전체화면 종료");
      exitButton.title = "전체화면 종료";
      exitButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        exitExpandedView();
      });
      exitHost.append(exitButton);
    }
    const mount = document.fullscreenElement || document.documentElement;
    if (exitHost.parentElement !== mount) {
      hideExitButton();
      mount.append(exitHost);
    }
    if (!exitHost.matches(":popover-open")) exitHost.showPopover();
  }

  function hideExitButton() {
    if (exitHost?.matches(":popover-open")) exitHost.hidePopover();
  }

  function onPointerMove(event) {
    if (!presentation) return;
    if (event.clientY <= 12) showExitButton();
    else if (event.clientY > 90) hideExitButton();
  }

  async function toggleFullscreen(video, fitHeight) {
    if (document.fullscreenElement || localCssTarget || expandedChildFrame) {
      exitExpandedView();
      return;
    }
    if (entryPending) return;

    const { target, videoOnly } = findPlayerTarget(video);
    const requestFullscreen = target.requestFullscreen;

    if (requestFullscreen) {
      try {
        entryPending = true;
        await Promise.resolve(requestFullscreen.call(target, { navigationUI: "hide" }));
        if (document.fullscreenElement === target && target.contains(video)) {
          nativeTarget = target;
          fitPresentation(video, target, fitHeight, videoOnly);
        }
        return;
      } catch {
        // iframe의 allowfullscreen 정책 등으로 거부되면 CSS 확대 모드로 전환한다.
      } finally {
        entryPending = false;
      }
    }

    if (video.isConnected && target.contains(video)) {
      enterCssMode(target);
      fitPresentation(video, target, fitHeight, videoOnly);
    }
  }

  // Resize only the selected video's chain. Sibling toolbars keep their layout and events.
  function fitPresentation(video, target, fitHeight, videoOnly = false) {
    clearPresentation();
    const layers = [];
    for (let layer = video; layer !== target; ) {
      layer = layer.parentElement;
      layers.push(layer);
    }
    for (const layer of layers) layer.classList.add("syu-eclass-fs-layer");
    video.classList.add("syu-eclass-fs-media");
    if (videoOnly) target.classList.add("syu-eclass-fs-video-only");
    presentation = { video, target, layers, fitHeight, videoOnly };
    updateVideoFit();
  }

  function clearPresentation() {
    if (!presentation) return;
    const { video, target, layers } = presentation;
    target.classList.remove("syu-eclass-fs-video-only");
    video.classList.remove("syu-eclass-fs-media", "syu-eclass-fs-fill");
    for (const layer of layers) layer.classList.remove("syu-eclass-fs-layer");
    presentation = null;
    hideExitButton();
  }

  function updateVideoFit() {
    if (!presentation) return;
    const { video, fitHeight } = presentation;
    const box = video.getBoundingClientRect();
    // Only crop horizontally. On an ultrawide display the entire slide already fits by height.
    const cropSides = fitHeight && video.videoHeight > 0 &&
      video.videoWidth * box.height > video.videoHeight * box.width;
    video.classList.toggle("syu-eclass-fs-fill", cropSides);
  }

  function findPlayerTarget(video) {
    const selectors = [
      ".video-js",
      ".plyr",
      ".jwplayer",
      "[data-player]",
      ".video-player",
      ".player-container",
      "[class*='videoPlayer']",
      "[class*='video-player']"
    ];

    for (const selector of selectors) {
      const candidate = video.closest(selector);
      if (!candidate) {
        continue;
      }
      const videoRect = video.getBoundingClientRect();
      const candidateRect = candidate.getBoundingClientRect();
      if (candidate !== video && candidateRect.width * candidateRect.height <= videoRect.width * videoRect.height * 4) {
        return { target: candidate, videoOnly: false };
      }
    }
    // A video is a replaced element. Its children cannot host a clickable close UI.
    // Use its existing parent and isolate the selected video for the duration.
    return { target: video.parentElement || video, videoOnly: true };
  }

  function enterCssMode(target) {
    exitCssMode(false);
    localCssTarget = target;
    addExpansionClasses(target, "syu-eclass-fs-target");
    ensureBackdrop();
    document.documentElement.classList.add("syu-eclass-fs-root");
    document.body?.classList.add("syu-eclass-fs-root");

    if (window.parent !== window) {
      window.parent.postMessage({
        channel: MESSAGE_CHANNEL,
        type: "EXPAND_CHILD"
      }, LMS_ORIGIN);
    }
    queueButtonUpdate();
  }

  function expandChild(iframe) {
    if (expandedChildFrame === iframe) return;
    exitCssMode(false);
    expandedChildFrame = iframe;
    addExpansionClasses(iframe, "syu-eclass-fs-frame-target");
    ensureBackdrop();
    document.documentElement.classList.add("syu-eclass-fs-root");
    document.body?.classList.add("syu-eclass-fs-root");
    if (window.parent !== window) {
      window.parent.postMessage({ channel: MESSAGE_CHANNEL, type: "EXPAND_CHILD" }, LMS_ORIGIN);
    }
    queueButtonUpdate();
  }

  function addExpansionClasses(target, targetClass) {
    target.classList.add(targetClass);
    let ancestor = target.parentElement;
    while (ancestor) {
      ancestor.classList.add("syu-eclass-fs-ancestor");
      ancestor = ancestor.parentElement;
    }
  }

  function removeExpansionClasses(target, targetClass) {
    target?.classList.remove(targetClass);
    document.querySelectorAll(".syu-eclass-fs-ancestor").forEach((element) => {
      element.classList.remove("syu-eclass-fs-ancestor");
    });
  }

  function ensureBackdrop() {
    if (backdrop?.isConnected) {
      return;
    }
    backdrop = document.createElement("div");
    backdrop.className = "syu-eclass-fs-backdrop";
    backdrop.setAttribute("aria-hidden", "true");
    document.documentElement.appendChild(backdrop);
  }

  function exitCssMode(notifyParent, closedChild) {
    const wasExpanded = Boolean(localCssTarget || expandedChildFrame);
    if (localCssTarget) clearPresentation();
    removeExpansionClasses(localCssTarget, "syu-eclass-fs-target");
    localCssTarget = null;

    if (expandedChildFrame) {
      try {
        if (expandedChildFrame !== closedChild) {
          expandedChildFrame.contentWindow?.postMessage({
            channel: MESSAGE_CHANNEL,
            type: "FORCE_EXIT"
          }, LMS_ORIGIN);
        }
      } catch {
        // 제거 중인 iframe은 무시한다.
      }
      removeExpansionClasses(expandedChildFrame, "syu-eclass-fs-frame-target");
      expandedChildFrame = null;
    }

    backdrop?.remove();
    backdrop = null;
    document.documentElement.classList.remove("syu-eclass-fs-root");
    document.body?.classList.remove("syu-eclass-fs-root");

    if (notifyParent && wasExpanded && window.parent !== window) {
      window.parent.postMessage({
        channel: MESSAGE_CHANNEL,
        type: "EXIT_CHILD"
      }, LMS_ORIGIN);
    }
    queueButtonUpdate();
  }

  function onFrameMessage(event) {
    if (!event.isTrusted || event.origin !== LMS_ORIGIN || event.data?.channel !== MESSAGE_CHANNEL) {
      return;
    }

    if (event.source === window.parent && window.parent !== window) {
      switch (event.data.type) {
        case "FORCE_EXIT":
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          exitCssMode(false);
          hideExitButton();
          break;
        case "PROBE":
          reportAvailability(true);
          break;
        case "ENTER": {
          const candidate = bestCandidate();
          if (candidate) enterCandidate(candidate, event.data.fitHeight === true, false);
          else window.parent.postMessage({ channel: MESSAGE_CHANNEL, type: "EXIT_CHILD" }, LMS_ORIGIN);
          break;
        }
        case "FIT":
          toggleHeightFit();
          break;
        case "SPEED_STEP":
          if (event.data.step === -1 || event.data.step === 1) stepPlaybackSpeed(event.data.step);
          break;
        case "CAPTION_TOGGLE":
          toggleCaptions();
          break;
      }
      return;
    }

    const iframe = findDirectChildFrame(event.source);
    if (!iframe) {
      return;
    }

    if (event.data.type === "AVAILABLE") {
      if (event.data.available === true) childCandidates.set(event.source, iframe);
      else childCandidates.delete(event.source);
      queueButtonUpdate();
    } else if (event.data.type === "EXPAND_CHILD") {
      expandChild(iframe);
    } else if (event.data.type === "EXIT_CHILD" && expandedChildFrame === iframe) {
      // The child already restored its view. Avoid sending a late exit back to it.
      exitExpandedView(iframe);
    }
  }

  function findDirectChildFrame(sourceWindow) {
    for (const iframe of document.querySelectorAll("iframe, frame")) {
      try {
        if (iframe.contentWindow === sourceWindow) {
          return iframe;
        }
      } catch {
        // cross-origin contentWindow 비교가 거부되는 브라우저 구현은 건너뛴다.
      }
    }
    return null;
  }

  function toggleHeightFit() {
    if (presentation) {
      presentation.fitHeight = !presentation.fitHeight;
      updateVideoFit();
    } else {
      const frame = expandedChildFrame || document.fullscreenElement;
      frame?.contentWindow?.postMessage({ channel: MESSAGE_CHANNEL, type: "FIT" }, LMS_ORIGIN);
    }
  }

  function activeMediaCandidate(focusedMenu) {
    const focusedVideo = focusedMenu && [...videos].find(([, entry]) => entry.speed === focusedMenu)?.[0];
    return focusedVideo || presentation?.video || expandedChildFrame || bestCandidate();
  }

  function watchCaptions({ currentTarget: video }) {
    video.dispatchEvent(new Event("syu-eclass-caption-watch"));
  }

  function toggleCaptions(focusedMenu) {
    const candidate = activeMediaCandidate(focusedMenu);
    if (candidate instanceof HTMLVideoElement) {
      return !candidate.dispatchEvent(new Event("syu-eclass-caption-toggle", { cancelable: true }));
    }
    if (!candidate?.contentWindow) return false;
    candidate.contentWindow.postMessage({ channel: MESSAGE_CHANNEL, type: "CAPTION_TOGGLE" }, LMS_ORIGIN);
    return true;
  }

  function stepPlaybackSpeed(step, focusedMenu) {
    const candidate = activeMediaCandidate(focusedMenu);
    if (candidate instanceof HTMLVideoElement) {
      const entry = videos.get(candidate);
      if (!entry || !candidate.isConnected) return false;
      entry.adjustRate(step);
      return true;
    }
    if (!candidate?.contentWindow) return false;
    candidate.contentWindow.postMessage({ channel: MESSAGE_CHANNEL, type: "SPEED_STEP", step }, LMS_ORIGIN);
    return true;
  }

  function onKeyDown(event) {
    const speed = event.target instanceof Element && event.target.closest(".syu-eclass-speed");
    if (speed && event.key === "Escape" && speed.open && !document.fullscreenElement && !localCssTarget) {
      event.preventDefault();
      event.stopImmediatePropagation();
      speed.open = false;
      speed.querySelector("summary").focus();
      return;
    }
    if (event.key === "Escape" && (localCssTarget || expandedChildFrame)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      exitExpandedView();
      return;
    }
    if (event.composedPath().some(element => element instanceof Element &&
        (element.matches('input, textarea, select, [role="textbox"], [role="combobox"]') || element.isContentEditable))) return;
    const key = settingsApi.keyFromEvent(event);
    if (!key) return;
    const step = key === shortcuts.speedUp ? 1 : key === shortcuts.speedDown ? -1 : 0;
    if (step && event.isTrusted && stepPlaybackSpeed(step, speed)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (key === shortcuts.captions && event.isTrusted && toggleCaptions(speed)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const fullscreen = document.fullscreenElement || localCssTarget || expandedChildFrame;
    if (key === shortcuts.fullscreen) {
      const candidate = bestCandidate();
      if (!fullscreen && !candidate) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (fullscreen) exitExpandedView();
      else enterCandidate(candidate);
    } else if (key === shortcuts.fitHeight && (presentation || fullscreen)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleHeightFit();
    }
  }
})();
