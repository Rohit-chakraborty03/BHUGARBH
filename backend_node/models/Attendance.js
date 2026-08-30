const {pool} = require("../config/db");

const createAttendanceTable= async()=>{

    const query_create_table = `CREATE TABLE IF NOT EXISTS attendance(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      worker_id UUID REFERENCES workers(id) ON DELETE CASCADE,
      check_in_time TIMESTAMP NOT NULL,
      check_out_time TIMESTAMP,
      duration_hours NUMERIC(10, 9),
      is_overtime BOOLEAN DEFAULT false
    )`

    try
    {await pool.query(query_create_table);}
    catch(error){
        console.log("Error occured while making the attendance table in DB:",error);
    }

};

module.exports = {createAttendanceTable};