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

const processUndergroundScan = async (req, res) => {
    const { qr_token, scan_type } = req.body;

    if (!qr_token || !scan_type) {
        return res.status(400).json({ message: "QR Token and scan_type are required." });
    }

    try {
        // 1. Identify Worker
        const workerQuery = await pool.query("SELECT id FROM workers WHERE qr_token = $1", [qr_token]);
        if (workerQuery.rows.length === 0) {
            return res.status(404).json({ message: "Invalid QR Code. Worker not found." });
        }
        const workerId = workerQuery.rows[0].id;

        // 2. Find Active Surface Shift
        const activeShift = await pool.query(
            "SELECT id, current_zone FROM attendance WHERE worker_id = $1 AND check_out_time IS NULL ORDER BY check_in_time DESC LIMIT 1",
            [workerId]
        );

        if (activeShift.rows.length === 0) {
            return res.status(403).json({ message: "Denied: Worker must check-in at the surface campus first." });
        }

        const shiftId = activeShift.rows[0].id;
        const currentZone = activeShift.rows[0].current_zone;

        // 3. Handle Underground Entry
        if (scan_type === 'underground_in') {
            if (currentZone !== 'surface') {
                return res.status(403).json({ message: "Denied: Worker is already underground." });
            }

            const countResult = await pool.query(`SELECT COUNT(*) as active_count FROM attendance WHERE current_zone = 'underground'`);
            const currentCount = parseInt(countResult.rows[0].active_count, 10);
            const MAX_CAPACITY = parseInt(process.env.MAX_UNDERGROUND_CAPACITY || 300, 10);

            if (currentCount >= MAX_CAPACITY) {
                return res.status(403).json({ message: "DGMS Limit Reached. Cannot authorize entry.", current_count: currentCount });
            }

            await pool.query(`UPDATE attendance SET current_zone = 'underground' WHERE id = $1`, [shiftId]);
            return res.status(200).json({ message: "Underground entry authorized.", current_count: currentCount + 1 });
        }

        // 4. Handle Underground Exit
        if (scan_type === 'underground_out') {
            if (currentZone !== 'underground') {
                return res.status(403).json({ message: "Denied: Worker is not currently logged as underground." });
            }

            await pool.query(`UPDATE attendance SET current_zone = 'surface' WHERE id = $1`, [shiftId]);

            const countResult = await pool.query(`SELECT COUNT(*) as active_count FROM attendance WHERE current_zone = 'underground'`);
            return res.status(200).json({ message: "Underground exit recorded.", current_count: parseInt(countResult.rows[0].active_count, 10) });
        }

        return res.status(400).json({ message: "Invalid scan type." });

    } catch (error) {
        console.error("Underground Scan Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

module.exports = { workerCheckIn, workerCheckOut, processUndergroundScan };
