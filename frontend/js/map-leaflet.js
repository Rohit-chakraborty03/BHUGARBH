// frontend/js/map-leaflet.js

document.addEventListener('DOMContentLoaded', () => {
    const map = L.map('map-container', {
        zoomControl: true,
        scrollWheelZoom: false,
        zoomSnap: 0.1 
    });

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &middot; Ministry of Coal, GoI'
    }).addTo(map);

    const mapTitle = document.getElementById('map-title');
    const demoOverlay = document.getElementById('demo-overlay');

    // Comprehensive Database of Major Indian Coalfields (CIL Subsidiaries, SCCL, NLC)
    const indianCoalFields = [
        // Northern Coalfields (NCL)
        { name: "Singrauli Coalfield (NCL)", centerLat: 24.1230, centerLng: 82.4560, radius_km: 20, boundary: [ [24.20, 82.35], [24.22, 82.55], [24.05, 82.60], [24.00, 82.45], [24.08, 82.32] ] },
        
        // Bharat Coking Coal (BCCL)
        { name: "Jharia Coalfield (BCCL)", centerLat: 23.7500, centerLng: 86.4200, radius_km: 15, boundary: [ [23.82, 86.25], [23.84, 86.42], [23.79, 86.55], [23.70, 86.55], [23.65, 86.45], [23.68, 86.30] ] },
        
        // Eastern Coalfields (ECL)
        { name: "Raniganj Coalfield (ECL)", centerLat: 23.6100, centerLng: 87.1300, radius_km: 20, boundary: [ [23.70, 86.90], [23.75, 87.20], [23.60, 87.35], [23.50, 87.15], [23.55, 86.95] ] },
        { name: "Rajmahal Coalfield (ECL)", centerLat: 25.0200, centerLng: 87.3500, radius_km: 15, boundary: [ [25.10, 87.25], [25.12, 87.45], [24.95, 87.45], [24.92, 87.30] ] },
        
        // Central Coalfields (CCL)
        { name: "Bokaro Coalfield (CCL)", centerLat: 23.7900, centerLng: 85.9500, radius_km: 15, boundary: [ [23.85, 85.80], [23.88, 86.05], [23.75, 86.10], [23.70, 85.90] ] },
        { name: "North Karanpura (CCL)", centerLat: 23.8500, centerLng: 85.1000, radius_km: 20, boundary: [ [23.95, 84.95], [23.98, 85.25], [23.75, 85.25], [23.72, 85.00] ] },
        
        // Mahanadi Coalfields (MCL)
        { name: "Talcher Coalfield (MCL)", centerLat: 20.9500, centerLng: 85.2200, radius_km: 25, boundary: [ [21.05, 85.10], [21.10, 85.35], [20.85, 85.40], [20.80, 85.15] ] },
        { name: "Ib Valley Coalfield (MCL)", centerLat: 21.8100, centerLng: 83.9200, radius_km: 20, boundary: [ [21.90, 83.80], [21.95, 84.05], [21.70, 84.05], [21.68, 83.85] ] },
        
        // South Eastern Coalfields (SECL)
        { name: "Korba Coalfield (SECL)", centerLat: 22.3500, centerLng: 82.6800, radius_km: 20, boundary: [ [22.45, 82.55], [22.48, 82.80], [22.25, 82.85], [22.20, 82.60] ] },
        { name: "Mand-Raigarh (SECL)", centerLat: 22.2500, centerLng: 83.3500, radius_km: 25, boundary: [ [22.35, 83.20], [22.40, 83.50], [22.15, 83.55], [22.10, 83.25] ] },
        { name: "Sohagpur Coalfield (SECL)", centerLat: 23.3000, centerLng: 81.6500, radius_km: 20, boundary: [ [23.40, 81.50], [23.45, 81.80], [23.15, 81.80], [23.15, 81.55] ] },
        
        // Western Coalfields (WCL)
        { name: "Wardha Valley (WCL)", centerLat: 19.9500, centerLng: 79.1500, radius_km: 20, boundary: [ [20.05, 79.00], [20.10, 79.30], [19.85, 79.35], [19.80, 79.10] ] },
        { name: "Pench-Kanhan (WCL)", centerLat: 22.2000, centerLng: 78.7500, radius_km: 18, boundary: [ [22.28, 78.60], [22.30, 78.90], [22.10, 78.90], [22.10, 78.65] ] },
        
        // Singareni Collieries (SCCL - Telangana)
        { name: "Godavari Valley (SCCL)", centerLat: 18.7500, centerLng: 79.4800, radius_km: 25, boundary: [ [18.85, 79.35], [18.90, 79.65], [18.60, 79.65], [18.60, 79.35] ] },
        
        // NLC India (Tamil Nadu Lignite)
        { name: "Neyveli Lignite Field (NLC)", centerLat: 11.5300, centerLng: 79.4800, radius_km: 15, boundary: [ [11.60, 79.40], [11.62, 79.58], [11.45, 79.58], [11.45, 79.42] ] },
        
        // North Eastern Coalfields (NEC)
        { name: "Makum Coalfield (NEC)", centerLat: 27.2800, centerLng: 95.7300, radius_km: 12, boundary: [ [27.32, 95.65], [27.35, 95.80], [27.22, 95.82], [27.22, 95.68] ] }
    ];

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const userLat = position.coords.latitude;
                const userLng = position.coords.longitude;
                checkLocationAndRender(map, userLat, userLng, indianCoalFields, mapTitle, demoOverlay);
            },
            (error) => {
                const randomDemo = indianCoalFields[Math.floor(Math.random() * indianCoalFields.length)];
                triggerDemoMode(map, randomDemo, mapTitle, demoOverlay);
            },
            { enableHighAccuracy: true }
        );
    } else {
        const randomDemo = indianCoalFields[Math.floor(Math.random() * indianCoalFields.length)];
        triggerDemoMode(map, randomDemo, mapTitle, demoOverlay);
    }
});

