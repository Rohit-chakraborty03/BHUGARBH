const {pool} = require("../config/db");

const createAuditLogTable = async()=>{
    let query_table_creation = `CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID,
      action_type VARCHAR(100),
      payload JSONB,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`;

      try
      {await pool.query(query_table_creation);}
      catch(error){
        console.log("Error while creating audit_logs table:",error);
      }
};

module.exports = {createAuditLogTable};