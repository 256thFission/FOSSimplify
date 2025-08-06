document.addEventListener('DOMContentLoaded', async () => {
    const apiKeyInput = document.getElementById('apiKey');
    const criteriaTextarea = document.getElementById('criteria');
    const saveButton = document.getElementById('save');
    const analyzeButton = document.getElementById('analyze');
    const statusDiv = document.getElementById('status');

    const data = await chrome.storage.sync.get(['apiKey', 'jobCriteria']);
    if (data.apiKey) {
        apiKeyInput.value = data.apiKey;
    }
    if (data.jobCriteria) {
        criteriaTextarea.value = data.jobCriteria;
    }

    function showStatus(message, type = 'success') {
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        statusDiv.style.display = 'block';
        setTimeout(() => {
            statusDiv.style.display = 'none';
        }, 3000);
    }

    saveButton.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        const criteria = criteriaTextarea.value.trim();

        if (!apiKey || !criteria) {
            showStatus('Please fill in both API key and job criteria', 'error');
            return;
        }

        try {
            await chrome.storage.sync.set({
                apiKey: apiKey,
                jobCriteria: criteria
            });
            showStatus('Criteria saved successfully!');
        } catch (error) {
            showStatus('Failed to save criteria', 'error');
        }
    });

    analyzeButton.addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
        
        if (!tab.url.includes('linkedin.com/jobs/') && !(tab.url.includes('linkedin.com/jobs') && tab.url.includes('currentJobId'))) {
            showStatus('Please navigate to a LinkedIn job posting', 'error');
            return;
        }

        const apiKey = apiKeyInput.value.trim();
        const criteria = criteriaTextarea.value.trim();

        if (!apiKey || !criteria) {
            showStatus('Please save your API key and criteria first', 'error');
            return;
        }

        try {
            showStatus('Analyzing job posting...');
            
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: ['content.js']
                });
            } catch (injectionError) {}
            
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'analyzeJob',
                apiKey: apiKey,
                criteria: criteria
            });

            if (response && response.success) {
                showStatus('Analysis complete! Check the overlay on the page.');
            } else {
                showStatus('Failed to analyze job posting', 'error');
            }
        } catch (error) {
            showStatus('Error analyzing job posting', 'error');
        }
    });

});