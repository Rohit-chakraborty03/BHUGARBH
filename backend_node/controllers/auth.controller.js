const { pool } = require("../config/db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");


const JWT_SECRET = process.env.JWT_SECRET_KEY;

const registerUser = async (req, res) => {
    const { name, email, password, role, mine_id } = req.body;

    if (!name || !email || !password || !role) {
        return res.status(400).json({ message: "Name, email, password, and role are required." });
    }

    try {
s
        const userCheck = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
        if (userCheck.rows.length > 0) {
            return res.status(400).json({ message: "User with this email already exists." });
        }

    
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Insert new user into database
        const insertQuery = `
            INSERT INTO users (name, email, password_hash, role, mine_id) 
            VALUES ($1, $2, $3, $4, $5) 
            RETURNING id, name, email, role, mine_id, created_at;
        `;
        const newUser = await pool.query(insertQuery, [name, email, hashedPassword, role, mine_id || null]);

        return res.status(201).json({
            message: "User registered successfully",
            user: newUser.rows[0]
        });

    } catch (error) {
        console.error("Registration Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required." });
    }

    try {
        const result = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
        if (result.rows.length === 0) {
            return res.status(401).json({ message: "Invalid email or password." });
        }

        const user = result.rows[0];

 
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid email or password." });
        }


        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role, mine_id: user.mine_id },
            JWT_SECRET,
            { expiresIn: "12h" }
        );

        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                mine_id: user.mine_id
            }
        });

    } catch (error) {
        console.error("Login Error:", error);
        return res.status(500).json({ message: "Internal Server Error" });
    }
};

module.exports = { registerUser, loginUser };