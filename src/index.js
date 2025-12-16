const { Telegraf, session } = require('telegraf');
const config = require('./db/config');
const { initDB } = require('./db');

const auth = require('./middlewares/auth');
const limiter = require('./middlewares/limiter');

const { setupMain } = require('./controllers/main');
const setupChat = require('./controllers/chat');
const setupAdmin = require('./controllers/admin');

initDB();

const bot = new Telegraf(config.BOT_TOKEN);
bot.use(session());
bot.use(auth);
bot.use(limiter);

setupMain(bot);
setupChat(bot);
setupAdmin(bot);

bot.launch();
console.log('🤖 Bot started');

process.once('SIGINT', () => bot.stop());
process.once('SIGTERM', () => bot.stop());