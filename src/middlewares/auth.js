const { getUser, createUser, generateLinkCode } = require('../db');
const { Markup } = require('telegraf');
const TEXTS = require('../locales');

module.exports = async (ctx, next) => {
  ctx.session ??= { lang: 'en', state: 0, targetId: null };

  if (ctx.chat?.type !== 'private') return next();

  let user = await getUser(ctx.from.id);
  if (!user) {
    await createUser(ctx.from, generateLinkCode());
    user = await getUser(ctx.from.id);
  }

  Object.assign(ctx.session, { user });
  ctx.session.lang = user.language || ctx.session.lang;

  const t = TEXTS[ctx.session.lang];
  const isCallback = !!ctx.callbackQuery;

  if (!user.language && !isCallback) {
    return ctx.reply(TEXTS.en.choose_language, Markup.inlineKeyboard([
      [Markup.button.callback('Русский 🇷🇺', 'set_lang_ru'), Markup.button.callback('English 🇺🇸', 'set_lang_en')]
    ]));
  }

  if (!user.agreed_to_terms && !isCallback) {
    return ctx.replyWithMarkdown(t.agreement, Markup.inlineKeyboard([
      [Markup.button.callback(t.accept, 'agree_terms')]
    ]));
  }

  return next();
};