const { pool } = require('./config/db');

async function run() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS nrri_parameters (
        id SERIAL PRIMARY KEY,
        mine_id VARCHAR(50) NOT NULL,
        geological_risk_score INTEGER,
        operational_risk_score INTEGER,
        supervision_score INTEGER,
        human_factors_score INTEGER,
        emergency_preparedness_score INTEGER,
        history_score INTEGER,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ncri_parameters (
        id SERIAL PRIMARY KEY,
        mine_id VARCHAR(50) NOT NULL,
        regulatory_compliance_score INTEGER,
        sms_implementation_score INTEGER,
        action_post_accident_score INTEGER,
        training_awareness_score INTEGER,
        technology_monitoring_score INTEGER,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('PDF Framework tables created successfully.');
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
run();
