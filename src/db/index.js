const sqlite3 = require('sqlite3').verbose();
const { DB_FILE } = require('./config');
const crypto = require('crypto');

const db = new sqlite3.Database(DB_FILE);

const initDB = () => {
    db.serialize(() => {
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            username TEXT,
            first_name TEXT,
            language TEXT DEFAULT NULL,
            link_code TEXT UNIQUE,
            agreed_to_terms INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            from_user_id INTEGER,
            to_user_id INTEGER,
            text TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
    });
};

const generateLinkCode = () => crypto.randomBytes(4).toString('hex');

const getUser = (id) => new Promise((resolve, reject) => {
    db.get("SELECT * FROM users WHERE id = ?", [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
    });
});

const getUserByCode = (code) => new Promise((resolve, reject) => {
    db.get("SELECT * FROM users WHERE link_code = ?", [code], (err, row) => {
        if (err) reject(err);
        else resolve(row);
    });
});

const createUser = (user, code) => new Promise((resolve, reject) => {
    db.run("INSERT OR IGNORE INTO users (id, username, first_name, link_code) VALUES (?, ?, ?, ?)",
        [user.id, user.username, user.first_name, code],
        function (err) {
            if (err) reject(err);
            else resolve(this.lastID);
        }
    );
});

const updateUserLang = (id, lang) => {
    db.run("UPDATE users SET language = ? WHERE id = ?", [lang, id]);
};

const setAgreed = (id) => {
    db.run("UPDATE users SET agreed_to_terms = 1 WHERE id = ?", [id]);
};

const logMessage = (from, to, text) => {
    db.run("INSERT INTO messages (from_user_id, to_user_id, text) VALUES (?, ?, ?)", [from, to, text]);
};

const getAllUsers = () => new Promise((resolve) => {
    db.all("SELECT id, username FROM users", [], (err, rows) => {
        resolve(rows || []);
    });
});

const getStatsPeriod = (days = 0) => {
    return new Promise((resolve) => {
        let userQuery = "SELECT COUNT(*) as totalUsers, SUM(CASE WHEN created_at >= datetime('now', ?) THEN 1 ELSE 0 END) as newUsers FROM users";
        let msgQuery = "SELECT COUNT(*) as totalMessages, SUM(CASE WHEN created_at >= datetime('now', ?) THEN 1 ELSE 0 END) as newMessages FROM messages";
        let period = days === 0 ? '-1000 years' : `-${days} days`;

        db.get(userQuery, [period], (err, uRow) => {
            db.get(msgQuery, [period], (err, mRow) => {
                resolve({
                    totalUsers: uRow?.totalUsers || 0,
                    newUsers: uRow?.newUsers || 0,
                    totalMessages: mRow?.totalMessages || 0,
                    newMessages: mRow?.newMessages || 0
                });
            });
        });
    });
};

const getLogs = (limit = 50) => {
    return new Promise((resolve) => {
        db.all(`SELECT m.id, m.text, m.created_at,
                       u_from.id as from_user_id, u_from.username as from_username,
                       u_to.id as to_user_id, u_to.username as to_username
                FROM messages m
                LEFT JOIN users u_from ON u_from.id = m.from_user_id
                LEFT JOIN users u_to ON u_to.id = m.to_user_id
                ORDER BY m.id DESC
                LIMIT ?`, [limit], (err, rows) => {
            resolve(rows || []);
        });
    });
};

module.exports = {
    initDB,
    generateLinkCode,
    getUser,
    getUserByCode,
    createUser,
    updateUserLang,
    setAgreed,
    logMessage,
    getAllUsers,
    getStatsPeriod,
    getLogs
};