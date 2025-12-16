require('dotenv').config();

module.exports = {
    BOT_TOKEN: process.env.BOT_TOKEN,
    ADMIN_ID: parseInt(process.env.ADMIN_ID) || 0,
    DB_FILE: process.env.DATABASE_PATH,
    RATE_LIMIT_TIME: parseInt(process.env.RATE_LIMIT_TIME)
};