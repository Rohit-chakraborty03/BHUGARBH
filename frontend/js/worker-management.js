// frontend/js/worker-management.js

document.addEventListener('DOMContentLoaded', () => {
    
    // --- PART 1: REGISTER WORKER (Sending to Rohit's Backend) ---
    const regForm = document.getElementById('registration-form');
    
    regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = document.getElementById('submit-reg-btn');
        const originalText = submitBtn.innerHTML;
        
        submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...';
        submitBtn.disabled = true;

        const requestData = {
            name: document.getElementById('reg_name').value.trim(),
            phone_number: document.getElementById('reg_phone').value.trim(),
            mine_id: document.getElementById('reg_mine_id').value.trim(),
            contractor_name: document.getElementById('reg_contractor').value.trim()
        };

        try {
            const response = await fetch('http://localhost:3000/api/worker/register', { 
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestData)
            });

            const data = await response.json();

            if (response.status === 200) {
                const successBox = document.getElementById('reg-success-msg');
                
                // UPDATED: Now displaying the actual ID Rohit generated!
                successBox.innerHTML = `
                    <i class="fa-solid fa-check-circle"></i> Registered Successfully!<br>
                    <strong>Worker ID: ${data.employee_id}</strong>
                `;
                successBox.style.display = 'block';
                
                regForm.reset();
                
                // Keep the success message on screen a bit longer so the admin can copy the ID
                setTimeout(() => {
                    successBox.style.display = 'none';
                }, 8000); 
                
            } else {
                alert("Error: " + data.message);
            }
        } catch (error) {
            console.error('API Error:', error);
            alert("Failed to connect to the server. Check your browser console for details.");
        } finally {
            submitBtn.innerHTML = originalText;
            submitBtn.disabled = false;
        }
    });

    // --- PART 2: GENERATE PASS (Searching the DB) ---
    const searchForm = document.getElementById('search-worker-form');
    
    searchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const searchBtn = document.getElementById('search-btn');
        const workerId = document.getElementById('worker_search_id').value.trim();
        
        searchBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Searching...';
        searchBtn.disabled = true;

        try {
            // Making a real GET request to Rohit's new search route
            const response = await fetch(`http://localhost:3000/api/worker/${workerId}`);
            const data = await response.json();

            if (response.status === 200) {
                document.getElementById('id-card-wrapper').style.display = 'flex';
                
                // Injecting REAL data from PostgreSQL into the HTML
                document.getElementById('pass-name').textContent = data.worker.name;
                document.getElementById('pass-id').textContent = data.worker.employee_id;
                document.getElementById('pass-contractor').textContent = data.worker.contractor_name;
                
                // Generating the QR Code using the REAL hidden qr_token
                document.getElementById('pass-qr-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${data.worker.qr_token}`;
            } else {
                alert("Database Error: " + data.message);
                document.getElementById('id-card-wrapper').style.display = 'none';
            }
        } catch (error) {
            console.error('API Error:', error);
            alert("Could not fetch data. Ensure Rohit's GET route is running.");
        } finally {
            searchBtn.innerHTML = 'Search';
            searchBtn.disabled = false;
        }
    });
});