const { pool } = require("../config/db");

const createWorkerTable = async () => {
    let query_table_creation = `CREATE TABLE IF NOT EXISTS workers 
    (id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     name VARCHAR(100),
    phone_number VARCHAR(15) UNIQUE,
  employee_id VARCHAR(20) UNIQUE,
  qr_token VARCHAR(255) UNIQUE,
  mine_id VARCHAR(50),
  contractor_name VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`;
    try { await pool.query(query_table_creation); }
    catch (error) {
        console.log("Error while creating database:", error);
    }
};




module.exports = { createWorkerTable };