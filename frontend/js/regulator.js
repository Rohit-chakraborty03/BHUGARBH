// frontend/js/regulator.js

let selectedTicketId = null;
let selectedMineId = null; // NEW: Track the Mine ID so we can hide it on the map later

document.addEventListener('DOMContentLoaded', async () => {
    const listEl = document.getElementById('pending-tickets-list');
    
    listEl.innerHTML = `
        <div class="ticket-list-header">
            <h3><i class="fa-solid fa-clipboard-check"></i> Pending Verification</h3>
        </div>
        <div style="padding: 25px; text-align: center; color: var(--navy-light);">
            <i class="fa-solid fa-circle-notch fa-spin"></i> Fetching pending tickets...
        </div>
    `;

    try {
        const res = await fetch('http://localhost:3000/api/tickets?status=Pending%20Verification');
        const pendingTickets = await res.json();
        
        listEl.innerHTML = `<div class="ticket-list-header"><h3><i class="fa-solid fa-clipboard-check"></i> Pending Verification</h3></div>`;
        
        if (pendingTickets.length === 0) {
            listEl.innerHTML += `<div style="padding: 20px; text-align: center; color: var(--navy-light);">No pending verification tickets.</div>`;
            return;
        }

        pendingTickets.forEach(tkt => {
            const hazardText = (tkt.ocr_data && tkt.ocr_data.hazards) ? tkt.ocr_data.hazards.join(", ") : "N/A";
            const certNo = (tkt.ocr_data && tkt.ocr_data.certificate_no) ? tkt.ocr_data.certificate_no : "Unknown Cert";
            const mineId = tkt.mine_id || "Unknown Mine";
            const contractorComment = tkt.contractor_comment || "No comment provided.";
            const proofUrl = tkt.proof_url || "";

            const div = document.createElement('div');
            div.className = 'ticket-item';
            div.innerHTML = `<h4>${hazardText}</h4><p>${certNo} | Mine: ${mineId}</p>`;
            div.onclick = () => loadTicket(tkt.id, hazardText, certNo, mineId, contractorComment, proofUrl, div);
            listEl.appendChild(div);
        });

    } catch (err) {
        listEl.innerHTML += `<div style="padding: 20px; text-align: center; color: #dc2626;"><i class="fa-solid fa-triangle-exclamation"></i> Failed to connect to server.</div>`;
    }
});

function loadTicket(id, hazardText, certNo, mineId, comment, proofUrl, element) {
    document.querySelectorAll('.ticket-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    
    selectedTicketId = id;
    selectedMineId = mineId; // Save this globally so the Approve button can grab it
    
    document.getElementById('r-ticket-id').textContent = `${certNo} | Mine: ${mineId}`;
    document.getElementById('r-hazard-title').textContent = hazardText;
    document.getElementById('r-comment').textContent = comment;
    document.getElementById('r-proof-img').src = proofUrl;
    
    document.getElementById('verify-panel').style.display = 'block';
}

document.getElementById('btn-approve').addEventListener('click', async () => {
    const btn = document.getElementById('btn-approve');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
    btn.disabled = true;
    
    try {
        const response = await fetch('http://localhost:3000/api/tickets/approve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ticket_id: selectedTicketId }) 
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // FRONTEND MEMORY HACK: Save the Mine ID to localStorage so the map hides it immediately
            const hiddenMines = JSON.parse(localStorage.getItem('hacked_resolved_mines') || '[]');
            if (!hiddenMines.includes(selectedMineId)) {
                hiddenMines.push(selectedMineId);
                localStorage.setItem('hacked_resolved_mines', JSON.stringify(hiddenMines));
            }

            const newRiskMsg = data.risk_label ? `\nNew Mine Risk Level: ${data.risk_label}` : '';
            alert("Approved! Issue closed." + newRiskMsg);
            location.reload();
        } else {
            throw new Error("Approval Failed");
        }
    } catch (e) {
        console.error(e);
        alert("Action failed. Check backend connection.");
    } finally {
        btn.innerHTML = '<i class="fa-solid fa-check-double"></i> Approve Fix';
        btn.disabled = false;
    }
});

document.getElementById('btn-reject').addEventListener('click', async () => {
    const reason = prompt("Enter reason for rejection:");
    if (!reason) return;

    try {
        const response = await fetch('http://localhost:3000/api/tickets/reject', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ticket_id: selectedTicketId, rejection_reason: reason })
        });

        if (response.ok) {
            alert("Ticket rejected. Sent back to contractor.");
            location.reload();
        }
    } catch (error) {
        console.error("Rejection Error:", error);
    }
});