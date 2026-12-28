const path = require('path');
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
app.use(express.static(path.join(__dirname, 'public')));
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
            user_id: user.user_id,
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

app.post('/add-donation', (req, res) => {

    const {
        donor_id,
        food_name,
        category,
        quantity,
        prepared_time,
        expiry_time,
        pickup_location
    } = req.body;

    const sql = `
        INSERT INTO donations
        (donor_id, food_name, category, quantity,
         prepared_time, expiry_time, pickup_location)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(sql, [
        donor_id,
        food_name,
        category,
        quantity,
        prepared_time,
        expiry_time,
        pickup_location
    ], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                success: false,
                message: 'Unable to add donation'
            });
        }
            res.json({
                success: true,
                message: "Food donation added successfully!",
                donation_id: result.insertId
            });

    });

});

app.get('/my-donations/:donor_id', (req, res) => {

    const donorId = req.params.donor_id;

    const sql = `
        SELECT * FROM donations
        WHERE donor_id = ?
        ORDER BY created_at DESC
    `;

    db.query(sql, [donorId], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to retrieve donations."
            });
        }

        res.json(results);

    });

});

app.get('/available-donations', (req, res) => {

    const sql = `
        SELECT 
            donations.donation_id,
            donations.food_name,
            donations.category,
            donations.quantity,
            donations.prepared_time,
            donations.expiry_time,
            donations.pickup_location,
            donations.status,
            users.full_name AS donor_name
        FROM donations
        JOIN users
        ON donations.donor_id = users.user_id
        WHERE donations.status = 'Available'
        ORDER BY donations.created_at DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to retrieve available donations."
            });
        }

        res.json(results);

    });

});

app.post('/request-donation', (req, res) => {

    const { donation_id, ngo_id } = req.body;

    const sql = `
        INSERT INTO requests (donation_id, ngo_id)
        VALUES (?, ?)
    `;

    db.query(sql, [donation_id, ngo_id], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to request donation."
            });
        }

        res.json({
            success: true,
            message: "Food donation requested successfully!"
        });

    });

});


app.delete('/delete-donation/:donation_id', (req, res) => {

    const donationId = req.params.donation_id;
    const donorId = req.body.donor_id;

    const sql = `
        DELETE FROM donations
        WHERE donation_id = ? AND donor_id = ?
    `;

    db.query(sql, [donationId, donorId], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to delete donation."
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Donation not found."
            });
        }

        res.json({
            success: true,
            message: "Donation deleted successfully!"
        });

    });

});


app.get('/donor-requests/:donor_id', (req, res) => {

    const donorId = req.params.donor_id;

    const sql = `
        SELECT
            requests.request_id,
            requests.donation_id,
            requests.status,
            requests.requested_at,
            donations.food_name,
            users.full_name AS ngo_name
        FROM requests
        JOIN donations
        ON requests.donation_id = donations.donation_id
        JOIN users
        ON requests.ngo_id = users.user_id
        WHERE donations.donor_id = ?
        ORDER BY requests.requested_at DESC
    `;

    db.query(sql, [donorId], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to retrieve requests."
            });
        }

        res.json(results);

    });

});

app.put('/update-request/:request_id', (req, res) => {

    const requestId = req.params.request_id;
    const { status } = req.body;

    if (!['Accepted', 'Rejected'].includes(status)) {
        return res.status(400).json({
            message: "Invalid request status."
        });
    }

    const sql = `
        UPDATE requests
        SET status = ?
        WHERE request_id = ?
    `;

    db.query(sql, [status, requestId], (err, result) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to update request."
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Request not found."
            });
        }

      
if (status === "Accepted") {

    const updateDonation = `
        UPDATE donations d
        JOIN requests r
        ON d.donation_id = r.donation_id
        SET d.status = 'Reserved'
        WHERE r.request_id = ?
    `;

    db.query(updateDonation, [requestId], (err) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Request accepted, but donation status update failed."
            });
        }

        res.json({
            success: true,
            message: "Request accepted and food reserved successfully!"
        });

    });

} else {

    res.json({
        success: true,
        message: "Request rejected successfully!"
    });

}

    });

});

app.get('/admin-stats', (req, res) => {

    const sql = `
        SELECT
            (SELECT COUNT(*) FROM donations) AS totalDonations,

            (SELECT COUNT(*) FROM requests
             WHERE status = 'Requested') AS pendingRequests,

            (SELECT COUNT(*) FROM requests
             WHERE status = 'Accepted') AS acceptedRequests,

            (SELECT COUNT(*) FROM donations
             WHERE status = 'Collected') AS collectedDonations,

             (SELECT COUNT(*) FROM users) AS totalUsers
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to retrieve admin statistics."
            });
        }

        res.json(results[0]);

    });

});

app.get('/admin-donations', (req, res) => {

    const sql = `
        SELECT
            donations.donation_id,
            donations.food_name,
            donations.category,
            donations.quantity,
            donations.prepared_time,
            donations.expiry_time,
            donations.pickup_location,
            donations.status,
            users.full_name AS donor_name
        FROM donations
        JOIN users
        ON donations.donor_id = users.user_id
        ORDER BY donations.created_at DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to retrieve donations."
            });
        }

        res.json(results);

    });

});

app.get('/admin-requests', (req, res) => {

    const sql = `
        SELECT
            requests.request_id,
            requests.donation_id,
            requests.status,
            requests.requested_at,
            donations.food_name,
            donations.quantity,
            users.full_name AS ngo_name
        FROM requests
        JOIN donations
        ON requests.donation_id = donations.donation_id
        JOIN users
        ON requests.ngo_id = users.user_id
        ORDER BY requests.requested_at DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to retrieve NGO requests."
            });
        }

        res.json(results);

    });

});

app.get('/admin-users', (req, res) => {

    const sql = `
        SELECT
            user_id,
            full_name,
            email,
            phone,
            address,
            role
        FROM users
        ORDER BY user_id DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to retrieve users."
            });
        }

        res.json(results);

    });

});

app.put('/admin-update-donation/:donation_id', (req, res) => {

    const donationId = req.params.donation_id;
    const { status } = req.body;

    if (!['Available', 'Reserved', 'Collected'].includes(status)) {
        return res.status(400).json({
            message: "Invalid donation status."
        });
    }

    const sql = `
        UPDATE donations
        SET status = ?
        WHERE donation_id = ?
    `;

    db.query(sql, [status, donationId], (err, result) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to update donation status."
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Donation not found."
            });
        }

        res.json({
            success: true,
            message: "Donation status updated successfully!"
        });

    });

});

// Start server
app.listen(PORT, () => {
    console.log(`ANNAM is running at http://localhost:${PORT}`);
});
