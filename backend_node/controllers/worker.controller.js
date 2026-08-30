const {pool}=require("../config/db");
const crypto = require("crypto");

const registerWorker = async(req,res)=>{
    let {name,mine_id,phone_number,contractor_name}=req.body;
    let miner;
    try
   {  miner = await pool.query("SELECT * FROM workers WHERE phone_number = $1",[phone_number]);}
   catch(error){
    console.log('Error while connecting to DB',error);
    return res.status(500).json({message:"Internal server Error!"})
   }
    if(miner.rows.length==0){
    const qrToken = crypto.randomUUID();
    const query_qrTOKEN_update=`INSERT INTO workers (name,mine_id,qr_token,phone_number,employee_id,contractor_name) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`;
    const empId = 'EMP-' + Math.floor(100000 + Math.random() * 900000); 
    
    try
    {const response = await pool.query(query_qrTOKEN_update,[name,mine_id,qrToken,phone_number,empId,contractor_name]);
        return res.status(200).json({message:"Worker Registered Successfully",qrToken:qrToken});
    }
    catch(error){
        console.log("Error while registering user in the DB:",error);
        return res.status(500).json({message:"Internal Server Error"});
    }}
    else{
        return res.status(409).json({message:"Worker is aready registered"});
    }
};

const getWorkerById = async(req,res)=>{
    const employee_id= req.params.id;
    
       try {
        const miner = await pool.query("SELECT name,contractor_name,qr_token FROM workers WHERE employee_id = $1",[employee_id]);
        if (miner.rows.length === 0) {
            return res.status(404).json({ message: "Worker not found in database." });
        }
        return res.status(200).json({ worker: miner.rows[0] });
    } catch (error) {
        console.log('Error fetching worker:', error);
        return res.status(500).json({ message: "Internal server error" });
    }
}
module.exports = {registerWorker,getWorkerById};