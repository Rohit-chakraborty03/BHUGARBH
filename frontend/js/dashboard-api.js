const MAX_CAPACITY = 300;
let liveMinersData = []; 

document.addEventListener('DOMContentLoaded', () => {
    fetchDashboardData();
    setInterval(fetchDashboardData, 60000); // 60-second polling
});

async function fetchDashboardData() {
    try {
        const response = await fetch("http://localhost:3000/api/dashboard/live-data");
        if (!response.ok) throw new Error("API Network Error");
        
        const data = await response.json();
        
        // 1. Update ML and Compliance Gauges
        updateVisualizers(data.metrics);
        
        // 2. Update Headcount
        const currentCount = data.headcount.current_count;
        liveMinersData = data.headcount.miners; 
        
        const countDisplay = document.getElementById('live-count');
        const cardElement = document.getElementById('headcount-card');
        const statusElement = document.getElementById('headcount-status');

        countDisplay.textContent = currentCount;

        if (currentCount >= MAX_CAPACITY) {
            countDisplay.style.color = '#dc2626'; 
            cardElement.style.borderColor = '#dc2626'; 
            statusElement.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> DANGER: Capacity Exceeded';
            statusElement.style.color = '#dc2626';
        } else {
            countDisplay.style.color = '#0f172a'; 
            cardElement.style.borderColor = '#3b82f6'; 
            statusElement.innerHTML = '<i class="fa-solid fa-wifi"></i> Live Sync';
            statusElement.style.color = '#16a34a';
        }
        
        if (document.getElementById('miners-modal').style.display === 'flex') {
            populateMinersList();
        }
    } catch (error) {
        console.error("Dashboard sync failed", error);
    }
}

function updateVisualizers(metrics) {
    const statGauge = document.querySelector('#stat-score .gauge');
    const aiGauge = document.querySelector('#ai-score .gauge');

    statGauge.textContent = metrics.statisticalScore;
    applyGaugeColor(statGauge, metrics.statisticalScore, true);

    aiGauge.textContent = metrics.aiRiskScore;
    applyGaugeColor(aiGauge, metrics.aiRiskScore, false);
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

    gaugeElement.style.background = `
        radial-gradient(closest-side, var(--white) 78%, transparent 79% 100%), 
        conic-gradient(${colorVar} ${score}%, #e2e8f0 ${score}%)
    `;
    gaugeElement.style.color = colorVar; 
}

function openMinersModal() {
    document.getElementById('miners-modal').style.display = 'flex';
    populateMinersList();
}

function closeMinersModal() {
    document.getElementById('miners-modal').style.display = 'none';
}

function populateMinersList() {
    const tbody = document.getElementById('miners-list-body');
    tbody.innerHTML = '';
    
    if (liveMinersData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;">No personnel currently underground.</td></tr>';
        return;
    }

    liveMinersData.forEach(miner => {
        const isOvertime = miner.time_spent > 8; 
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-weight: 600;">${miner.name}</td>
            <td>${miner.contractor_name || 'Internal Employee'}</td>
            <td class="${isOvertime ? 'danger-text' : ''}">
                ${miner.time_spent} ${isOvertime ? '<i class="fa-solid fa-clock"></i>' : ''}
            </td>
        `;
        tbody.appendChild(tr);
    });
}

window.onclick = function(event) {
    const modal = document.getElementById('miners-modal');
    if (event.target === modal) {
        closeMinersModal();
    }
}