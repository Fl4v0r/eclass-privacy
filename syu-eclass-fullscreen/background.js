"use strict";

const LMS_ORIGIN = "https://lms.suwings.syu.ac.kr";

function isLmsTab(url) {
  try {
    return new URL(url).origin === LMS_ORIGIN;
  } catch {
    return false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== "SYU_ECLASS_FULLSCREEN_CHECK" || sender.id !== chrome.runtime.id) return;
  reply({ enabled: isLmsTab(sender.tab?.url) });
});
