const { pool } = require("../config/db");

const getDashboardData = async (req, res) => {
    try {
        const mine_id = req.query.mine_id || 'ALL';
        
        let workerFilter = '';
        let otFilter = '';
        let inspFilter = '';
        let submissionFilterInner = '';
        let params = [];
        
        if (mine_id !== 'ALL') {
            workerFilter = ' AND w.mine_id = $1';
            otFilter = ' AND worker_id IN (SELECT id FROM workers WHERE mine_id = $1)';
            inspFilter = ' AND mine_id = $1';
            submissionFilterInner = ' WHERE mine_id = $1';
            params.push(mine_id);
        }

        // 1. Get Live Headcount & Miners Data
        const activeMinersQuery = `
            SELECT 
                w.name, 
                w.contractor_name,
                w.mine_id,
                ROUND(CAST(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - a.check_in_time)) / 3600 AS NUMERIC), 1) AS time_spent
            FROM attendance a
            JOIN workers w ON a.worker_id = w.id
            WHERE a.current_zone = 'underground' ${workerFilter}
            ORDER BY time_spent DESC;
        `;
        const minersResult = await pool.query(activeMinersQuery, params);
        const currentCount = minersResult.rows.length;

        const totalWorkforceQuery = `
            SELECT 
                w.name, 
                w.contractor_name,
                w.mine_id,
                a.current_zone,
                ROUND(CAST(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - a.check_in_time)) / 3600 AS NUMERIC), 1) AS time_spent
            FROM attendance a
            JOIN workers w ON a.worker_id = w.id
            WHERE a.check_out_time IS NULL ${workerFilter}
            ORDER BY time_spent DESC;
        `;
        const totalWorkforceResult = await pool.query(totalWorkforceQuery, params);
        const totalWorkforceCount = totalWorkforceResult.rows.length;

        // 2. Get Statistical Compliance (Average NRRI/NCRI from recent inspections)
        const complianceQuery = `
            SELECT 
                COALESCE(AVG(nrri_score), 0) as avg_nrri,
                COALESCE(AVG(ncri_score), 0) as avg_ncri
            FROM inspections
            WHERE server_synced_at >= NOW() - INTERVAL '30 days' AND status != 'Resolved' ${inspFilter};
        `;
        const compResult = await pool.query(complianceQuery, params);
        let avgNrri = parseFloat(compResult.rows[0].avg_nrri).toFixed(2);
        let avgNcri = parseFloat(compResult.rows[0].avg_ncri).toFixed(2);
        
        // Override with self-submission data if available (Average across all mines' latest submissions)
        const latestNrriSubmission = await pool.query(`
            SELECT AVG(geological_risk_score) as geo, AVG(operational_risk_score) as op
            FROM (
                SELECT DISTINCT ON (mine_id) geological_risk_score, operational_risk_score
                FROM nrri_parameters
                ${submissionFilterInner}
                ORDER BY mine_id, submitted_at DESC
            ) sub
        `, params);
        const latestNcriSubmission = await pool.query(`
            SELECT AVG(regulatory_compliance_score) as reg, AVG(sms_implementation_score) as sms
            FROM (
                SELECT DISTINCT ON (mine_id) regulatory_compliance_score, sms_implementation_score
                FROM ncri_parameters
                ${submissionFilterInner}
                ORDER BY mine_id, submitted_at DESC
            ) sub
        `, params);

        if (latestNrriSubmission.rows.length > 0 && latestNrriSubmission.rows[0].geo !== null) {
            const row = latestNrriSubmission.rows[0];
            avgNrri = (parseFloat(row.geo) + parseFloat(row.op)) / 12; 
        }
        if (latestNcriSubmission.rows.length > 0 && latestNcriSubmission.rows[0].reg !== null) {
            const row = latestNcriSubmission.rows[0];
            avgNcri = (parseFloat(row.reg) + parseFloat(row.sms)) / 8.25;
        }

        // Simple scaling: lower NRRI/NCRI means higher compliance score (0-100)
        const statisticalScore = Math.max(0, 100 - (avgNrri * 2 + avgNcri * 2));

        // 3. Count Illegal Overtime (Today)
        const otQuery = `SELECT COUNT(*) as ot_count FROM attendance WHERE is_overtime = true AND DATE(check_in_time) = CURRENT_DATE ${otFilter}`;
        const otResult = await pool.query(otQuery, params);
        const illegalOtCount = parseInt(otResult.rows[0].ot_count, 10);

        // 4. Connect to Python ML Microservice (Flask on Port 5000)
        let omsrScore = 0;
        let aiRiskScore = 0;
        let predictiveAlerts = [];
        try {
            const mlResponse = await fetch('http://127.0.0.1:5000/predict-risk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mine_id: mine_id === 'ALL' ? 'ALL_ACTIVE' : mine_id,
                    nrri: avgNrri,
                    ncri: avgNcri,
                    illegal_ot_incidents: illegalOtCount
                })
            });
            
            if (mlResponse.ok) {
                const mlData = await mlResponse.json();
                omsrScore = mlData.calculated_omsr;
                aiRiskScore = mlData.adjusted_risk_score;
                predictiveAlerts = mlData.predictive_alerts || [];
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
            total_workforce: {
                current_count: totalWorkforceCount,
                miners: totalWorkforceResult.rows
            },
            metrics: {
                statisticalScore: Math.round(statisticalScore),
                omsrScore: Math.round(omsrScore),
                aiRiskScore: Math.round(aiRiskScore)
            },
            alerts: predictiveAlerts
        });
    } catch (error) {
        console.error("Dashboard Controller Error:", error);
        return res.status(500).json({ message: "Internal server error." });
    }
};

