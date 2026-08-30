// frontend/js/scanner.js

document.addEventListener('DOMContentLoaded', () => {
    const startBtn = document.getElementById('start-scan-btn');
    let html5QrcodeScanner;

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
        // 1. Pause the scanner so it doesn't fire multiple times rapidly
        html5QrcodeScanner.pause();
        
        // 2. Check if the guard selected Check-In or Check-Out
        const scanMode = document.querySelector('input[name="scan-mode"]:checked').value;
        
        // 3. Determine the correct hyphenated endpoint
        const endpoint = scanMode === 'checkin' 
            ? 'http://localhost:3000/api/attendance/check-in' 
            : 'http://localhost:3000/api/attendance/check-out';

        try {
            // 4. Send the scanned token to the backend
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qr_token: decodedText }) 
            });

            const data = await response.json();

            // Hide the default waiting screen
            document.getElementById('default-status').style.display = 'none';

            // 5. Handle Server Responses
            if (response.status === 201 || response.status === 200) {
                // SUCCESS
                document.getElementById('denied-status').style.display = 'none';
                document.getElementById('granted-status').style.display = 'flex';
                
                document.getElementById('scanned-message').textContent = data.message;
                
                if (scanMode === 'checkout' && data.shift_summary) {
                    const hours = data.shift_summary.duration_hours;
                    const otFlag = data.shift_summary.overtime_flagged ? "<br><strong style='color:red;'>[OVERTIME LOGGED]</strong>" : "";
                    document.getElementById('shift-details').innerHTML = `Shift Duration: ${hours} hrs ${otFlag}`;
                } else {
                    document.getElementById('shift-details').innerHTML = `Log time recorded securely.`;
                }

            } else {
                // FAILED (400, 404, 409 errors)
                document.getElementById('granted-status').style.display = 'none';
                document.getElementById('denied-status').style.display = 'flex';
                document.getElementById('error-message').textContent = data.message; 
            }

        } catch (error) {
            console.error('API Error:', error);
            alert("Could not connect to the attendance server.");
        }
    }

    function onScanFailure(error) {
        // Ignore continuous failure while searching for a QR code in the viewfinder
    }
});

// Global function to reset the UI so the guard can scan the next person
window.resetScannerUI = function() {
    document.getElementById('granted-status').style.display = 'none';
    document.getElementById('denied-status').style.display = 'none';
    document.getElementById('default-status').style.display = 'flex';
    
    // Resume the camera if it was initialized
    if (typeof html5QrcodeScanner !== 'undefined') {
        html5QrcodeScanner.resume();
    }
}