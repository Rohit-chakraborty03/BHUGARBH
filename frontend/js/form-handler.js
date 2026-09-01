// frontend/js/form-handler.js

document.addEventListener('DOMContentLoaded', () => {
    // 1. UI Elements
    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const documentPreview = document.getElementById('document-preview');
    const resetBtn = document.getElementById('reset-upload');
    const submitBtn = document.getElementById('submit-btn');
    const syncBtn = document.getElementById('sync-btn');
    const overlay = document.getElementById('processing-overlay');
    const statusBadge = document.getElementById('ocr-status');
    const formModeRadios = document.querySelectorAll('input[name="form-mode"]');
    const hazardCheckboxes = document.querySelectorAll('input[name="hazards"]');
    
    let currentImageBase64 = null; 
    let currentUploadedUrl = null;
    let watermarkedBlob = null; // NEW: holds the watermarked image for Live Complaint uploads
    let geoMismatchFlag = null; // NEW
    // remember last known-good coordinates so switching modes doesn't lose them
    let lastLat = null;
    let lastLng = null;
    let lastGpsAccuracy = null;   // NEW
    let lastGpsTimestamp = null;  // NEW

    // 2. Initialize IndexedDB for Capacitor Offline Queue
    let db;
    const request = indexedDB.open("BhugarbhOfflineForms", 1);
    
    request.onupgradeneeded = (e) => {
        db = e.target.result;
        if (!db.objectStoreNames.contains("pending_inspections")) {
            db.createObjectStore("pending_inspections", { keyPath: "id", autoIncrement: true });
        }
    };
    
    request.onsuccess = (e) => {
        db = e.target.result;
        checkOfflineQueue();
    };

    // 3. Network Status Monitoring
    function updateNetworkStatus() {
        const statusEl = document.getElementById('network-status');
        if (navigator.onLine) {
            statusEl.innerHTML = '<i class="fa-solid fa-wifi"></i> Online';
            statusEl.style.color = '#16a34a';
            checkOfflineQueue();
        } else {
            statusEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Offline (Caching)';
            statusEl.style.color = '#dc2626';
        }
    }
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    updateNetworkStatus();

    // 4. Geolocation Tracking (Fast Network Positioning)
    let geoResolved = false;

    function resolveGeoFallback() {
        if (geoResolved) return;
        geoResolved = true;
        document.getElementById('latitude').value = "";
        document.getElementById('longitude').value = "";
        document.getElementById('latitude').placeholder = "GPS Unavailable";
        document.getElementById('longitude').placeholder = "GPS Unavailable";
    }

    if (navigator.geolocation) {
        setTimeout(resolveGeoFallback, 6000);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (geoResolved) return;
                geoResolved = true;
                lastLat = pos.coords.latitude.toFixed(6);
                lastLng = pos.coords.longitude.toFixed(6);
                lastGpsAccuracy = pos.coords.accuracy;                    // NEW
                lastGpsTimestamp = new Date(pos.timestamp).toISOString(); // NEW
                document.getElementById('latitude').value = lastLat;
                document.getElementById('longitude').value = lastLng;
            }, 
            (err) => {
                console.warn("GPS Unavailable:", err.message);
                resolveGeoFallback();
            }, 
            { 
                enableHighAccuracy: false, 
                timeout: 5000, 
                maximumAge: Infinity 
            }
        );
    } else {
        resolveGeoFallback();
    }

    // 5. Mode Toggling
    formModeRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            const mode = e.target.value;
            if (mode === 'ocr_report') {
                document.getElementById('ocr-fields').style.display = 'grid';
                document.getElementById('complaint-fields').style.display = 'none';
                document.getElementById('upload-instruction').innerText = "Drag & drop scanned certificate here";
                document.getElementById('upload-icon-visual').className = "fa-solid fa-file-lines upload-icon";
                
                document.getElementById('nrri_score').value = "";
                document.getElementById('ncri_score').value = "";
                document.getElementById('nrri_score').readOnly = false;
                document.getElementById('ncri_score').readOnly = false;
                document.getElementById('mine_id').required = true;

                fileInput.removeAttribute('capture'); // NEW: scanned reports may come from gallery/file picker
            } else {
                document.getElementById('ocr-fields').style.display = 'none';
                document.getElementById('complaint-fields').style.display = 'grid';
                document.getElementById('upload-instruction').innerText = "Tap to open camera (live capture only)";
                document.getElementById('upload-icon-visual').className = "fa-solid fa-camera upload-icon";
                
                document.getElementById('cert_no').value = "BHUGARBH-" + Date.now();
                document.getElementById('nrri_score').readOnly = true;
                document.getElementById('ncri_score').readOnly = true;
                document.getElementById('mine_id').required = false;
                calculateHazardScores();

                fileInput.setAttribute('capture', 'environment'); // NEW: forces live camera on supporting devices; on desktops without a camera, browsers fall back to the normal file picker
            }
            resetUploadState();
        });
    });

    // 6. Automated Hazard Scoring (Live Complaint Mode)
    hazardCheckboxes.forEach(cb => {
        cb.addEventListener('change', calculateHazardScores);
    });

    function calculateHazardScores() {
        if (document.querySelector('input[name="form-mode"]:checked').value !== 'new_complaint') return;
        let totalNrri = 0; 
        let totalNcri = 100; 
        hazardCheckboxes.forEach(cb => {
            if (cb.checked) {
                totalNrri += parseInt(cb.dataset.nrri);
                totalNcri += parseInt(cb.dataset.ncri);
            }
        });
        document.getElementById('nrri_score').value = Math.min(totalNrri, 100);
        document.getElementById('ncri_score').value = Math.max(totalNcri, 0);
    }

    // NEW: draws a high-contrast watermark bar (lat/lng/accuracy/timestamp)
    // onto the captured photo before it's uploaded. Solid black background
    // behind white monospace text keeps this region reliably readable by
    // the existing OpenCV threshold + EasyOCR pipeline regardless of what
    // the photo behind it looks like.
    function applyWatermarkToImage(file, latStr, lngStr, accuracy) {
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
                const timeText = `TIME: ${new Date().toISOString()}`;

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
                        resolve({ blob, dataUrl: canvas.toDataURL("image/jpeg", 0.92) });
                    } else {
                        reject(new Error("Canvas toBlob failed"));
                    }
                }, "image/jpeg", 0.92);
            };

            img.onerror = () => reject(new Error("Failed to load image for watermarking"));
            img.src = objectUrl;
        });
    }

    // 7. Image Handling (Base64 for offline, Cloudinary for online)
    uploadZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) processSelectedFile(e.target.files[0]);
    });

    function processSelectedFile(file) {
        const mode = document.querySelector('input[name="form-mode"]:checked').value;

        if (mode === 'ocr_report') {
            // Old Paper Report flow — unchanged
            const reader = new FileReader();
            reader.onload = async (e) => {
                currentImageBase64 = e.target.result;
                documentPreview.src = currentImageBase64;
                uploadZone.style.display = 'none';
                previewContainer.style.display = 'flex';

                if (navigator.onLine) {
                    await extractOcrData(file);
                } else {
                    alert("OCR processing requires an active internet connection.");
                    resetUploadState();
                }
            };
            reader.readAsDataURL(file);
            return;
        }

        // Live Complaint flow — watermark before anything else
        uploadZone.style.display = 'none';
        previewContainer.style.display = 'flex';
        overlay.style.display = 'flex';
        statusBadge.textContent = "Stamping geo-watermark...";

        const latStr = document.getElementById('latitude').value || null;
        const lngStr = document.getElementById('longitude').value || null;

        applyWatermarkToImage(file, latStr, lngStr, lastGpsAccuracy)
            .then(({ blob, dataUrl }) => {
                watermarkedBlob = blob;
                currentImageBase64 = dataUrl; // so offline queue also stores the watermarked version
                documentPreview.src = dataUrl;

                overlay.style.display = 'none';
                statusBadge.textContent = "Evidence Captured (Ready to Save)";
                statusBadge.style.color = "var(--indiagreen)";
                submitBtn.disabled = false;
            })
            .catch((err) => {
                console.error("Watermarking failed:", err);
                overlay.style.display = 'none';
                statusBadge.textContent = "Failed to process image.";
                statusBadge.style.color = "red";
                resetUploadState();
            });
    }

    async function extractOcrData(file) {
        overlay.style.display = 'flex';
        statusBadge.textContent = "Extracting OCR Data...";
        
        const formData = new FormData();
        formData.append("document", file);
        formData.append("mode", "ocr_report");

        try {
            const response = await fetch("http://localhost:3000/api/inspections/upload", {
                method: "POST",
                body: formData
            });
            const data = await response.json();

            if (response.ok) {
                currentUploadedUrl = data.document_url; 
                overlay.style.display = 'none';
                statusBadge.textContent = "Data Extracted";
                statusBadge.style.color = "var(--indiagreen)";
                submitBtn.disabled = false;

                if (data.extracted_data) {
                    document.getElementById('mine_id').value = data.extracted_data.mine_id || "";
                    document.getElementById('inspector_name').value = data.extracted_data.inspector_name || "";
                    document.getElementById('inspection_date').value = data.extracted_data.inspection_date || "";
                    document.getElementById('minor_violations').value = data.extracted_data.minor_violations || 0;
                    
                    // NEW: Grab the newly extracted NRRI and NCRI scores from Python and put them in our frontend boxes!
                    document.getElementById('nrri_score').value = data.extracted_data.nrri || "";
                    document.getElementById('ncri_score').value = data.extracted_data.ncri || "";
                }
            } else {
                throw new Error("Upload Failed");
            }
        } catch (error) {
            overlay.style.display = 'none';
            statusBadge.textContent = "Server unreachable.";
            statusBadge.style.color = "red";
        }
    }

    resetBtn.addEventListener('click', resetUploadState);

    function resetUploadState() {
        uploadZone.style.display = 'flex';
        previewContainer.style.display = 'none';
        submitBtn.disabled = true;
        document.getElementById('compliance-form').reset();

        if (lastLat !== null && lastLng !== null) {
            document.getElementById('latitude').value = lastLat;
            document.getElementById('longitude').value = lastLng;
        } else if (geoResolved) {
            document.getElementById('latitude').placeholder = "GPS Unavailable";
            document.getElementById('longitude').placeholder = "GPS Unavailable";
        }
        
        if (document.querySelector('input[name="form-mode"]:checked').value === 'new_complaint') {
            document.getElementById('cert_no').value = "BHUGARBH-" + Date.now();
        }
        
        currentImageBase64 = null;
        currentUploadedUrl = null;
        watermarkedBlob = null; // NEW
        geoMismatchFlag = null; // NEW
        statusBadge.textContent = "Awaiting document...";
        statusBadge.style.color = "inherit";
    }

    // 8. Form Submission (Routing to IndexedDB or PostgreSQL)
    submitBtn.addEventListener('click', async (e) => {
        e.preventDefault();

        const form = document.getElementById('compliance-form');
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...';
        
        const mode = document.querySelector('input[name="form-mode"]:checked').value;
        const mineId = mode === 'ocr_report' ? document.getElementById('mine_id').value : document.getElementById('live_mine_id').value;
        
        let ocrDataPayload = {};
        if (mode === 'ocr_report') {
            ocrDataPayload = {
                type: "Historical Report",
                inspector_name: document.getElementById('inspector_name').value,
                inspection_date: document.getElementById('inspection_date').value,
                minor_violations: document.getElementById('minor_violations').value
            };
        } else {
            const selectedHazards = Array.from(document.querySelectorAll('input[name="hazards"]:checked')).map(cb => cb.value);
            ocrDataPayload = {
                type: "Live Complaint",
                certificate_no: document.getElementById('cert_no').value,
                hazards: selectedHazards
            };
            
            // Upload Live Complaint image ONLY on submit — now uploads the
            // watermarked blob instead of the raw camera file, if available
            if (navigator.onLine && (watermarkedBlob || fileInput.files.length > 0) && !currentUploadedUrl) {
                const formData = new FormData();
                const uploadPayload = watermarkedBlob || fileInput.files[0]; // NEW: prefer watermarked version
                formData.append("document", uploadPayload, "live_complaint_evidence.jpg");
                formData.append("mode", "new_complaint"); // NEW
                formData.append("latitude", document.getElementById('latitude').value || ""); // NEW
                formData.append("longitude", document.getElementById('longitude').value || ""); // NEW
                try {
                    const uploadRes = await fetch("http://localhost:3000/api/inspections/upload", {
                        method: "POST",
                        body: formData
                    });
                    const uploadData = await uploadRes.json();
                    
                    if (uploadRes.ok) {
                        currentUploadedUrl = uploadData.document_url;
                        geoMismatchFlag = uploadData.geo_mismatch; // NEW
                    } else if (uploadData.python_error) {
                        console.warn("Python OCR skipped for hazard photo.");
                        currentUploadedUrl = uploadData.document_url || null;
                    }
                } catch (err) {
                    console.log("Image upload failed during submit, switching to offline cache.");
                }
            }
        }

        let latVal = parseFloat(document.getElementById('latitude').value);
        let lngVal = parseFloat(document.getElementById('longitude').value);

        const payload = {
            mine_id: mineId || "UNKNOWN",
            latitude: isNaN(latVal) ? null : latVal,
            longitude: isNaN(lngVal) ? null : lngVal,
            gps_accuracy: lastGpsAccuracy != null ? lastGpsAccuracy : null,     // NEW
            gps_timestamp: lastGpsTimestamp || null,                            // NEW
            geo_mismatch: geoMismatchFlag, // NEW
            nrri_score: parseFloat(document.getElementById('nrri_score').value) || 0,
            ncri_score: parseFloat(document.getElementById('ncri_score').value) || 0,
            document_url: currentUploadedUrl || null, 
            image_base64: currentImageBase64 || null, 
            ocr_data: ocrDataPayload,
            offline_created_at: new Date().toISOString()
        };

        if (navigator.onLine) {
            await submitToPostgres(payload);
        } else {
            saveToIndexedDB(payload);
        }
    });

    async function submitToPostgres(payload) {
        try {
            const response = await fetch("http://localhost:3000/api/inspections/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                submitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Synced to Database';
                submitBtn.style.backgroundColor = 'var(--indiagreen)';
                setTimeout(() => {
                    submitBtn.innerHTML = '<i class="fa-solid fa-server"></i> Submit Record';
                    submitBtn.style.backgroundColor = 'var(--navy)';
                    resetUploadState();
                }, 2000);
            } else {
                const errorData = await response.json();
                console.error("DB REJECTED PAYLOAD:", errorData);
                alert("Database Error: " + (errorData.details || errorData.message));
                throw new Error("DB Save Failed");
            }
        } catch (error) {
            console.log("Saving to offline queue due to network/DB error.");
            saveToIndexedDB(payload);
        }
    }

    // 9. Offline Storage & Background Sync
    function saveToIndexedDB(payload) {
        const tx = db.transaction("pending_inspections", "readwrite");
        const store = tx.objectStore("pending_inspections");
        store.add(payload);

        tx.oncomplete = () => {
            submitBtn.innerHTML = '<i class="fa-solid fa-box-archive"></i> Saved Offline';
            submitBtn.style.backgroundColor = '#d97706';
            checkOfflineQueue();
            
            setTimeout(() => {
                submitBtn.innerHTML = '<i class="fa-solid fa-server"></i> Submit Record';
                submitBtn.style.backgroundColor = 'var(--navy)';
                resetUploadState();
            }, 2000);
        };
    }

    function checkOfflineQueue() {
        if (!db) return;
        const tx = db.transaction("pending_inspections", "readonly");
        const store = tx.objectStore("pending_inspections");
        const countRequest = store.count();
        
        countRequest.onsuccess = () => {
            if (countRequest.result > 0) {
                syncBtn.style.display = 'block';
                syncBtn.innerHTML = `<i class="fa-solid fa-rotate"></i> Sync ${countRequest.result} Offline Reports`;
            } else {
                syncBtn.style.display = 'none';
            }
        };
    }

    syncBtn.addEventListener('click', async () => {
        if (!navigator.onLine) {
            alert("Internet required to sync offline records.");
            return;
        }

        syncBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Syncing...';
        
        const tx = db.transaction("pending_inspections", "readwrite");
        const store = tx.objectStore("pending_inspections");
        const getAllRequest = store.getAll();

        getAllRequest.onsuccess = async () => {
            const records = getAllRequest.result;
            for (const record of records) {
                
                if (!record.document_url && record.image_base64) {
                    try {
                        const blob = await (await fetch(record.image_base64)).blob();
                        const formData = new FormData();
                        formData.append("document", blob, "offline_capture.jpg");
                        
                        const uploadRes = await fetch("http://localhost:3000/api/inspections/upload", {
                            method: "POST",
                            body: formData
                        });
                        const uploadData = await uploadRes.json();
                        if (uploadRes.ok) record.document_url = uploadData.document_url;
                    } catch (err) {
                        continue; 
                    }
                }

                delete record.image_base64; 

                try {
                    const response = await fetch("http://localhost:3000/api/inspections/submit", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(record)
                    });

                    if (response.ok) {
                        db.transaction("pending_inspections", "readwrite")
                          .objectStore("pending_inspections")
                          .delete(record.id);
                    }
                } catch (err) {
                    console.error("Failed to sync record", err);
                }
            }
            checkOfflineQueue();
        };
    });
});