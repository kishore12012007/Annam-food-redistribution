require('dotenv').config();
const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');

const app = express();
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT),
    ssl: false,
    enableKeepAlive: true,
    allowPublicKeyRetrieval: true
});
db.connect((err) => {
    if (err) {
        console.log('MySQL connection failed:', err.message);
        return;
    }

    console.log('ANNAM database connected successfully!');
});
const PORT = 3000;

// Middleware
app.use(express.json());

// Connect frontend folder
app.use(express.static('public'));
app.post('/login', (req, res) => {
    const { email, password, role } = req.body;

    if (!email || !password || !role) {
        return res.status(400).json({
            message: "Please fill in all fields."
        });
    }

    const sql = "SELECT * FROM users WHERE email = ? AND role = ?";

    db.query(sql, [email, role], async (err, results) => {
        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Database error."
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "Invalid email, password or role."
            });
        }

        const user = results[0];

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email, password or role."
            });
        }

        res.json({
            message: "Login successful!",
            role: user.role,
            name: user.full_name
        });
    });
});
app.post('/register', async (req, res) => {
    try {
        const { full_name, email, phone, address, password, role } = req.body;

        if (!full_name || !email || !password || !role) {
            return res.status(400).json({
                message: 'Please fill in all required fields.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
            INSERT INTO users
            (full_name, email, phone, address, password_hash, role)
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        db.query(
            sql,
            [full_name, email, phone, address, hashedPassword, role],
            (err, result) => {
                if (err) {
                    return res.status(400).json({
                        message: err.message
                    });
                }

                res.status(201).json({
                    message: 'Registration successful!',
                    userId: result.insertId
                });
            }
        );
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Registration failed.'
        });
    }
});
// Start server
app.listen(PORT, () => {
    console.log(`ANNAM is running at http://localhost:${PORT}`);
});
