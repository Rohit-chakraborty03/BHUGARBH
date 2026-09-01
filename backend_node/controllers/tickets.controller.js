const fs = require("fs");
const { pool } = require("../config/db");
const { cloudinary } = require("../config/cloudinary");

// GET /api/tickets?status=Open  or  ?status=Pending Verification
const getTickets = async (req, res) => {
    const { status } = req.query;
    if (!status) {
        return res.status(400).json({ message: "status query param is required" });
    }

    try {
        const result = await pool.query(
            `SELECT id, mine_id, ocr_data, document_url, contractor_comment, proof_url, 
                    rejection_reason, status, risk_label, server_synced_at
             FROM inspections WHERE status = $1 ORDER BY server_synced_at DESC`,
            [status]
        );
        return res.status(200).json(result.rows);
    } catch (error) {
        console.error("Get Tickets Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error", details: error.message });
    }
};

// POST /api/tickets/fix  (Contractor)
const submitFix = async (req, res) => {
    const { ticket_id, comment } = req.body;

    if (!ticket_id || !comment || !req.file) {
        return res.status(400).json({ message: "ticket_id, comment, and proof_image are required." });
    }

    try {
        const cloudRes = await cloudinary.uploader.upload(req.file.path, {
            folder: "smart_coal_audits/resolutions"
        });
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

        const auditEntry = JSON.stringify([{
            action: "proof_uploaded",
            timestamp: new Date().toISOString(),
            comment
        }]);

        const result = await pool.query(
            `UPDATE inspections 
             SET status = 'Pending Verification', 
                 contractor_comment = $1, 
                 proof_url = $2,
                 audit_log = audit_log || $3::jsonb
             WHERE id = $4
             RETURNING *`,
            [comment, cloudRes.secure_url, auditEntry, ticket_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        return res.status(200).json({ message: "Fix submitted for verification", data: result.rows[0] });
    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        console.error("Submit Fix Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error", details: error.message });
    }
};

// POST /api/tickets/approve  (Regulator)
const approveTicket = async (req, res) => {
    const { ticket_id } = req.body;
    if (!ticket_id) return res.status(400).json({ message: "ticket_id is required" });

    try {
        const auditEntry = JSON.stringify([{
            action: "approved",
            timestamp: new Date().toISOString()
        }]);

        const result = await pool.query(
            `UPDATE inspections 
             SET status = 'Resolved',
                 audit_log = audit_log || $1::jsonb
             WHERE id = $2
             RETURNING *`,
            [auditEntry, ticket_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        const ticket = result.rows[0];

        // Ping ML service to recalculate risk now that a fix has been verified
        try {
            const pyResponse = await fetch("http://localhost:5000/predict-risk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    nrri: parseFloat(ticket.nrri_score),
                    ncri: parseFloat(ticket.ncri_score),
                    illegal_ot_incidents: 0
                })
            });
            if (pyResponse.ok) {
                const pyData = await pyResponse.json();
                await pool.query(
                    `UPDATE inspections SET omsr_score = $1, risk_label = $2 WHERE id = $3`,
                    [pyData.calculated_omsr, pyData.risk_category, ticket_id]
                );
            }
        } catch (mlErr) {
            console.warn("Risk recalculation unreachable, skipping:", mlErr.message);
        }

        const refreshed = await pool.query(`SELECT * FROM inspections WHERE id = $1`, [ticket_id]);
        return res.status(200).json({ message: "Ticket approved and closed", data: refreshed.rows[0] });
    } catch (error) {
        console.error("Approve Ticket Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error", details: error.message });
    }
};

// POST /api/tickets/reject  (Regulator)
const rejectTicket = async (req, res) => {
    const { ticket_id, rejection_reason } = req.body;
    if (!ticket_id || !rejection_reason) {
        return res.status(400).json({ message: "ticket_id and rejection_reason are required." });
    }

    try {
        const auditEntry = JSON.stringify([{
            action: "rejected",
            timestamp: new Date().toISOString(),
            reason: rejection_reason
        }]);

        const result = await pool.query(
            `UPDATE inspections 
             SET status = 'Open',
                 rejection_reason = $1,
                 audit_log = audit_log || $2::jsonb
             WHERE id = $3
             RETURNING *`,
            [rejection_reason, auditEntry, ticket_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "Ticket not found" });
        }

        return res.status(200).json({ message: "Ticket rejected, reopened for contractor", data: result.rows[0] });
    } catch (error) {
        console.error("Reject Ticket Error:", error.message);
        return res.status(500).json({ message: "Internal Server Error", details: error.message });
    }
};

module.exports = { getTickets, submitFix, approveTicket, rejectTicket };