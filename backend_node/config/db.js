const { Pool } = require('pg');
const path = require('path');


require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });


const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

pool.connect((err, client, release) => {
  if (err) {
    console.error('Database connection failed:', err.stack);
  } else {
    console.log('Successfully connected to Neon PostgreSQL database.');
    release(); 
  }
});


module.exports = {pool};