let html5QrcodeScanner;
let lastScannedText = "";
let lastScanTime = 0;

document.addEventListener('DOMContentLoaded', () => {
    const startBtn = document.getElementById('start-scan-btn');
    const radioButtons = document.querySelectorAll('input[name="scan-mode"]');

    // Automatically reset the scanner UI if the inspector switches scan modes
    radioButtons.forEach(radio => {
        radio.addEventListener('change', () => {
            window.resetScannerUI();
        });
    });

    startBtn.addEventListener('click', () => {
        startBtn.style.display = 'none';

        html5QrcodeScanner = new Html5QrcodeScanner(
            "reader", 
            { fps: 10, qrbox: { width: 250, height: 250 } }, 
            false
        );

        html5QrcodeScanner.render(onScanSuccess, onScanFailure);
    });

    async function onScanSuccess(decodedText, decodedResult) {
        const now = Date.now();
        
        // DEBOUNCE LOGIC: Prevent rapid-fire API calls if the same QR is held in front of the camera
        // If it's the exact same QR code scanned within 3 seconds, ignore it.
        if (decodedText === lastScannedText && (now - lastScanTime) < 3000) {
            return; 
        }
        
        lastScannedText = decodedText;
        lastScanTime = now;
        
        const scanMode = document.querySelector('input[name="scan-mode"]:checked').value;
        
        let endpoint = "";
        let payload = { qr_token: decodedText };

        if (scanMode === 'surface_in') {
            endpoint = 'http://localhost:3000/api/attendance/check-in'; 
        } else if (scanMode === 'surface_out') {
            endpoint = 'http://localhost:3000/api/attendance/check-out';
        } else if (scanMode === 'underground_in' || scanMode === 'underground_out') {
            endpoint = 'http://localhost:3000/api/attendance/underground-scan';
            payload.scan_type = scanMode;
        }

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload) 
            });

            const data = await response.json();

            document.getElementById('default-status').style.display = 'none';

            if (response.ok || response.status === 201 || response.status === 200) {
                document.getElementById('denied-status').style.display = 'none';
                document.getElementById('granted-status').style.display = 'flex';
                
                document.getElementById('scanned-message').textContent = data.message;
                
                if (scanMode === 'surface_out' && data.shift_summary) {
                    const hours = data.shift_summary.duration_hours;
                    const otFlag = data.shift_summary.overtime_flagged ? "<br><strong style='color:red;'>[OVERTIME LOGGED]</strong>" : "";
                    document.getElementById('shift-details').innerHTML = `Shift Duration: ${hours} hrs ${otFlag}`;
                } else if (data.current_count !== undefined) {
                    document.getElementById('shift-details').innerHTML = `Live Underground Headcount: <strong>${data.current_count}</strong>`;
                } else {
                    document.getElementById('shift-details').innerHTML = `Log time recorded securely.`;
                }

            } else {
                document.getElementById('granted-status').style.display = 'none';
                document.getElementById('denied-status').style.display = 'flex';
                
                let errorText = data.message;
                if (data.current_count !== undefined) {
                    errorText += ` (Current Count: ${data.current_count})`;
                }
                document.getElementById('error-message').textContent = errorText; 
            }

        } catch (error) {
            console.error('API Error:', error);
            document.getElementById('default-status').style.display = 'none';
            document.getElementById('granted-status').style.display = 'none';
            document.getElementById('denied-status').style.display = 'flex';
            document.getElementById('error-message').textContent = "Network error. Backend unreachable.";
        }
    }

    function onScanFailure(error) {
        // Ignored
    }
});

window.resetScannerUI = function() {
    document.getElementById('granted-status').style.display = 'none';
    document.getElementById('denied-status').style.display = 'none';
    document.getElementById('default-status').style.display = 'flex';
    
    // Clear the cache so the exact same worker can be scanned immediately again if needed
    lastScannedText = "";
    lastScanTime = 0;
}