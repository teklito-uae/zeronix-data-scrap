// Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('Zeronix Maps Scraper Extension Installed');
});

// We can handle background tasks, alarm scheduling, or API auth here if needed.
// For now, most logic is in the popup and content script.

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === 'PING') {
    sendResponse({ status: 'ok' });
  }
});
