// frontend/js/regulator.js

let selectedTicketId = null;

// Mock Data representing Rohit's DB response for Pending Verification tickets
const mockPendingTickets = [
    { 
        id: "TKT-103", 
        cert: "BHUGARBH-7731", 
        hazard: "Water Logging", 
        mine: "SECL-01", 
        comment: "Pumped out 4000L of water using high-capacity industrial pumps and secured the drainage pipeline.", 
        proof: "https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=500" 
    }
];

document.addEventListener('DOMContentLoaded', () => {
    const listEl = document.getElementById('pending-tickets-list');
    
    mockPendingTickets.forEach(tkt => {
        const div = document.createElement('div');
        div.className = 'ticket-item';
        div.innerHTML = `<h4>${tkt.hazard}</h4><p>${tkt.cert} | Mine: ${tkt.mine}</p>`;
        div.onclick = () => loadTicket(tkt, div);
        listEl.appendChild(div);
    });
});

function loadTicket(tkt, element) {
    document.querySelectorAll('.ticket-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    
    selectedTicketId = tkt.id;
    document.getElementById('r-ticket-id').textContent = `${tkt.cert} | Mine: ${tkt.mine}`;
    document.getElementById('r-hazard-title').textContent = tkt.hazard;
    document.getElementById('r-comment').textContent = tkt.comment;
    document.getElementById('r-proof-img').src = tkt.proof;
    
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
            body: JSON.stringify({ 
                ticket_id: selectedTicketId, 
                status: "Resolved" 
            })
        });
        
        if (response.ok) {
            alert("Approved! Issue closed and ML Risk Score recalculating.");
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
            body: JSON.stringify({ 
                ticket_id: selectedTicketId, 
                rejection_reason: reason 
            })
        });

        if (response.ok) {
            alert("Ticket rejected. Sent back to contractor.");
            location.reload();
        }
    } catch (error) {
        console.error("Rejection Error:", error);
    }
});