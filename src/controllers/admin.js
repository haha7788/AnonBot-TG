const { ADMIN_ID } = require('../db/config');
const { getStatsPeriod, getAllUsers, getLogs } = require('../db');
const { Markup } = require('telegraf');
const TEXTS = require('../locales');

const adminSessions = new Map();
const logsCache = new Map();

const setupAdmin = (bot) => {
    const getLang = (ctx) => ctx.session?.lang || 'en';

    const safeEditOrReply = async (ctx, text, extra) => {
        if (ctx.updateType === 'callback_query' && ctx.callbackQuery?.message) {
            try { return await ctx.editMessageText(text, extra); } catch { }
        }
        await ctx.reply(text, extra);
    };

    const periodButtonsByLang = (lang) => [
        TEXTS[lang].admin_period_1d, TEXTS[lang].admin_period_3d,
        TEXTS[lang].admin_period_7d, TEXTS[lang].admin_period_30d,
        TEXTS[lang].admin_period_all
    ].map((label, i) => Markup.button.callback(label, `stats_${[1, 3, 7, 30, 0][i]}`));

    const showAdminMenu = async (ctx) => {
        const lang = getLang(ctx);
        await safeEditOrReply(ctx, TEXTS[lang].admin_panel, {
            parse_mode: 'Markdown',
            reply_markup: Markup.inlineKeyboard([
                [Markup.button.callback(TEXTS[lang].admin_broadcast_btn, 'admin_broadcast')],
                [Markup.button.callback(TEXTS[lang].admin_stats_btn, 'admin_stats')],
                [Markup.button.callback(TEXTS[lang].admin_logs_btn, 'admin_logs')]
            ]).reply_markup
        });
    };

    bot.command('admin', (ctx) => ctx.from.id === ADMIN_ID && showAdminMenu(ctx));

    const showStats = async (ctx, periodKey) => {
        if (ctx.from.id !== ADMIN_ID) return;
        const lang = getLang(ctx);
        const stats = await getStatsPeriod(periodKey);
        const periodLabel = periodKey === 0 ? TEXTS[lang].admin_period_all : `${periodKey} ${lang === 'ru' ? 'дней' : 'days'}`;

        const statsMsg = TEXTS[lang].admin_stats_title
            .replace('{period}', periodLabel)
            .replace('{totalUsers}', stats.totalUsers)
            .replace('{newUsers}', stats.newUsers)
            .replace('{totalMessages}', stats.totalMessages)
            .replace('{newMessages}', stats.newMessages);

        await ctx.editMessageText(statsMsg, {
            parse_mode: 'Markdown',
            reply_markup: Markup.inlineKeyboard([
                periodButtonsByLang(lang),
                [Markup.button.callback(TEXTS[lang].admin_back, 'admin_menu')]
            ]).reply_markup
        });
    };

    [1, 3, 7, 30, 0].forEach(key => bot.action(`stats_${key}`, ctx => showStats(ctx, key)));
    bot.action('admin_stats', ctx => showStats(ctx, 1));

    const sendMedia = (targetId, content) => {
        const opts = { caption: content.caption, caption_entities: content.caption_entities };
        return content.photo ? ctx.telegram.sendPhoto(targetId, content.photo.slice(-1)[0].file_id, opts) :
            content.video ? ctx.telegram.sendVideo(targetId, content.video.file_id, opts) :
                content.document ? ctx.telegram.sendDocument(targetId, content.document.file_id, opts) :
                    Promise.resolve();
    };

    bot.action('admin_broadcast', async (ctx) => {
        if (ctx.from.id !== ADMIN_ID) return;
        const lang = getLang(ctx);
        adminSessions.set(ctx.from.id, { stage: 'waiting_for_content', content: null });
        await ctx.editMessageText(TEXTS[lang].admin_broadcast_prompt, {
            reply_markup: Markup.inlineKeyboard([
                [Markup.button.callback(TEXTS[lang].admin_back, 'admin_menu')]
            ]).reply_markup
        });
    });

    bot.on('message', async (ctx, next) => {
        if (ctx.from.id !== ADMIN_ID) return next();
        const session = adminSessions.get(ctx.from.id);
        if (!session?.stage === 'waiting_for_content') return next();

        session.stage = 'preview';
        session.content = ctx.message;
        const keyboard = Markup.inlineKeyboard([
            [Markup.button.callback('✅ Отправить', 'broadcast_send')],
            [Markup.button.callback('❌ Отмена', 'broadcast_cancel')]
        ]).reply_markup;

        if (ctx.message.text && !ctx.message.photo && !ctx.message.video && !ctx.message.document) {
            await ctx.reply(TEXTS[getLang(ctx)].admin_preview_title, { reply_markup: keyboard });
            return ctx.reply(ctx.message.text, { entities: ctx.message.entities });
        }
        await (ctx.replyWithPhoto || ctx.replyWithVideo || ctx.replyWithDocument)?.call(ctx,
            ctx.message.photo?.slice(-1)[0]?.file_id || ctx.message.video?.file_id || ctx.message.document?.file_id,
            { caption: ctx.message.caption, caption_entities: ctx.message.caption_entities, reply_markup: keyboard }
        );
    });

    bot.action('broadcast_send', async (ctx) => {
        const session = adminSessions.get(ctx.from.id);
        if (!session?.content) return;

        const lang = getLang(ctx), users = await getAllUsers();
        let [successCount, errorCount] = [0, 0];

        for (const u of users) {
            try {
                session.content.text
                    ? await ctx.telegram.sendMessage(u.id, session.content.text, { entities: session.content.entities })
                    : await sendMedia(u.id, session.content);
                successCount++;
            } catch { errorCount++; }
        }

        adminSessions.delete(ctx.from.id);
        await ctx.reply(TEXTS[lang].admin_broadcast_result
            .replace('{success}', successCount)
            .replace('{errors}', errorCount));
        showAdminMenu(ctx);
    });

    bot.action('broadcast_cancel', (ctx) => {
        adminSessions.delete(ctx.from.id);
        showAdminMenu(ctx);
    });

    const showLogAtIndex = async (ctx, index) => {
        const lang = getLang(ctx), adminId = ctx.from.id;
        let cache = logsCache.get(adminId) || (logsCache.set(adminId, { logs: await getLogs(), index: 0 }), logsCache.get(adminId));
        const { logs, index: current } = cache, total = logs.length;

        if (!total) return ctx.editMessageText(TEXTS[lang].admin_logs_empty, {
            reply_markup: Markup.inlineKeyboard([[Markup.button.callback(TEXTS[lang].admin_back, 'admin_menu')]]).reply_markup
        });

        const i = Math.max(0, Math.min(total - 1, index ?? current));
        cache.index = i;
        const r = logs[i];

        const text = `${TEXTS[lang].admin_logs_title.replace('{index}', i + 1).replace('{total}', total)}\n\n` +
            TEXTS[lang].admin_log_full
                .replace('{from_username}', r.from_username || 'unknown')
                .replace('{from_user_id}', r.from_user_id)
                .replace('{to_username}', r.to_username || 'unknown')
                .replace('{to_user_id}', r.to_user_id)
                .replace('{from_chat_id}', r.from_chat_id || r.from_user_id || '-')
                .replace('{to_chat_id}', r.to_chat_id || r.to_user_id || '-')
                .replace('{created_at}', r.created_at)
                .replace('{text}', r.text || '');

        const nav = [];
        if (i > 0) nav.push(Markup.button.callback(TEXTS[lang].admin_prev, `log_prev_${i}`));
        if (i < total - 1) nav.push(Markup.button.callback(TEXTS[lang].admin_next, `log_next_${i}`));

        await ctx.editMessageText(text, {
            reply_markup: Markup.inlineKeyboard([nav, [Markup.button.callback(TEXTS[lang].admin_back, 'admin_menu')]]).reply_markup
        });
    };

    bot.action('admin_logs', (ctx) => (logsCache.delete(ctx.from.id), showLogAtIndex(ctx, 0)));
    bot.action(/log_(prev|next)_(\d+)/, (ctx) => showLogAtIndex(ctx, parseInt(ctx.match[2]) + (ctx.match[1] === 'prev' ? -1 : 1)));
    bot.action('admin_menu', showAdminMenu);
};

module.exports = setupAdmin;