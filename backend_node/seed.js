const { pool } = require('./config/db');

async function run() {
  try {
    await pool.query('ALTER TABLE users ALTER COLUMN mine_id TYPE VARCHAR(50);');
    await pool.query(`
      INSERT INTO users (name, email, password_hash, role, mine_id) 
      VALUES 
      ('Acme Contracting', 'acme@test.com', 'hash', 'contractor', 'sec98'),
      ('Global Mining Corp', 'global@test.com', 'hash', 'contractor', '12345'),
      ('Apex Drillers', 'apex@test.com', 'hash', 'contractor', '3245')
      ON CONFLICT DO NOTHING;
    `);
    console.log('Done');
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
run();
