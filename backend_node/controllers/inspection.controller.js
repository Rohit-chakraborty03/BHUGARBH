const { pool } = require("../config/db");

const submitInspection = async (req, res) => {
    const { 
        mine_id, 
        inspector_id, 
        latitude,       
        longitude,      
        gps_accuracy,       // NEW
        gps_timestamp,      // NEW
        geo_mismatch,       // NEW
        nrri_score, 
        ncri_score, 
        ocr_data, 
        document_url, 
        offline_created_at 
    } = req.body;

    if (!mine_id || nrri_score === undefined || ncri_score === undefined) {
        return res.status(400).json({ message: "mine_id, nrri_score, and ncri_score are required." });
    }

    try {
        const otCountQuery = `
            SELECT COUNT(*) AS illegal_ot_incidents 
            FROM (
                SELECT a.worker_id, SUM(a.duration_hours) as total_hours
                FROM attendance a
                JOIN workers w ON a.worker_id = w.id
                WHERE w.mine_id = $1 AND DATE(a.check_in_time) = CURRENT_DATE
                GROUP BY a.worker_id
                HAVING SUM(a.duration_hours) > 10
            ) AS severe_workers;
        `;
        const otResult = await pool.query(otCountQuery, [mine_id]);
        const illegalOtCount = parseInt(otResult.rows[0].illegal_ot_incidents || 0, 10);

        let omsrScore = 0;
        let riskLabel = "Low";

        try {
            const pyResponse = await fetch("http://localhost:5000/predict-risk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    nrri: parseFloat(nrri_score),
                    ncri: parseFloat(ncri_score),
                    illegal_ot_incidents: illegalOtCount
                })
            });

            if (pyResponse.ok) {
                const pyData = await pyResponse.json();
                omsrScore = pyData.calculated_omsr;
                riskLabel = pyData.risk_category;
            } else {
                omsrScore = Math.min((parseFloat(ncri_score) / (parseFloat(nrri_score) + 1)) * 45, 100.0);
            }
        } catch (mlErr) {
            console.warn("ML Service unreachable, using fallback math:", mlErr.message);
            omsrScore = Math.min((parseFloat(ncri_score) / (parseFloat(nrri_score) + 1)) * 45, 100.0);
        }

        omsrScore = parseFloat(Number(omsrScore).toFixed(2));

        const insertQuery = `
            INSERT INTO inspections 
            (mine_id, inspector_id, latitude, longitude, gps_accuracy, gps_timestamp, geo_mismatch, nrri_score, ncri_score, omsr_score, risk_label, ocr_data, document_url, offline_created_at) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) 
            RETURNING *;
        `;

        const values = [
            mine_id,
            inspector_id || null,
            latitude || null,      
            longitude || null,     
            gps_accuracy || null,          // NEW
            gps_timestamp || null,         // NEW
            geo_mismatch === undefined ? null : geo_mismatch,  // NEW
            nrri_score,
            ncri_score,
            omsrScore,
            riskLabel,
            ocr_data ? JSON.stringify(ocr_data) : null,
            document_url || null,
            offline_created_at || null
        ];

        const newInspection = await pool.query(insertQuery, values);

        return res.status(201).json({
            message: "Inspection processed and recorded successfully",
            ai_risk_assessment: {
                calculated_omsr: omsrScore,
                risk_label: riskLabel,
                illegal_ot_factored: illegalOtCount
            },
            data: newInspection.rows[0]
        });

    } catch (error) {
        console.error("Inspection Submission Error (SQL):", error.message);
        return res.status(500).json({ 
            message: "Internal Server Error",
            details: error.message
        });
    }
};

module.exports = { submitInspection };