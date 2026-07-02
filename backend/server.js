const express = require('express');
const { Pool } = require('pg');
const app = express();
app.use(express.json());

// Cloud Database configuration profile
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'ticket_db',
    password: 'YourSecurePassword123',
    port: 5432,
});

// Endpoint to fetch real-time seats
app.get('/api/seats', async (req, res) => {
    try {
        const result = await pool.query('SELECT available_seats FROM events WHERE id = 1');
        res.json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Secure booking transaction endpoint
app.post('/api/book', async (req, res) => {
    const { eventId, customerName, seats } = req.body;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const eventRes = await client.query('SELECT available_seats FROM events WHERE id = $1 FOR UPDATE', [eventId]);
        const availableSeats = eventRes.rows[0].available_seats;

        if (availableSeats < seats) throw new Error('Not enough seats remaining!');

        await client.query('UPDATE events SET available_seats = available_seats - $1 WHERE id = $2', [seats, eventId]);
        await client.query('INSERT INTO bookings (event_id, customer_name, seats_booked) VALUES ($1, $2, $3)', [eventId, customerName, seats]);
        
        await client.query('COMMIT');
        res.json({ success: true, message: 'Booking confirmed successfully!' });
    } catch (err) {
        await client.query('ROLLBACK');
        res.status(400).json({ success: false, error: err.message });
    } finally { client.release(); }
});

app.listen(5000, () => console.log('Backend engine online on port 5000'));