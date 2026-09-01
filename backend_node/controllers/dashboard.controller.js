const { pool } = require("../config/db");

const getDashboardData = async (req, res) => {
    try {
        // 1. Get Live Headcount & Miners Data
        const activeMinersQuery = `
            SELECT 
                w.name, 
                w.contractor_name,
                ROUND(CAST(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - a.check_in_time)) / 3600 AS NUMERIC), 1) AS time_spent
            FROM attendance a
            JOIN workers w ON a.worker_id = w.id
            WHERE a.current_zone = 'underground'
            ORDER BY time_spent DESC;
        `;
        const minersResult = await pool.query(activeMinersQuery);
        const currentCount = minersResult.rows.length;

        // 2. Get Statistical Compliance (Average NRRI/NCRI from recent inspections)
        const complianceQuery = `
            SELECT 
                COALESCE(AVG(nrri_score), 0) as avg_nrri,
                COALESCE(AVG(ncri_score), 0) as avg_ncri
            FROM inspections
            WHERE server_synced_at >= NOW() - INTERVAL '30 days';
        `;
        const compResult = await pool.query(complianceQuery);
        const avgNrri = parseFloat(compResult.rows[0].avg_nrri).toFixed(2);
        const avgNcri = parseFloat(compResult.rows[0].avg_ncri).toFixed(2);
        
        // Simple scaling: lower NRRI/NCRI means higher compliance score (0-100)
        const statisticalScore = Math.max(0, 100 - (avgNrri * 2 + avgNcri * 2));

        // 3. Count Illegal Overtime (Today)
        const otQuery = `SELECT COUNT(*) as ot_count FROM attendance WHERE is_overtime = true AND DATE(check_in_time) = CURRENT_DATE`;
        const otResult = await pool.query(otQuery);
        const illegalOtCount = parseInt(otResult.rows[0].ot_count, 10);

        // 4. Connect to Python ML Microservice (Flask on Port 5000)
        let aiRiskScore = 0;
        try {
            const mlResponse = await fetch('http://127.0.0.1:5000/predict-risk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mine_id: 'ALL_ACTIVE',
                    nrri: avgNrri,
                    ncri: avgNcri,
                    illegal_ot_incidents: illegalOtCount
                })
            });
            
            if (mlResponse.ok) {
                const mlData = await mlResponse.json();
                aiRiskScore = mlData.adjusted_risk_score;
            }
        } catch (mlError) {
            console.error("Warning: Python ML Service unreachable.", mlError.message);
        }

        // 5. Return Unified Payload
        return res.status(200).json({
            headcount: {
                current_count: currentCount,
                miners: minersResult.rows
            },
            metrics: {
                statisticalScore: Math.round(statisticalScore),
                aiRiskScore: Math.round(aiRiskScore)
            }
        });
    } catch (error) {
        console.error("Dashboard Controller Error:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
};

const getMapAndAlertsData = async (req, res) => {
    try {
        const query = `
            SELECT mine_id, latitude, longitude, nrri_score, ncri_score, omsr_score, risk_label, ocr_data, server_synced_at, status
            FROM inspections 
            WHERE status != 'Resolved'
            ORDER BY server_synced_at DESC 
            LIMIT 50;
        `;
        const result = await pool.query(query);
        return res.status(200).json({ inspections: result.rows });
    } catch (error) {
        return res.status(500).json({ message: "Failed to fetch map data" });
    }
};

module.exports = { getDashboardData, getMapAndAlertsData }; // Export and attach to /map-data route
