const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.resolve(__dirname, '..', 'data', 'spaceman_predict.db');

let db;

function initDb() {
    db = new Database(DB_PATH, { verbose: console.log });
    db.pragma('journal_mode = WAL');

    db.exec(`
        CREATE TABLE IF NOT EXISTS rounds (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ts TEXT NOT NULL,
            multiplier REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, -- Telegram User ID
            role TEXT NOT NULL DEFAULT 'user' -- 'admin' or 'user'
        );

        CREATE TABLE IF NOT EXISTS runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            strategy_name TEXT,
            results TEXT, -- JSON string of backtest results
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    `);
    console.log('Database initialized and tables created.');
}

function getDb() {
    if (!db) {
        initDb();
    }
    return db;
}

// Rounds management
function addRound(ts, multiplier) {
    const stmt = getDb().prepare('INSERT INTO rounds (ts, multiplier) VALUES (?, ?)');
    stmt.run(ts, multiplier);
}

function addRoundsBatch(rounds) {
    const insert = getDb().prepare('INSERT INTO rounds (ts, multiplier) VALUES (?, ?)');
    const insertMany = getDb().transaction((rows) => {
        for (const row of rows) insert.run(row.ts, row.multiplier);
    });
    insertMany(rounds);
}

function getAllRounds() {
    return getDb().prepare('SELECT * FROM rounds ORDER BY ts ASC').all();
}

function getLatestRounds(n) {
    return getDb().prepare('SELECT * FROM rounds ORDER BY ts DESC LIMIT ?').all(n).reverse();
}

function clearRounds() {
    getDb().exec('DELETE FROM rounds');
    console.log('All rounds cleared.');
}

// User management
function getUser(userId) {
    return getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

function createUser(userId) {
    const stmt = getDb().prepare('INSERT OR IGNORE INTO users (id, role) VALUES (?, ?)');
    stmt.run(userId, 'user');
}

function setUserRole(userId, role) {
    const stmt = getDb().prepare('UPDATE users SET role = ? WHERE id = ?');
    stmt.run(role, userId);
}

function getUserRole(userId) {
    const user = getUser(userId);
    return user ? user.role : null;
}

// Backtest runs management
function addRun(userId, timestamp, strategyName, results) {
    const stmt = getDb().prepare('INSERT INTO runs (user_id, timestamp, strategy_name, results) VALUES (?, ?, ?, ?)');
    stmt.run(userId, timestamp, strategyName, JSON.stringify(results));
}

function getRunsByUserId(userId) {
    return getDb().prepare('SELECT * FROM runs WHERE user_id = ? ORDER BY timestamp DESC').all(userId).map(run => ({
        ...run,
        results: JSON.parse(run.results)
    }));
}

module.exports = {
    initDb,
    getDb,
    addRound,
    addRoundsBatch,
    getAllRounds,
    getLatestRounds,
    clearRounds,
    getUser,
    createUser,
    setUserRole,
    getUserRole,
    addRun,
    getRunsByUserId
};

