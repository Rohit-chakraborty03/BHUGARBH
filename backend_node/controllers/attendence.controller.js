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

    if (!qr_token) {
        return res.status(400).json({ message: "QR Token is required" });
    }

    try {
        const workerQuery = await pool.query(
            "SELECT id, name FROM workers WHERE qr_token = $1", 
            [qr_token]
        );
        
        if (workerQuery.rows.length === 0) {
            return res.status(404).json({ message: "Invalid QR Code. Worker not found." });
        }
        
        const workerId = workerQuery.rows[0].id;
        const workerName = workerQuery.rows[0].name;

        // 2. Find the active shift
        const activeShiftQuery = await pool.query(
            "SELECT id, check_in_time FROM attendance WHERE worker_id = $1 AND check_out_time IS NULL ORDER BY check_in_time DESC LIMIT 1",
            [workerId]
        );

        if (activeShiftQuery.rows.length === 0) {
            return res.status(400).json({ message: `${workerName} has no active check-in record.` });
        }

        const shiftId = activeShiftQuery.rows[0].id;


        let checkInTime = new Date(activeShiftQuery.rows[0].check_in_time);
        
        const offsetMs = checkInTime.getTimezoneOffset() * 60 * 1000;
        checkInTime = new Date(checkInTime.getTime() - offsetMs);

        const checkOutTime = new Date(); 


        const diffInMs = checkOutTime - checkInTime;
        const durationHours = parseFloat((diffInMs / (1000 * 60 * 60)).toFixed(4));
        const isOvertime = durationHours > 8.0;

        const updateQuery = `
            UPDATE attendance 
            SET 
                check_out_time = $1,
                duration_hours = $2,
                is_overtime = $3
            WHERE id = $4
            RETURNING *
        `;

        const updatedShift = await pool.query(updateQuery, [
            checkOutTime, 
            durationHours, 
            isOvertime, 
            shiftId
        ]);

        return res.status(200).json({
            message: `${workerName} checked out successfully`,
            shift_summary: {
                worker: workerName,
                duration_hours: durationHours,
                overtime_flagged: isOvertime
            },
            data: updatedShift.rows[0]
        });

    } catch (error) {
        console.error("Check-out Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

module.exports = { workerCheckIn, workerCheckOut };
