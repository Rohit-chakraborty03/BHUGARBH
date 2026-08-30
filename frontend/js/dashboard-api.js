// frontend/js/dashboard-api.js

document.addEventListener('DOMContentLoaded', () => {
    // Mock risk scores
    const mockRiskData = { 
        statisticalScore: 85, 
        aiRiskScore: 25 
    };
    
    updateVisualizers(mockRiskData);
});

function updateVisualizers(data) {
    const statCard = document.getElementById('stat-score');
    const aiCard = document.getElementById('ai-score');
    const statGauge = statCard.querySelector('.gauge');
    const aiGauge = aiCard.querySelector('.gauge');

    statGauge.textContent = data.statisticalScore;
    applyGaugeColor(statGauge, data.statisticalScore, true);

    aiGauge.textContent = data.aiRiskScore;
    applyGaugeColor(aiGauge, data.aiRiskScore, false);
}

function applyGaugeColor(gaugeElement, score, isStatistical) {
    let colorVar = '';
    
    if (isStatistical) {
        if (score >= 80) colorVar = 'var(--risk-green)';
        else if (score >= 50) colorVar = 'var(--risk-yellow)';
        else colorVar = 'var(--risk-red)';
    } else {
        if (score <= 30) colorVar = 'var(--risk-green)';
        else if (score <= 70) colorVar = 'var(--risk-yellow)';
        else colorVar = 'var(--risk-red)';
    }

    // Creates the solid white donut hole inside the gauge ring
    gaugeElement.style.background = `
        radial-gradient(closest-side, var(--white) 78%, transparent 79% 100%), 
        conic-gradient(${colorVar} ${score}%, #e2e8f0 ${score}%)
    `;
    
    gaugeElement.style.color = colorVar; 
}