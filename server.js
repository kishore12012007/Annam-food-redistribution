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

        const updateDonation = `
            UPDATE donations d
            JOIN requests r
            ON d.donation_id = r.donation_id
            SET d.status = ?
            WHERE r.request_id = ?
        `;

        const donationStatus =
            status === "Accepted" ? "Reserved" : "Available";

        db.query(updateDonation, [donationStatus, requestId], (err) => {

            if (err) {
                console.log(err);
                return res.status(500).json({
                    message: "Request updated, but donation status update failed."
                });
            }

            res.json({
                success: true,
                message: status === "Accepted"
                    ? "Request accepted and food reserved successfully!"
                    : "Request rejected and food made available successfully!"
            });

        });

    });

});


app.get('/admin-stats', (req, res) => {

    const sql = `
        SELECT

            (SELECT COUNT(*) FROM donations)
            AS totalDonations,

            (SELECT COUNT(*) FROM donations
             WHERE status = 'Available')
            AS availableDonations,

            (SELECT COUNT(*) FROM donations
             WHERE status = 'Reserved')
            AS reservedDonations,

            (SELECT COUNT(*) FROM donations
             WHERE status = 'Collected')
            AS collectedDonations,

            (SELECT COUNT(*) FROM requests
             WHERE status = 'Requested')
            AS pendingRequests,

            (SELECT COUNT(*) FROM requests
             WHERE status = 'Accepted')
            AS acceptedRequests,

            (SELECT COUNT(*) FROM users)
            AS totalUsers,

            (SELECT COUNT(*) FROM users
             WHERE role = 'Volunteer')
            AS totalVolunteers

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
            donations.pickup_location,
            users.full_name AS ngo_name,
            donor.full_name AS donor_name
        FROM requests
        JOIN donations
        ON requests.donation_id = donations.donation_id
        JOIN users
        ON requests.ngo_id = users.user_id
        JOIN users AS donor
        ON donations.donor_id = donor.user_id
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

app.put('/admin-update-donation/:donation_id', (req, res) => {
console.log("ADMIN UPDATE ROUTE REACHED!");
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

// VOLUNTEER - VIEW AVAILABLE TASKS

app.get('/volunteer-available-tasks', (req, res) => {

    const sql = `
        SELECT
            requests.request_id,
            donations.food_name,
            donations.quantity,
            donations.pickup_location,
            ngo.full_name AS ngo_name
        FROM requests
        JOIN donations
        ON requests.donation_id = donations.donation_id
        JOIN users AS ngo
        ON requests.ngo_id = ngo.user_id
        WHERE requests.status = 'Accepted'
        AND donations.status = 'Reserved'
        AND NOT EXISTS (
            SELECT 1
            FROM volunteer_tasks vt
            WHERE vt.request_id = requests.request_id
            AND vt.status IN ('Assigned', 'Collected')
        )
        ORDER BY requests.requested_at DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to load available collection tasks."
            });
        }

        res.json(results);

    });

});

app.post('/volunteer-accept-task', (req, res) => {

    const { request_id, volunteer_id } = req.body;

    if (!request_id || !volunteer_id) {
        return res.status(400).json({
            message: "Missing task details."
        });
    }

    const checkSql = `
        SELECT requests.request_id
        FROM requests
        JOIN donations
        ON requests.donation_id = donations.donation_id
        JOIN users
        ON users.user_id = ?
        WHERE requests.request_id = ?
        AND requests.status = 'Accepted'
        AND donations.status = 'Reserved'
        AND users.role = 'Volunteer'
        AND NOT EXISTS (
            SELECT 1
            FROM volunteer_tasks vt
            WHERE vt.request_id = requests.request_id
            AND vt.status IN ('Assigned', 'Collected')
        )
    `;

    db.query(checkSql, [volunteer_id, request_id], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to verify collection task."
            });
        }

        if (results.length === 0) {
            return res.status(400).json({
                message: "This task is no longer available."
            });
        }

        // Check whether a cancelled task already exists
        const findCancelledSql = `
            SELECT task_id
            FROM volunteer_tasks
            WHERE request_id = ?
            AND status = 'Cancelled'
            ORDER BY task_id DESC
            LIMIT 1
        `;

        db.query(findCancelledSql, [request_id], (err, cancelledTasks) => {

            if (err) {
                console.log(err);
                return res.status(500).json({
                    message: "Unable to check previous tasks."
                });
            }

            if (cancelledTasks.length > 0) {

                // Reassign the cancelled task
                const updateSql = `
                    UPDATE volunteer_tasks
                    SET volunteer_id = ?,
                        status = 'Assigned',
                        assigned_at = NOW(),
                        collected_at = NULL
                    WHERE task_id = ?
                    AND status = 'Cancelled'
                `;

                db.query(
                    updateSql,
                    [volunteer_id, cancelledTasks[0].task_id],
                    (err, result) => {

                        if (err) {
                            console.log(err);
                            return res.status(500).json({
                                message: "Unable to reassign collection task."
                            });
                        }

                        if (result.affectedRows === 0) {
                            return res.status(400).json({
                                message: "Task is no longer available."
                            });
                        }

                        res.json({
                            success: true,
                            message: "Collection task accepted successfully!"
                        });

                    }
                );

            } else {

                // Create a new task if no cancelled task exists
                const insertSql = `
                    INSERT INTO volunteer_tasks
                    (request_id, volunteer_id)
                    VALUES (?, ?)
                `;

                db.query(insertSql, [request_id, volunteer_id], (err) => {

                    if (err) {
                        console.log(err);
                        return res.status(500).json({
                            message: "Unable to accept collection task."
                        });
                    }

                    res.json({
                        success: true,
                        message: "Collection task accepted successfully!"
                    });

                });

            }

        });

    });

});


 // VOLUNTEER - VIEW MY ACCEPTED TASKS

