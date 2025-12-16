const { Markup } = require('telegraf');
const { setAgreed, getUserByCode, updateUserLang } = require('../db');
const TEXTS = require('../locales');

const STATE = { IDLE: 0, WRITING_TO: 1 };

const safeEditOrReply = async (ctx, text, opts) => {
    try { return await ctx.editMessageText(text, opts); } catch { }
    await ctx.reply(text, opts);
};

const sendMainMenu = async (ctx) => {
    const { lang, user } = ctx.session, botInfo = await ctx.telegram.getMe();
    await safeEditOrReply(ctx, TEXTS[lang || 'en'].menu_text.replace('{link}', `t.me/${botInfo.username}?start=${user.link_code}`), {
        reply_markup: Markup.inlineKeyboard([
            [Markup.button.switchToChat(TEXTS[lang || 'en'].share, `t.me/${botInfo.username}?start=${user.link_code}`)],
            [Markup.button.callback(TEXTS[lang || 'en'].change_lang, 'change_lang')]
        ]).reply_markup,
        disable_web_page_preview: true
    });
};

const setupMain = (bot) => {
    const handleLang = (lang) => async (ctx) => {
        ctx.session.lang = lang; ctx.session.user.language = lang;
        updateUserLang(ctx.from.id, lang);
        await ctx.answerCbQuery();
        sendMainMenu(ctx);
    };

    bot.start(async (ctx) => {
        const [, code] = ctx.message.text.split(' ');
        const lang = ctx.session.lang || 'en';

        if (!ctx.session.user?.language) {
            return ctx.reply("Выберите язык / Choose language", Markup.inlineKeyboard([
                [Markup.button.callback('Русский 🇷🇺', 'set_lang_ru'), Markup.button.callback('English 🇺🇸', 'set_lang_en')]
            ]));
        }
        if (!ctx.session.user?.agreed_to_terms) {
            return ctx.replyWithMarkdown(TEXTS[lang].agreement, Markup.inlineKeyboard([
                [Markup.button.callback(TEXTS[lang].accept, 'agree_terms')]
            ]));
        }
        if (code) return handleTargetCode(ctx, code);
        sendMainMenu(ctx);
    });

    bot.action('set_lang_ru', handleLang('ru'));
    bot.action('set_lang_en', handleLang('en'));

    bot.action('agree_terms', async (ctx) => {
        setAgreed(ctx.from.id); ctx.session.user.agreed_to_terms = 1;
        await ctx.answerCbQuery();
        ctx.session.pendingTargetCode ? (handleTargetCode(ctx, ctx.session.pendingTargetCode), ctx.session.pendingTargetCode = null) : sendMainMenu(ctx);
    });

    bot.action('change_lang', async (ctx) => ctx.editMessageText('🇷🇺 / 🇺🇸', Markup.inlineKeyboard([
        [Markup.button.callback('Русский 🇷🇺', 'set_lang_ru'), Markup.button.callback('English 🇺🇸', 'set_lang_en')],
        [Markup.button.callback('🔙', 'main_menu')]
    ])));

    bot.action('main_menu', sendMainMenu);
    bot.action('cancel_write', async (ctx) => (ctx.session.state = 0, ctx.session.targetId = null, ctx.answerCbQuery(), sendMainMenu(ctx)));
};

async function handleTargetCode(ctx, code) {
    const lang = ctx.session.lang || 'en', row = await getUserByCode(code);
    if (!row) return ctx.reply(TEXTS[lang].user_not_found);
    if (row.id === ctx.from.id) return ctx.reply(TEXTS[lang].self_link);

    ctx.session.state = STATE.WRITING_TO;
    ctx.session.targetId = row.id;
    ctx.reply(TEXTS[lang].write_mode, Markup.inlineKeyboard([[Markup.button.callback(TEXTS[lang].menu, 'cancel_write')]]));
}

module.exports = { setupMain, handleTargetCode, STATE };