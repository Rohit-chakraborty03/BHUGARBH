const { pool } = require("../config/db");

const workerCheckIn = async (req, res) => {
    const { qr_token } = req.body;

    if (!qr_token) {
        return res.status(400).json({ message: "QR Token is required" });
    }

    try {
        const workerQuery = await pool.query("SELECT id, name FROM workers WHERE qr_token = $1", [qr_token]);
        
        if (workerQuery.rows.length === 0) {
            return res.status(404).json({ message: "Invalid QR Code. Worker not found." });
        }
        
        const workerId = workerQuery.rows[0].id;
        const workerName = workerQuery.rows[0].name;

        const activeShift = await pool.query(
            "SELECT * FROM attendance WHERE worker_id = $1 AND check_out_time IS NULL",
            [workerId]
        );

        if (activeShift.rows.length > 0) {
            return res.status(409).json({ message: `${workerName} is already checked in.` });
        }

        const checkInQuery = `
            INSERT INTO attendance (worker_id, check_in_time) 
            VALUES ($1, CURRENT_TIMESTAMP) 
            RETURNING *
        `;
        const newRecord = await pool.query(checkInQuery, [workerId]);

        return res.status(201).json({ 
            message: `${workerName} checked in successfully`,
            data: newRecord.rows[0]
        });

    } catch (error) {
        console.error("Check-in Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

const workerCheckOut = async (req, res) => {
    const { qr_token } = req.body;
    if (!qr_token) return res.status(400).json({ message: "QR Token is required" });

    try {
        // 1. Identify Worker
        const workerRes = await pool.query("SELECT id, name FROM workers WHERE qr_token = $1", [qr_token]);
        if (workerRes.rows.length === 0) return res.status(404).json({ message: "Worker not found." });
        
        const worker = workerRes.rows[0];
        
        // 2. Find Active Shift
        const activeShiftRes = await pool.query(
            "SELECT id FROM attendance WHERE worker_id = $1 AND check_out_time IS NULL ORDER BY check_in_time DESC LIMIT 1",
            [worker.id]
        );
        if (activeShiftRes.rows.length === 0) return res.status(400).json({ message: "No active check-in." });

        const shiftId = activeShiftRes.rows[0].id;

        // 3. Aggregate Daily Hours & Update Database
        const updateQuery = `
            WITH current_shift AS (
                SELECT EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - check_in_time)) / 3600 AS current_hours
                FROM attendance WHERE id = $1
            ),
            daily_total AS (
                SELECT COALESCE(SUM(duration_hours), 0) AS previous_hours
                FROM attendance
                WHERE worker_id = $2 
                  AND DATE(check_in_time) = CURRENT_DATE
                  AND id != $1
            )
            UPDATE attendance 
            SET 
                check_out_time = CURRENT_TIMESTAMP,
                duration_hours = ROUND(CAST((SELECT current_hours FROM current_shift) AS NUMERIC), 9),
                is_overtime = ((SELECT current_hours FROM current_shift) + (SELECT previous_hours FROM daily_total)) > 8
            WHERE id = $1
            RETURNING *, 
            ((SELECT current_hours FROM current_shift) + (SELECT previous_hours FROM daily_total)) > 10 AS is_severe;
        `;
        
        const updatedShift = await pool.query(updateQuery, [shiftId, worker.id]);
        const finalRecord = updatedShift.rows[0];

        // 4. Trigger Warning if Cumulative Hours > 10
        if (finalRecord.is_severe) {
            console.log(`[PWA ALERT] WARNING: ${worker.name} exceeded 10 total hours today! Pushing notification to Contractor Dashboard.`);
            // In the future, add your Socket.io emit here to send this to Abhijeet's frontend
        }

        // Remove the temporary boolean before sending the response
        delete finalRecord.is_severe;

        return res.status(200).json({
            message: "Checked out successfully",
            shift_summary: finalRecord
        });

    } catch (error) {
        console.error("Check-out Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};
module.exports = { workerCheckIn, workerCheckOut };
