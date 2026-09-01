const MAX_CAPACITY = 300;
let liveMinersData = []; 
let totalWorkforceData = [];
const API_BASE = "http://localhost:3000/api/dashboard";

document.addEventListener('DOMContentLoaded', () => {
    populateGlobalMineDropdown();
    fetchDashboardData();
    setInterval(fetchDashboardData, 30000); 
});

let currentGlobalMineId = 'ALL';

function applyGlobalFilter() {
    currentGlobalMineId = document.getElementById('global-mine-filter').value;
    fetchDashboardData();
    if (typeof fetchLiveMapAndAlerts === 'function' && window.mapInstance) {
        fetchLiveMapAndAlerts(window.mapInstance, true);
    }
}

async function populateGlobalMineDropdown() {
    try {
        const response = await fetch(`${API_BASE}/mine-risk`);
        const data = await response.json();
        const select = document.getElementById('global-mine-filter');
        data.mines.forEach(mine => {
            const option = document.createElement('option');
            option.value = mine.mine_id;
            option.textContent = mine.mine_id;
            select.appendChild(option);
        });
    } catch (e) {
        console.error("Failed to load mines for dropdown", e);
    }
}

async function fetchDashboardData() {
    try {
        const response = await fetch(`${API_BASE}/live-data?mine_id=${currentGlobalMineId}`);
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
        
        // 3. Update Total Workforce
        if (data.total_workforce) {
            totalWorkforceData = data.total_workforce.miners;
            document.getElementById('total-workforce-count').textContent = data.total_workforce.current_count;
        }

        if (document.getElementById('miners-modal').style.display === 'flex') {
            populateMinersList();
        }
        if (document.getElementById('workforce-modal').style.display === 'flex') {
            populateWorkforceList();
        }

        // 4. Render Predictive Text Alerts
        const predictiveContainer = document.getElementById('predictive-text-container');
        if (predictiveContainer) {
            predictiveContainer.innerHTML = '';
            if (data.alerts && data.alerts.length > 0) {
                data.alerts.forEach(alertText => {
                    const div = document.createElement('div');
                    div.style.background = '#fee2e2';
                    div.style.color = '#991b1b';
                    div.style.padding = '12px';
                    div.style.borderRadius = '6px';
                    div.style.marginBottom = '10px';
                    div.style.fontWeight = '500';
                    div.style.fontSize = '0.9rem';
                    div.style.borderLeft = '4px solid #ef4444';
                    div.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="margin-right:8px;"></i> ${alertText}`;
                    predictiveContainer.appendChild(div);
                });
            } else {
                predictiveContainer.innerHTML = '<div style="color: #16a34a; font-weight: 500;"><i class="fa-solid fa-check-circle"></i> No critical AI anomalies predicted.</div>';
            }
        }
    } catch (error) {
        console.error("Dashboard sync failed", error);
    }
}

function updateVisualizers(metrics) {
    const statGauge = document.querySelector('#stat-score .gauge');
    const aiGauge = document.querySelector('#ai-score .gauge');

    statGauge.textContent = metrics.omsrScore;
    applyGaugeColor(statGauge, metrics.omsrScore, true);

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

function openWorkforceModal() {
    document.getElementById('workforce-modal').style.display = 'flex';
    populateWorkforceList();
}

function closeWorkforceModal() {
    document.getElementById('workforce-modal').style.display = 'none';
}

function populateWorkforceList() {
    const tbody = document.getElementById('workforce-list-body');
    tbody.innerHTML = '';
    
    if (totalWorkforceData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No personnel currently active.</td></tr>';
        return;
    }

    totalWorkforceData.forEach(worker => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-weight: 600;">${worker.name}</td>
            <td>${worker.contractor_name || 'Internal Employee'}</td>
            <td>${worker.mine_id || 'N/A'}</td>
            <td>${worker.current_zone === 'underground' ? '<span style="color:#dc2626"><i class="fa-solid fa-arrow-down"></i> Underground</span>' : '<span style="color:#16a34a"><i class="fa-solid fa-arrow-up"></i> Surface</span>'}</td>
        `;
        tbody.appendChild(tr);
    });
}

async function fetchContractorRisk() {
    const tbody = document.getElementById('risk-list-body');
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;">Loading risk data...</td></tr>';
    
    try {
        const response = await fetch("http://localhost:3000/api/dashboard/contractor-risk");
        if (!response.ok) throw new Error("Risk API Network Error");
        const data = await response.json();
        
        tbody.innerHTML = '';
        if (!data.contractors || data.contractors.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;">No contractor data available.</td></tr>';
            return;
        }

        data.contractors.forEach(contractor => {
            const tr = document.createElement('tr');
            let color = '#16a34a'; // Default to green
            if (contractor.risk_category.includes('E') || contractor.risk_category.includes('D')) color = '#dc2626'; // Red for Poor/Very Poor
            else if (contractor.risk_category.includes('C')) color = '#e07f1f'; // Orange for Average

            tr.innerHTML = `
                <td style="font-weight: 600;">${contractor.name}</td>
                <td>${contractor.mine_id}</td>
                <td style="color: ${color}; font-weight: bold;">
                    ${contractor.final_risk_score.toFixed(1)} (${contractor.risk_category})
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error("Failed to load contractor risk", error);
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color: red;">Failed to load risk data.</td></tr>';
    }
}

function openRiskModal() {
    document.getElementById('risk-modal').style.display = 'flex';
    fetchContractorRisk();
}

function closeRiskModal() {
    document.getElementById('risk-modal').style.display = 'none';
}

function openMineRiskModal() {
    document.getElementById('mine-risk-modal').style.display = 'flex';
    fetchMineRisk();
}

function closeMineRiskModal() {
    document.getElementById('mine-risk-modal').style.display = 'none';
}

async function fetchMineRisk() {
    try {
        const response = await fetch(`${API_BASE}/mine-risk`);
        const data = await response.json();
        
        const tbody = document.getElementById('mine-risk-list-body');
        tbody.innerHTML = ''; 

        if (data.mines.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align: center;">No mine data available</td></tr>';
            return;
        }

        data.mines.forEach(mine => {
            const tr = document.createElement('tr');
            
            // Color code for AI risk (Higher = Red)
            let aiColor = '#16a34a'; 
            if (mine.aiRiskScore >= 70) aiColor = '#dc2626'; 
            else if (mine.aiRiskScore >= 40) aiColor = '#e07f1f'; 

            // Color code for OMSR (Higher = Green)
            let omsrColor = '#dc2626'; 
            if (mine.omsrScore >= 80) omsrColor = '#16a34a'; 
            else if (mine.omsrScore >= 50) omsrColor = '#e07f1f'; 
            
            function getAIRiskLabel(score) {
                if (score >= 85) return "E (Very Poor)";
                if (score >= 70) return "D (Poor)";
                if (score >= 50) return "C (Average)";
                if (score >= 35) return "B (Good)";
                return "A (Excellent)";
            }

            function getOMSRLabel(score) {
                if (score >= 85) return "A (Excellent)";
                if (score >= 70) return "B (Good)";
                if (score >= 50) return "C (Average)";
                if (score >= 35) return "D (Poor)";
                return "E (Very Poor)";
            }

            tr.innerHTML = `
                <td style="font-weight: 600;">${mine.mine_id}</td>
                <td style="color: ${omsrColor}; font-weight: bold;">
                    ${mine.omsrScore.toFixed(1)} <br><span style="font-size:0.8rem; color:#64748b;">${getOMSRLabel(mine.omsrScore)}</span>
                </td>
                <td style="color: ${aiColor}; font-weight: bold;">
                    ${mine.aiRiskScore.toFixed(1)} <br><span style="font-size:0.8rem; color:#64748b;">${getAIRiskLabel(mine.aiRiskScore)}</span>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error("Failed to load mine risk:", error);
    }
}

window.onclick = function(event) {
    const minersModal = document.getElementById('miners-modal');
    const workforceModal = document.getElementById('workforce-modal');
    const riskModal = document.getElementById('risk-modal');
    const mineRiskModal = document.getElementById('mine-risk-modal');
    
    if (event.target == minersModal) {
        minersModal.style.display = 'none';
    }
    if (event.target == workforceModal) {
        workforceModal.style.display = 'none';
    }
    if (event.target == riskModal) {
        riskModal.style.display = 'none';
    }
    if (event.target == mineRiskModal) {
        mineRiskModal.style.display = 'none';
    }
}