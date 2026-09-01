// frontend/js/map-leaflet.js

document.addEventListener('DOMContentLoaded', () => {
    const map = L.map('map-container', { zoomControl: true, scrollWheelZoom: false, zoomSnap: 0.1 });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}').addTo(map);

    fetchLiveMapAndAlerts(map, true);
    setInterval(() => fetchLiveMapAndAlerts(map, false), 60000); 
});

async function fetchLiveMapAndAlerts(map, fitBounds = true) {
    try {
        const mineParam = typeof currentGlobalMineId !== 'undefined' ? currentGlobalMineId : 'ALL';
        const response = await fetch(`http://localhost:3000/api/dashboard/map-data?mine_id=${mineParam}&_t=${Date.now()}`);
        const data = await response.json();
        
        const bounds = [];
        const alertsList = document.querySelector('.alerts-list');
        alertsList.innerHTML = '';
        
        // Grab our memory of recently approved mines
        const hiddenMines = JSON.parse(localStorage.getItem('hacked_resolved_mines') || '[]');
        
        map.eachLayer((layer) => {
            if (layer instanceof L.CircleMarker) map.removeLayer(layer);
        });

        if (!data.inspections || data.inspections.length === 0) {
            alertsList.innerHTML = '<p style="padding: 20px;">No recent alerts.</p>';
            if (fitBounds) map.setView([23.75, 86.42], 5); 
            return;
        }

        let activeAlertsCount = 0;
        const coordinateTracker = {}; 

        data.inspections.forEach(insp => {
            const riskLabel = insp.risk_label || ""; 
            const isHigh = riskLabel.includes("High");
            const isMedium = riskLabel.includes("Medium");

            // FRONTEND FILTERING MAGIC:
            // 1. If we approved it manually via the portal, DO NOT draw it.
            if (hiddenMines.includes(insp.mine_id)) return;
            // 2. We now draw all active tickets (including Low risk) per user request.

            const lat = parseFloat(insp.latitude);
            const lng = parseFloat(insp.longitude);

            if (!isNaN(lat) && !isNaN(lng)) {
                // Deterministic Clustering to stop dots from overlapping perfectly
                const coordKey = `${lat},${lng}`;
                if (!coordinateTracker[coordKey]) coordinateTracker[coordKey] = 0;
                
                const offsetIndex = coordinateTracker[coordKey];
                coordinateTracker[coordKey]++; 

                let displayLat = lat;
                let displayLng = lng;

                if (offsetIndex > 0) {
                    const angle = offsetIndex * (Math.PI / 4); 
                    const radius = 0.0003; 
                    displayLat = lat + (radius * Math.cos(angle));
                    displayLng = lng + (radius * Math.sin(angle));
                }

                bounds.push([displayLat, displayLng]);
                
                // Color for active issues
                let markerColor = '#16a34a'; // Low risk
                if (isHigh) markerColor = '#dc2626';
                else if (isMedium) markerColor = '#e07f1f';
                
                L.circleMarker([displayLat, displayLng], {
                    radius: 8, 
                    fillColor: markerColor, 
                    color: '#ffffff', 
                    weight: 2, 
                    fillOpacity: 0.9
                }).addTo(map).bindPopup(`
                    <b>Mine ID:</b> ${insp.mine_id}<br>
                    <b>Status:</b> <span style="color: ${markerColor};">${insp.status || 'Active Violation'}</span><br>
                    <b>NRRI:</b> ${insp.nrri_score} | <b>NCRI:</b> ${insp.ncri_score}<br>
                    <b>Risk:</b> ${insp.risk_label}
                `);

                // Populate Alerts Panel
                activeAlertsCount++;
                let iconLetter = 'L';
                let iconClass = 'bg-green';
                if (isHigh) { iconLetter = 'H'; iconClass = 'bg-red'; }
                else if (isMedium) { iconLetter = 'M'; iconClass = 'bg-amber'; }

                const hazards = insp.ocr_data?.hazards ? insp.ocr_data.hazards.join(", ") : "Regulatory Violation";
                
                alertsList.innerHTML += `
                    <div class="alert-item">
                        <div class="alert-icon ${iconClass}" style="${!isHigh && !isMedium ? 'background-color: #16a34a; color: white;' : ''}">${iconLetter}</div>
                        <div class="alert-content">
                            <h4>${hazards}</h4>
                            <p>Mine ID: ${insp.mine_id} | OMSR: ${insp.omsr_score || 'N/A'}</p>
                            <span class="alert-tag">Auto-flagged from DB</span>
                        </div>
                    </div>
                `;
            }
        });

        // Update the counter and border color dynamically
        const alertSubtitle = document.querySelector('.alerts-wrapper .text-muted');
        const alertsWrapper = document.querySelector('.alerts-wrapper');

        if (activeAlertsCount === 0) {
            if (alertsWrapper) alertsWrapper.style.borderTopColor = '#16a34a'; 
            if (alertSubtitle) alertSubtitle.textContent = `0 active anomalies`;
            alertsList.innerHTML = `
                <div style="padding: 20px; display: flex; align-items: center; gap: 10px; color: #16a34a;">
                    <i class="fa-solid fa-shield-check" style="font-size: 1.5rem;"></i>
                    <strong>All active anomalies have been successfully resolved.</strong>
                </div>`;
        } else {
            if (alertsWrapper) alertsWrapper.style.borderTopColor = '#dc2626'; 
            if (alertSubtitle) alertSubtitle.textContent = `${activeAlertsCount} active anomalies`;
        }

        if (fitBounds) {
            if (bounds.length > 0) map.fitBounds(bounds, { padding: [50, 50] });
            else map.setView([23.75, 86.42], 5);
        }

    } catch (error) {
        console.error("Failed to load map data", error);
    }
}