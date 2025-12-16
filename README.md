<div align="center">

# 🤖 AnonChat Bot

**Anonymous messaging through Telegram**

Send messages anonymously to any user via the bot.

</div>

## Features

- 🔒 Fully anonymous messaging
- 🌍 Multi-language support (RU/EN)
- 📎 Media support (photos, videos, documents, stickers)
- ✨ Text formatting (bold, italic, spoilers, links)
- 👑 Admin panel with broadcast and statistics
- 📊 Message logging system

## Quick Start

```bash
git clone https://github.com/yourusername/anonchat-bot.git
cd anonchat-bot
npm install
```

Create `.env` file:

```env
BOT_TOKEN=your_bot_token_here
ADMIN_ID=your_telegram_id
RATE_LIMIT_TIME=3000
DB_PATH=./anonbot.db
```

Run the bot:

```bash
npm start
```

## Usage

1. Start the bot with `/start`
2. Forward any message from someone to the bot
3. Reply to that forwarded message
4. Your reply will be sent anonymously to that person

## Admin Commands

- `/admin` - Open admin panel
- Broadcast messages to all users
- View statistics (1d/3d/7d/30d/all)
- View message logs with pagination

## Tech Stack

- Node.js + Telegraf
- SQLite database
- i18n support

## License

MIT © 2025