const getMapAndAlertsData = async (req, res) => {
    try {
        const mine_id = req.query.mine_id || 'ALL';
        let filter = '';
        let params = [];
        
        if (mine_id !== 'ALL') {
            filter = ' AND mine_id = $1';
            params.push(mine_id);
        }
        
        const query = `
            SELECT mine_id, latitude, longitude, nrri_score, ncri_score, omsr_score, risk_label, ocr_data, server_synced_at, status
            FROM inspections 
            WHERE status != 'Resolved' ${filter}
            ORDER BY server_synced_at DESC 
            LIMIT 50;
        `;
        const result = await pool.query(query, params);
        return res.status(200).json({ inspections: result.rows });
    } catch (error) {
        return res.status(500).json({ message: "Failed to fetch map data" });
    }
};

const getContractorRiskData = async (req, res) => {
    try {
        const query = `
            SELECT 
                u.name as contractor_name,
                u.mine_id,
                COALESCE(AVG(i.nrri_score), 0) as nrri,
                COALESCE(AVG(i.ncri_score), 0) as ncri,
                (SELECT COUNT(*) FROM attendance a JOIN workers w ON a.worker_id = w.id WHERE w.contractor_name = u.name AND a.is_overtime = true) as illegal_ot_incidents,
                (SELECT COUNT(*) FROM inspections i2 WHERE i2.mine_id = u.mine_id AND i2.status = 'Resolved') as corrective_actions_closed
            FROM users u
            LEFT JOIN inspections i ON i.mine_id = u.mine_id
            WHERE u.role = 'contractor'
            GROUP BY u.id, u.name, u.mine_id
        `;
        const result = await pool.query(query);
        const contractors = result.rows.map(row => ({
            name: row.contractor_name,
            mine_id: row.mine_id,
            nrri: parseFloat(row.nrri),
            ncri: parseFloat(row.ncri),
            illegal_ot_incidents: parseInt(row.illegal_ot_incidents),
            corrective_actions_closed: parseInt(row.corrective_actions_closed)
        }));

        if (contractors.length === 0) {
            return res.status(200).json({ contractors: [] });
        }

        // Send to Python ML service
        const mlResponse = await fetch('http://127.0.0.1:5000/predict-contractor-risk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                mine_id: 'ALL_MINES',
                contractors: contractors
            })
        });

        if (!mlResponse.ok) {
            throw new Error('ML Service Error');
        }

        const mlData = await mlResponse.json();
        return res.status(200).json({ contractors: mlData.contractors });
    } catch (error) {
        console.error("Contractor Risk Error:", error);
        return res.status(500).json({ message: "Failed to fetch contractor risk data" });
    }
};

const submitOMSRData = async (req, res) => {
    try {
        const { mineId, geoRisk, opRisk, regComp, smsComp } = req.body;
        
        if (!mineId) {
            return res.status(400).json({ message: "Mine ID is required" });
        }

        await pool.query(`
            INSERT INTO nrri_parameters (mine_id, geological_risk_score, operational_risk_score)
            VALUES ($1, $2, $3)
        `, [mineId, geoRisk, opRisk]);

        await pool.query(`
            INSERT INTO ncri_parameters (mine_id, regulatory_compliance_score, sms_implementation_score)
            VALUES ($1, $2, $3)
        `, [mineId, regComp, smsComp]);

        return res.status(200).json({ status: 'success', message: 'OMSR Data submitted successfully.' });
    } catch (error) {
        console.error("Submit OMSR Error:", error);
        return res.status(500).json({ message: "Failed to submit OMSR data" });
    }
};