function checkLocationAndRender(map, userLat, userLng, complexes, titleEl, overlayEl) {
    let activeComplex = null;

    for (const complex of complexes) {
        const distance = calculateDistance(userLat, userLng, complex.centerLat, complex.centerLng);
        if (distance <= complex.radius_km) {
            activeComplex = complex;
            break;
        }
    }

    if (activeComplex) {
        overlayEl.style.display = 'none';
        titleEl.innerHTML = `<span style="color: #138808;">Live: ${activeComplex.name}</span>`;
        applyShapeMask(map, activeComplex);
        L.marker([userLat, userLng]).addTo(map).bindPopup("<b>Your Active Field Location</b>").openPopup();
        
        fetchAndRenderSubMines(map, activeComplex.name, activeComplex.centerLat, activeComplex.centerLng);
    } else {
        const randomDemo = complexes[Math.floor(Math.random() * complexes.length)];
        triggerDemoMode(map, randomDemo, titleEl, overlayEl);
    }
}

function triggerDemoMode(map, demoComplex, titleEl, overlayEl) {
    overlayEl.style.display = 'flex';
    titleEl.textContent = "Demo: " + demoComplex.name;
    
    applyShapeMask(map, demoComplex);
    fetchAndRenderSubMines(map, demoComplex.name, demoComplex.centerLat, demoComplex.centerLng);
}

function applyShapeMask(map, fieldData) {
    const worldBounds = [ [90, -180], [90, 180], [-90, 180], [-90, -180] ];
    
    L.polygon([worldBounds, fieldData.boundary], {
        color: '#0B2447',    
        weight: 3,           
        fillColor: '#f1f2ef', 
        fillOpacity: 1       
    }).addTo(map);

    map.fitBounds(fieldData.boundary, { padding: [5, 5] }); 
    map.setMaxBounds(map.getBounds());
    map.options.minZoom = map.getZoom();
}

function fetchAndRenderSubMines(map, parentName, centerLat, centerLng) {
    // Dynamic mock sub-mines array structured for Dev 2's API & ML model
    const mockSubMines = [
        { 
            mine_name: `${parentName} — Block Alpha`, 
            parent_complex: parentName, 
            lat: centerLat + 0.02, 
            lng: centerLng - 0.03, 
            nrri_score: 85, 
            ncri_score: 82, 
            ml_risk_level: 0 
        },
        { 
            mine_name: `${parentName} — Block Beta`, 
            parent_complex: parentName, 
            lat: centerLat - 0.015, 
            lng: centerLng + 0.02, 
            nrri_score: 55, 
            ncri_score: 60, 
            ml_risk_level: 1 
        },
        { 
            mine_name: `${parentName} — Sector Gamma`, 
            parent_complex: parentName, 
            lat: centerLat + 0.04, 
            lng: centerLng + 0.04, 
            nrri_score: 25, 
            ncri_score: 30, 
            ml_risk_level: 2 
        }
    ];

    mockSubMines.forEach(subMine => {
        let markerColor;
        let statusText;
        
        if (subMine.ml_risk_level === 0) {
            markerColor = '#138808'; 
            statusText = 'Compliant';
        } else if (subMine.ml_risk_level === 1) {
            markerColor = '#e07f1f'; 
            statusText = 'Warning';
        } else {
            markerColor = '#d9381e'; 
            statusText = 'Critical Violation';
        }
        
        L.circleMarker([subMine.lat, subMine.lng], {
            radius: 8,
            fillColor: markerColor,
            color: '#ffffff',
            weight: 2,
            fillOpacity: 1
        }).addTo(map).bindPopup(`
            <div style="font-family: 'Space Grotesk', sans-serif;">
                <h4 style="margin: 0; font-size: 14px; color: #0B2447;">${subMine.mine_name}</h4>
                <p style="margin: 2px 0 8px 0; font-size: 10px; color: #64748b;">Parent: ${subMine.parent_complex}</p>
                <div style="font-family: 'IBM Plex Mono', monospace; font-size: 11px;">
                    <strong>NRRI:</strong> ${subMine.nrri_score} | <strong>NCRI:</strong> ${subMine.ncri_score}<br>
                    <strong>ML Status:</strong> <span style="color: ${markerColor}; font-weight: bold;">${statusText}</span>
                </div>
            </div>
        `);
    });
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}