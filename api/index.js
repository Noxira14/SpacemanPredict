const express = require("express");
const bodyParser = require("body-parser");
const { addRoundsBatch, getAllRounds, clearRounds, getUserRole, setUserRole } = require("../db");
const { parseCsv, generateCsv } = require("../utils/csvHandler");
const { trainModel, predictNextMultiplier, getStats } = require("../ml"); // Assume these functions exist
const { runBacktest } = require("../ml/backtester"); // Assume this function exists

const router = express.Router();

// Middleware untuk otentikasi dan otorisasi (sederhana untuk demo)
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (token == null) return res.sendStatus(401); // Unauthorized

    // Di sini Anda akan memverifikasi token (misalnya JWT, API Key)
    // Untuk demo, kita asumsikan token adalah "ibra_admin_token" untuk admin
    // dan "user_token" untuk user biasa.
    // Dalam produksi, ini harus lebih aman dan terintegrasi dengan sistem otentikasi.

    if (token === process.env.ADMIN_API_TOKEN) {
        req.user = { id: "admin_user", role: "admin" };
    } else if (token === process.env.USER_API_TOKEN) {
        req.user = { id: "regular_user", role: "user" };
    } else {
        return res.sendStatus(403); // Forbidden
    }
    next();
};

const authorizeRole = (roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).send("Akses Ditolak: Anda tidak memiliki izin.");
    }
    next();
};

// Endpoint API

// Import CSV (Admin Only)
router.post("/import", authenticateToken, authorizeRole(["admin"]), bodyParser.text({ type: "text/csv" }), async (req, res) => {
    try {
        const rounds = await parseCsv(req.body);
        addRoundsBatch(rounds);
        res.status(200).send("CSV imported successfully.");
    } catch (error) {
        res.status(400).send(`Error importing CSV: ${error.message}`);
    }
});

// Export CSV (Admin Only)
router.get("/export", authenticateToken, authorizeRole(["admin"]), async (req, res) => {
    try {
        const rounds = getAllRounds();
        const csv = await generateCsv(rounds);
        res.header("Content-Type", "text/csv");
        res.attachment("rounds_export.csv");
        res.send(csv);
    } catch (error) {
        res.status(500).send(`Error exporting CSV: ${error.message}`);
    }
});

// Train Model (Admin Only)
router.post("/train", authenticateToken, authorizeRole(["admin"]), bodyParser.json(), async (req, res) => {
    try {
        const { threshold, lookback } = req.body;
        await trainModel(threshold, lookback);
        res.status(200).send("Model training initiated.");
    } catch (error) {
        res.status(500).send(`Error training model: ${error.message}`);
    }
});

// Predict Next Multiplier (Admin & User)
router.get("/predict", authenticateToken, authorizeRole(["admin", "user"]), async (req, res) => {
    try {
        const prediction = await predictNextMultiplier();
        res.status(200).json(prediction);
    } catch (error) {
        res.status(500).send(`Error getting prediction: ${error.message}`);
    }
});

// Get Statistics (Admin & User)
router.get("/stats", authenticateToken, authorizeRole(["admin", "user"]), async (req, res) => {
    try {
        const { n } = req.query;
        const stats = await getStats(parseInt(n) || 200);
        res.status(200).json(stats);
    } catch (error) {
        res.status(500).send(`Error getting statistics: ${error.message}`);
    }
});

// Run Backtest (Admin Only)
router.post("/backtest", authenticateToken, authorizeRole(["admin"]), bodyParser.json(), async (req, res) => {
    try {
        const { prob_threshold, bet } = req.body;
        const results = await runBacktest(prob_threshold, bet);
        res.status(200).json(results);
    } catch (error) {
        res.status(500).send(`Error running backtest: ${error.message}`);
    }
});

// Clear Rounds (Admin Only)
router.delete("/clear", authenticateToken, authorizeRole(["admin"]), async (req, res) => {
    try {
        clearRounds();
        res.status(200).send("All rounds cleared.");
    } catch (error) {
        res.status(500).send(`Error clearing rounds: ${error.message}`);
    }
});

// Set User Role (Admin Only)
router.post("/admin/set-role", authenticateToken, authorizeRole(["admin"]), bodyParser.json(), async (req, res) => {
    try {
        const { userId, role } = req.body;
        if (!userId || !role || !["admin", "user"].includes(role)) {
            return res.status(400).send("Invalid userId or role.");
        }
        setUserRole(userId, role);
        res.status(200).send(`User ${userId} role set to ${role}.`);
    } catch (error) {
        res.status(500).send(`Error setting user role: ${error.message}`);
    }
});

module.exports = router;