const getMineRiskData = async (req, res) => {
    try {
        // Find all unique mines from inspections, submissions, and users
        const uniqueMinesQuery = await pool.query(`
            SELECT mine_id FROM inspections WHERE mine_id IS NOT NULL
            UNION
            SELECT mine_id FROM nrri_parameters WHERE mine_id IS NOT NULL
            UNION
            SELECT mine_id FROM ncri_parameters WHERE mine_id IS NOT NULL
            UNION
            SELECT mine_id FROM users WHERE mine_id IS NOT NULL
        `);
        const uniqueMines = uniqueMinesQuery.rows.map(row => row.mine_id);
        
        let mineRisks = [];

        for (const mine_id of uniqueMines) {
            // 1. Live inspector penalties (averages from unresolved recent inspections)
            const liveQuery = await pool.query(`
                SELECT 
                    COALESCE(AVG(nrri_score), 0) as avg_nrri,
                    COALESCE(AVG(ncri_score), 0) as avg_ncri
                FROM inspections
                WHERE mine_id = $1 AND server_synced_at >= NOW() - INTERVAL '30 days' AND status != 'Resolved'
            `, [mine_id]);
            
            const liveNrriPenalty = parseFloat(liveQuery.rows[0].avg_nrri) || 0;
            const liveNcriPenalty = parseFloat(liveQuery.rows[0].avg_ncri) || 0;

            // 2. Fetch baseline from self-submissions
            let baselineNrri = 0;
            let baselineNcri = 100;
            const latestNrriSubmission = await pool.query('SELECT geological_risk_score, operational_risk_score FROM nrri_parameters WHERE mine_id = $1 ORDER BY submitted_at DESC LIMIT 1', [mine_id]);
            const latestNcriSubmission = await pool.query('SELECT regulatory_compliance_score, sms_implementation_score FROM ncri_parameters WHERE mine_id = $1 ORDER BY submitted_at DESC LIMIT 1', [mine_id]);

            if (latestNrriSubmission.rows.length > 0) {
                const row = latestNrriSubmission.rows[0];
                baselineNrri = (row.geological_risk_score + row.operational_risk_score) / 12; 
            }
            if (latestNcriSubmission.rows.length > 0) {
                const row = latestNcriSubmission.rows[0];
                baselineNcri = (row.regulatory_compliance_score + row.sms_implementation_score) / 8.25;
            }

            // 3. Merge Baseline + Live Inspector data
            const mergedNrri = baselineNrri + liveNrriPenalty;
            const mergedNcri = Math.max(0, baselineNcri - liveNcriPenalty);

            // Fetch live overtime for the mine
            const otQuery = await pool.query(`SELECT COUNT(*) as ot_count FROM attendance WHERE is_overtime = true AND DATE(check_in_time) = CURRENT_DATE AND worker_id IN (SELECT id FROM workers WHERE mine_id = $1)`, [mine_id]);
            const otCount = parseInt(otQuery.rows[0].ot_count, 10);

            // 4. Send to ML
            const mlResponse = await fetch('http://127.0.0.1:5000/predict-risk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mine_id: mine_id,
                    nrri: mergedNrri,
                    ncri: mergedNcri,
                    illegal_ot_incidents: otCount
                })
            });
            
            if (mlResponse.ok) {
                const mlData = await mlResponse.json();
                mineRisks.push({
                    mine_id: mine_id,
                    omsrScore: mlData.calculated_omsr,
                    aiRiskScore: mlData.adjusted_risk_score,
                    risk_category: mlData.risk_category
                });
            }
        }
        
        // Sort highest AI risk first
        mineRisks.sort((a, b) => b.aiRiskScore - a.aiRiskScore);

        return res.status(200).json({ mines: mineRisks });
    } catch (error) {
        console.error("Mine Risk Error:", error);
        return res.status(500).json({ message: "Failed to fetch mine risk data" });
    }
};

const registerAgency = async (req, res) => {
    try {
        const { agencyName, email, password, role } = req.body;
        
        if (!agencyName || !email || !password || !role) {
            return res.status(400).json({ message: "All fields are required" });
        }

        // Auto-generate Mine ID (e.g. MINE-12345)
        const randomNum = Math.floor(10000 + Math.random() * 90000);
        const mine_id = `MINE-${randomNum}`;

        await pool.query(`
            INSERT INTO users (name, email, password_hash, role, mine_id)
            VALUES ($1, $2, $3, $4, $5)
        `, [agencyName, email, password, role, mine_id]); // Note: In a real app, hash the password

        return res.status(200).json({ status: 'success', message: 'Agency registered successfully.', mine_id: mine_id });
    } catch (error) {
        console.error("Register Agency Error:", error);
        return res.status(500).json({ message: "Failed to register agency" });
    }
};

module.exports = { getDashboardData, getMapAndAlertsData, getContractorRiskData, submitOMSRData, getMineRiskData, registerAgency };
