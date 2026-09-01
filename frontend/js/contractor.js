// frontend/js/contractor.js

let selectedTicketId = null;

// Geolocation state variables
let lastLat = null;
let lastLng = null;
let lastGpsAccuracy = null;
let lastGpsTimestamp = null; // Tracks the exact timestamp of the GPS lock
let geoResolved = false;

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Start Geolocation Tracking Immediately
    function resolveGeoFallback() {
        if (geoResolved) return;
        geoResolved = true;
        document.getElementById('c-latitude').placeholder = "GPS Unavailable";
        document.getElementById('c-longitude').placeholder = "GPS Unavailable";
        document.getElementById('c-timestamp').placeholder = "N/A";
    }

    if (navigator.geolocation) {
        setTimeout(resolveGeoFallback, 6000);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (geoResolved) return;
                geoResolved = true;
                lastLat = pos.coords.latitude.toFixed(6);
                lastLng = pos.coords.longitude.toFixed(6);
                lastGpsAccuracy = pos.coords.accuracy;
                
                // Capture the exact GPS lock timestamp
                const dateObj = new Date(pos.timestamp);
                lastGpsTimestamp = dateObj.toISOString();
                
                // Update the UI
                document.getElementById('c-latitude').value = lastLat;
                document.getElementById('c-longitude').value = lastLng;
                document.getElementById('c-timestamp').value = dateObj.toLocaleTimeString(); 
            }, 
            (err) => {
                console.warn("GPS Unavailable:", err.message);
                resolveGeoFallback();
            }, 
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
        );
    } else {
        resolveGeoFallback();
    }

    // 2. Fetch Open Tickets from Backend
    const listEl = document.getElementById('open-tickets-list');
    listEl.innerHTML = `
        <div class="ticket-list-header">
            <h3><i class="fa-solid fa-inbox"></i> Open Hazards</h3>
        </div>
        <div style="padding: 25px; text-align: center; color: var(--navy-light);">
            <i class="fa-solid fa-circle-notch fa-spin"></i> Fetching live tickets...
        </div>
    `;

    try {
        const res = await fetch('http://localhost:3000/api/tickets?status=Open');
        const openTickets = await res.json();
        
        listEl.innerHTML = `<div class="ticket-list-header"><h3><i class="fa-solid fa-inbox"></i> Open Hazards</h3></div>`;
        
        if (openTickets.length === 0) {
            listEl.innerHTML += `<div style="padding: 20px; text-align: center; color: var(--navy-light);">No open tickets found.</div>`;
            return;
        }

        openTickets.forEach(tkt => {
            const hazardText = (tkt.ocr_data && tkt.ocr_data.hazards) ? tkt.ocr_data.hazards.join(", ") : "N/A";
            const certNo = (tkt.ocr_data && tkt.ocr_data.certificate_no) ? tkt.ocr_data.certificate_no : "Unknown Cert";
            const mineId = tkt.mine_id || "Unknown Mine";

            const div = document.createElement('div');
            div.className = 'ticket-item';
            div.innerHTML = `<h4>${hazardText}</h4><p>${certNo} | Mine: ${mineId}</p>`;
            div.onclick = () => loadTicket(tkt.id, hazardText, certNo, mineId, div);
            listEl.appendChild(div);
        });
    } catch (err) {
        listEl.innerHTML += `<div style="padding: 20px; text-align: center; color: #dc2626;"><i class="fa-solid fa-triangle-exclamation"></i> Failed to connect to server.</div>`;
    }
});

function loadTicket(id, hazardText, certNo, mineId, element) {
    document.querySelectorAll('.ticket-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    
    selectedTicketId = id;
    document.getElementById('c-ticket-id').textContent = `${certNo} | Mine: ${mineId}`;
    document.getElementById('c-hazard-title').textContent = hazardText;
    document.getElementById('fix-form-panel').style.display = 'block';
}

// 3. High-contrast geo watermark generator
function applyWatermarkToImage(file, latStr, lngStr, accuracy, timestamp) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);

            const barHeight = Math.max(60, Math.round(canvas.height * 0.09));
            const fontSize = Math.round(barHeight * 0.30);
            const padding = Math.round(barHeight * 0.15);

            ctx.fillStyle = "#000000";
            ctx.fillRect(0, canvas.height - barHeight, canvas.width, barHeight);

            ctx.fillStyle = "#FFFFFF";
            ctx.font = `${fontSize}px monospace`;
            ctx.textBaseline = "top";

            const latText = `LAT: ${latStr || "N/A"}`;
            const lngText = `LNG: ${lngStr || "N/A"}`;
            const accText = `ACC: ${accuracy != null ? Math.round(accuracy) + "m" : "N/A"}`;
            const timeText = `TIME: ${timestamp || new Date().toISOString()}`;

            const col1X = padding;
            const col2X = canvas.width * 0.52;
            const row1Y = canvas.height - barHeight + padding;
            const row2Y = row1Y + fontSize + 6;

            ctx.fillText(latText, col1X, row1Y);
            ctx.fillText(lngText, col1X, row2Y);
            ctx.fillText(accText, col2X, row1Y);
            ctx.fillText(timeText, col2X, row2Y);

            URL.revokeObjectURL(objectUrl);

            canvas.toBlob((blob) => {
                if (blob) {
                    resolve({ blob });
                } else {
                    reject(new Error("Canvas toBlob failed"));
                }
            }, "image/jpeg", 0.92);
        };
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = objectUrl;
    });
}

// 4. Handle Submission
document.getElementById('btn-submit-fix').addEventListener('click', async () => {
    const comment = document.getElementById('contractor-comment').value.trim();
    const fileInput = document.getElementById('contractor-proof');
    const btn = document.getElementById('btn-submit-fix');

    if (!comment || fileInput.files.length === 0) {
        return alert("Please provide both a comment and photo evidence.");
    }

    btn.innerHTML = '<i class="fa-solid fa-cog fa-spin"></i> Stamping Geo-Signature...';
    btn.disabled = true;
    
    try {
        // Apply the watermark to the uploaded file using the stored GPS variables
        const { blob: watermarkedBlob } = await applyWatermarkToImage(fileInput.files[0], lastLat, lastLng, lastGpsAccuracy, lastGpsTimestamp);
        
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';

        const formData = new FormData();
        formData.append("ticket_id", selectedTicketId);
        formData.append("comment", comment);
        // Send the watermarked blob instead of the raw file
        formData.append("proof_image", watermarkedBlob, "resolution_proof.jpg");

        const response = await fetch('http://localhost:3000/api/tickets/fix', { 
            method: 'POST', 
            body: formData 
        });
        
        if (response.ok) {
            alert("Success! Secure Resolution sent to Regulator.");
            location.reload(); 
        } else {
            throw new Error("Upload Failed");
        }
    } catch (e) {
        console.error(e);
        alert("Upload Failed. Check backend connection.");
    } finally {
        btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Submit for Verification';
        btn.disabled = false;
    }
});