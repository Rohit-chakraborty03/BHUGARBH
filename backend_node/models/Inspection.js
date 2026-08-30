const {pool} = require("../config/db");

const createInspectionTable = async()=>{
let query_table_creation = `CREATE TABLE IF NOT EXISTS inspections(
id SERIAL PRIMARY KEY,
    mine_id VARCHAR(50),
    nrri_score NUMERIC(5, 2),
    ncri_score NUMERIC(5, 2),
    omsr_score NUMERIC(5, 2),
    risk_label VARCHAR(50),
    is_verified BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP`;

      try
    {await pool.query(query_table_creation);}
    catch(error){
        console.log("Error while creating insepction table:",error)
    }


};

module.exports = {createInspectionTable};