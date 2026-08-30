const {pool} = require("../config/db");

const createInspectionTable = async()=>{
let query_table_creation =  `
        CREATE TABLE IF NOT EXISTS inspections (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            inspector_id UUID,
            mine_id VARCHAR(50),
            latitude NUMERIC(10, 8),
            longitude NUMERIC(11, 8),
            ocr_data JSONB,
            offline_created_at TIMESTAMP,
            server_synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            nrri_score NUMERIC(5, 2),
            ncri_score NUMERIC(5, 2),
            omsr_score NUMERIC(5, 2),
            risk_label VARCHAR(50),
            is_verified BOOLEAN DEFAULT true
        )`;
      try
    {await pool.query(query_table_creation);}
    catch(error){
        console.log("Error while creating insepction table:",error)
    }


};

module.exports = {createInspectionTable};