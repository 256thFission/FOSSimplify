chrome.runtime.onInstalled.addListener(() => {});

chrome.action.onClicked.addListener(async (tab) => {
    if (tab.url.includes('linkedin.com/jobs/') || (tab.url.includes('linkedin.com/jobs') && tab.url.includes('currentJobId'))) {
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            });
        } catch (error) {
            console.error('Failed to inject content script:', error);
        }
    }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'openOptionsPage') {
        chrome.runtime.openOptionsPage();
        sendResponse({ success: true });
    }
});