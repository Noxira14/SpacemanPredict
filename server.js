require('dotenv').config();
const express = require('express');
const apiRouter = require('./api');
const { initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
initDb();

// Middleware
app.use(express.json()); // For parsing application/json
app.use(express.urlencoded({ extended: true })); // For parsing application/x-www-form-urlencoded

// API routes
app.use('/api', apiRouter);

// Basic route for testing
app.get('/', (req, res) => {
    res.send('Spaceman Predict API is running!');
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});


