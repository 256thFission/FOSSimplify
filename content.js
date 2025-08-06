(function() {
if (typeof window.jobMatcherInitialized !== 'undefined') {
    return;
}
window.jobMatcherInitialized = true;

class JobAnalyzer {
    constructor() {
        this.overlay = null;
        this.isAnalyzing = false;
    }

    extractJobData() {
        const jobContainer = document.querySelector('.jobs-box__html-content') || 
                           document.querySelector('.jobs-description__container') ||
                           document.querySelector('#job-details');
        
        if (!jobContainer) {
            throw new Error('Job description container not found');
        }

        const titleElement = document.querySelector('h1.job-title, h1.t-24, .jobs-unified-top-card__job-title a, .job-details-jobs-unified-top-card__job-title a, h1[data-test-job-title]');
        const jobTitle = titleElement ? titleElement.textContent.trim() : 'Unknown Title';

        const companyElement = document.querySelector('.jobs-unified-top-card__company-name a, .job-details-company-name, .job-details-jobs-unified-top-card__company-name a, [data-test-job-company-name]');
        const companyName = companyElement ? companyElement.textContent.trim() : 'Unknown Company';

        const jobDescription = jobContainer.innerText.trim();

        const locationElement = document.querySelector('.jobs-unified-top-card__bullet');
        const location = locationElement ? locationElement.textContent.trim() : '';

        return {
            title: jobTitle,
            company: companyName,
            location: location,
            description: jobDescription
        };
    }

    async analyzeWithOpenRouter(jobData, criteria, apiKey) {
        const prompt = `Analyze this job posting against the given criteria and provide a match score and explanation.

Job Title: ${jobData.title}
Company: ${jobData.company}
Location: ${jobData.location}

Job Description:
${jobData.description}

User Criteria:
${criteria}

Please provide:
1. A match score from 0-100
2. Key strengths (what matches well)
3. Key concerns (what doesn't match or is missing)
4. Overall recommendation

Format your response as JSON with the following structure:
{
  "matchScore": number,
  "strengths": ["strength1", "strength2", ...],
  "concerns": ["concern1", "concern2", ...],
  "recommendation": "brief recommendation",
  "summary": "2-3 sentence overall summary"
}`;

        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': window.location.origin,
                'X-Title': 'LinkedIn Job Matcher'
            },
            body: JSON.stringify({
                model: 'google/gemini-2.0-flash-exp',
                messages: [
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.1
            })
        });

        if (!response.ok) {
            throw new Error(`OpenRouter API error: ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;
        
        try {
            return JSON.parse(content);
        } catch (e) {
            return {
                matchScore: 50,
                strengths: ['Analysis completed'],
                concerns: ['Unable to parse detailed analysis'],
                recommendation: 'Review manually',
                summary: content.substring(0, 200) + '...'
            };
        }
    }

    createOverlay(analysisResult) {
        if (this.overlay) {
            this.overlay.remove();
        }

        const overlay = document.createElement('div');
        overlay.id = 'job-matcher-overlay';
        overlay.innerHTML = `
            <div class="job-matcher-header">
                <h3>Job Match Analysis</h3>
                <button class="close-btn">×</button>
            </div>
            <div class="job-matcher-content">
                <div class="match-score">
                    <div class="score-circle ${this.getScoreClass(analysisResult.matchScore)}">
                        <span class="score-number">${analysisResult.matchScore}</span>
                        <span class="score-label">%</span>
                    </div>
                    <div class="score-text">Match Score</div>
                </div>
                
                <div class="analysis-section">
                    <h4>✅ Strengths</h4>
                    <ul>
                        ${analysisResult.strengths.map(strength => `<li>${strength}</li>`).join('')}
                    </ul>
                </div>
                
                <div class="analysis-section">
                    <h4>⚠️ Concerns</h4>
                    <ul>
                        ${analysisResult.concerns.map(concern => `<li>${concern}</li>`).join('')}
                    </ul>
                </div>
                
                <div class="analysis-section">
                    <h4>💡 Recommendation</h4>
                    <p>${analysisResult.recommendation}</p>
                </div>
                
                <div class="summary">
                    <p>${analysisResult.summary}</p>
                </div>
            </div>
        `;

        overlay.querySelector('.close-btn').addEventListener('click', () => {
            overlay.remove();
        });

        document.body.appendChild(overlay);
        this.overlay = overlay;

        setTimeout(() => {
            if (this.overlay === overlay) {
                overlay.remove();
            }
        }, 30000);
    }

    getScoreClass(score) {
        if (score >= 80) return 'high-match';
        if (score >= 60) return 'medium-match';
        return 'low-match';
    }
}

const analyzer = new JobAnalyzer();

chrome.runtime.onMessage.addListener((request, _, sendResponse) => {
    
    if (request.action === 'analyzeJob') {
        handleJobAnalysis(request.apiKey, request.criteria)
            .then(result => sendResponse({success: true, result}))
            .catch(error => sendResponse({success: false, error: error.message}));
        return true;
    }
});

async function handleJobAnalysis(apiKey, criteria) {
    if (analyzer.isAnalyzing) {
        throw new Error('Analysis already in progress');
    }

    analyzer.isAnalyzing = true;

    try {
        // Extract job data from the page
        const jobData = analyzer.extractJobData();
        
        // Analyze with OpenRouter
        const analysisResult = await analyzer.analyzeWithOpenRouter(jobData, criteria, apiKey);
        
        // Show overlay with results
        analyzer.createOverlay(analysisResult);
        
        return analysisResult;
    } finally {
        analyzer.isAnalyzing = false;
    }
}

})();