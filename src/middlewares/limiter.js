const { RATE_LIMIT_TIME, ADMIN_ID } = require('../db/config');
const TEXTS = require('../locales');

const rateLimit = new Map();

setInterval(() => {
    const now = Date.now();
    for (const [userId, timestamp] of rateLimit) {
        if (now - timestamp > RATE_LIMIT_TIME * 2) rateLimit.delete(userId);
    }
}, 86400_000);

const checkRateLimit = async (ctx, next) => {
    const userId = ctx.from.id;

    if (userId === ADMIN_ID) return next();

    const now = Date.now();
    const lastTime = rateLimit.get(userId);

    if (lastTime && now - lastTime < RATE_LIMIT_TIME) {
        return ctx.reply(TEXTS[ctx.session?.lang || 'en'].spam_alert);
    }

    rateLimit.set(userId, now);
    return next();
};

module.exports = checkRateLimit;