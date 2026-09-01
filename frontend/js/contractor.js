// frontend/js/contractor.js

let selectedTicketId = null;

// Mock Data representing Rohit's DB response for Open tickets
const mockOpenTickets = [
    { id: "TKT-101", cert: "BHUGARBH-8841", hazard: "Missing Safety Gear (PPE)", mine: "SECL-01" },
    { id: "TKT-102", cert: "BHUGARBH-9922", hazard: "Inadequate Roof Propping", mine: "JYN-04" }
];

document.addEventListener('DOMContentLoaded', () => {
    const listEl = document.getElementById('open-tickets-list');
    
    // Populate the ticket list
    mockOpenTickets.forEach(tkt => {
        const div = document.createElement('div');
        div.className = 'ticket-item';
        div.innerHTML = `<h4>${tkt.hazard}</h4><p>${tkt.cert} | Mine: ${tkt.mine}</p>`;
        div.onclick = () => loadTicket(tkt, div);
        listEl.appendChild(div);
    });
});

function loadTicket(tkt, element) {
    // Highlight selected ticket
    document.querySelectorAll('.ticket-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    
    // Fill right panel data
    selectedTicketId = tkt.id;
    document.getElementById('c-ticket-id').textContent = `${tkt.cert} | Mine: ${tkt.mine}`;
    document.getElementById('c-hazard-title').textContent = tkt.hazard;
    document.getElementById('fix-form-panel').style.display = 'block';
}

document.getElementById('btn-submit-fix').addEventListener('click', async () => {
    const comment = document.getElementById('contractor-comment').value.trim();
    const fileInput = document.getElementById('contractor-proof');
    const btn = document.getElementById('btn-submit-fix');

    if (!comment || fileInput.files.length === 0) {
        return alert("Please provide both a comment and photo evidence.");
    }

    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';
    btn.disabled = true;
    
    const formData = new FormData();
    formData.append("ticket_id", selectedTicketId);
    formData.append("comment", comment);
    formData.append("proof_image", fileInput.files[0]);

    try {
        const response = await fetch('http://localhost:3000/api/tickets/fix', { 
            method: 'POST', 
            body: formData 
        });
        
        if (response.ok) {
            alert("Success! Resolution sent to Regulator.");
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