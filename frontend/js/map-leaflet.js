document.addEventListener('DOMContentLoaded', () => {
    const map = L.map('map-container', { zoomControl: true, scrollWheelZoom: false, zoomSnap: 0.1 });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}').addTo(map);

    fetchLiveMapAndAlerts(map);
});

async function fetchLiveMapAndAlerts(map) {
    try {
        const response = await fetch("http://localhost:3000/api/dashboard/map-data");
        const data = await response.json();
        
        const bounds = [];
        const alertsList = document.querySelector('.alerts-list');
        alertsList.innerHTML = '';

        if (data.inspections.length === 0) {
            alertsList.innerHTML = '<p style="padding: 20px;">No recent alerts.</p>';
            map.setView([23.75, 86.42], 5); // Default India view
            return;
        }

        data.inspections.forEach(insp => {
            const riskLabel = insp.risk_label || ""; // NEW: guard against null/undefined rows

            if (insp.latitude && insp.longitude) {
                bounds.push([insp.latitude, insp.longitude]);
                
                let markerColor = riskLabel.includes("High") ? '#d9381e' : (riskLabel.includes("Medium") ? '#e07f1f' : '#138808');
                
                L.circleMarker([insp.latitude, insp.longitude], {
                    radius: 8, fillColor: markerColor, color: '#ffffff', weight: 2, fillOpacity: 1
                }).addTo(map).bindPopup(`
                    <b>Mine ID:</b> ${insp.mine_id}<br>
                    <b>NRRI:</b> ${insp.nrri_score} | <b>NCRI:</b> ${insp.ncri_score}<br>
                    <b>Risk:</b> ${insp.risk_label}
                `);
            }

            // Populate Alerts Panel
            if (riskLabel.includes("High") || riskLabel.includes("Medium")) {
                const isHigh = riskLabel.includes("High");
                const hazards = insp.ocr_data?.hazards ? insp.ocr_data.hazards.join(", ") : "Regulatory Violation";
                
                alertsList.innerHTML += `
                    <div class="alert-item">
                        <div class="alert-icon ${isHigh ? 'bg-red' : 'bg-amber'}">${isHigh ? 'H' : 'M'}</div>
                        <div class="alert-content">
                            <h4>${hazards}</h4>
                            <p>Mine ID: ${insp.mine_id} | OMSR: ${insp.omsr_score}</p>
                            <span class="alert-tag">Auto-flagged from DB</span>
                        </div>
                    </div>
                `;
            }
        });

        if (bounds.length > 0) map.fitBounds(bounds, { padding: [50, 50] });

    } catch (error) {
        console.error("Failed to load map data", error);
    }
}