app.get('/my-volunteer-tasks/:volunteer_id', (req, res) => {

    const volunteerId = req.params.volunteer_id;

    const sql = `
        SELECT
            vt.task_id,
            vt.request_id,
            vt.status,
            vt.assigned_at,
            donations.food_name,
            donations.quantity,
            donations.pickup_location,
            ngo.full_name AS ngo_name
        FROM volunteer_tasks vt
        JOIN requests
        ON vt.request_id = requests.request_id
        JOIN donations
        ON requests.donation_id = donations.donation_id
        JOIN users AS ngo
        ON requests.ngo_id = ngo.user_id
        JOIN users AS volunteer
        ON vt.volunteer_id = volunteer.user_id
        WHERE vt.volunteer_id = ?
        AND volunteer.role = 'Volunteer'
        ORDER BY vt.assigned_at DESC
    `;

    db.query(sql, [volunteerId], (err, results) => {

        if (err) {
            console.log(err);

            return res.status(500).json({
                message: "Unable to load your collection tasks."
            });
        }

        res.json(results);

    });

});

app.post('/volunteer-mark-collected', (req, res) => {

    const { task_id, volunteer_id } = req.body;

    if (!task_id || !volunteer_id) {
        return res.status(400).json({
            message: "Missing task details."
        });
    }

    const checkSql = `
        SELECT
            vt.task_id,
            requests.donation_id
        FROM volunteer_tasks AS vt
        JOIN requests
        ON vt.request_id = requests.request_id
        JOIN users
        ON users.user_id = vt.volunteer_id
        WHERE vt.task_id = ?
        AND vt.volunteer_id = ?
        AND vt.status = 'Assigned'
        AND users.role = 'Volunteer'
    `;

    db.query(checkSql, [task_id, volunteer_id], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to verify task."
            });
        }

        if (results.length === 0) {
            return res.status(400).json({
                message: "Task not found or already collected."
            });
        }

        const donationId = results[0].donation_id;

        const updateTaskSql = `
            UPDATE volunteer_tasks
            SET status = 'Collected',
                collected_at = NOW()
            WHERE task_id = ?
        `;

        db.query(updateTaskSql, [task_id], (err) => {

            if (err) {
                console.log(err);
                return res.status(500).json({
                    message: "Unable to update task."
                });
            }

            const updateDonationSql = `
                UPDATE donations
                SET status = 'Collected'
                WHERE donation_id = ?
            `;

            db.query(updateDonationSql, [donationId], (err) => {

                if (err) {
                    console.log(err);
                    return res.status(500).json({
                        message: "Unable to update donation."
                    });
                }

                res.json({
                    success: true,
                    message: "Food marked as collected successfully!"
                });

            });

        });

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
                message: "Unable to retrieve registered users."
            });
        }

        res.json(results);

    });

});

app.post('/volunteer-cancel-task', (req, res) => {

    const { task_id, volunteer_id } = req.body;

    if (!task_id || !volunteer_id) {
        return res.status(400).json({
            message: "Missing task details."
        });
    }

    const checkSql = `
        SELECT task_id
        FROM volunteer_tasks
        WHERE task_id = ?
        AND volunteer_id = ?
        AND status = 'Assigned'
    `;

    db.query(checkSql, [task_id, volunteer_id], (err, results) => {

        if (err) {
            console.log(err);
            return res.status(500).json({
                message: "Unable to verify task."
            });
        }

        if (results.length === 0) {
            return res.status(400).json({
                message: "Task cannot be cancelled."
            });
        }

        const updateSql = `
            UPDATE volunteer_tasks
            SET status = 'Cancelled'
            WHERE task_id = ?
            AND volunteer_id = ?
            AND status = 'Assigned'
        `;

        db.query(updateSql, [task_id, volunteer_id], (err, result) => {

            if (err) {
                console.log(err);
                return res.status(500).json({
                    message: "Unable to cancel task."
                });
            }

            if (result.affectedRows === 0) {
                return res.status(400).json({
                    message: "Task is no longer available for cancellation."
                });
            }

            res.json({
                success: true,
                message: "Task cancelled successfully! Another volunteer can accept it."
            });

        });

    });

});

// Start server
app.listen(PORT, () => {
    console.log(`ANNAM is running at http://localhost:${PORT}`);
});
