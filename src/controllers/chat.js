const { logMessage } = require('../db');
const TEXTS = require('../locales');
const replyMap = new Map();

const shiftEntities = (entities, offset) => entities?.map(e => ({ ...e, offset: e.offset + offset })) || [];

const setupChat = (bot) => {
    const mediaHandlers = {
        photo: (ctx, targetId) => bot.telegram.sendPhoto(targetId, ctx.message.photo.slice(-1)[0].file_id),
        video: (ctx, targetId) => bot.telegram.sendVideo(targetId, ctx.message.video.file_id),
        video_note: (ctx, targetId) => bot.telegram.sendVideoNote(targetId, ctx.message.video_note.file_id),
        animation: (ctx, targetId) => bot.telegram.sendAnimation(targetId, ctx.message.animation.file_id),
        sticker: (ctx, targetId) => bot.telegram.sendSticker(targetId, ctx.message.sticker.file_id),
        document: (ctx, targetId) => bot.telegram.sendDocument(targetId, ctx.message.document.file_id),
        voice: (ctx, targetId) => bot.telegram.sendVoice(targetId, ctx.message.voice.file_id),
        audio: (ctx, targetId) => bot.telegram.sendAudio(targetId, ctx.message.audio.file_id)
    };

    const mediaTypes = Object.keys(mediaHandlers);

    bot.on('message', async (ctx, next) => {
        const lang = ctx.session.lang || 'en';
        if (ctx.message.text?.startsWith('/')) return next();

        let targetId = ctx.session.targetId ||
            (ctx.message.reply_to_message?.message_id && replyMap.get(ctx.message.reply_to_message.message_id));

        if (!targetId) return next();

        const prefix = TEXTS[lang].msg_received, suffix = TEXTS[lang].reply_hint || '';

        try {
            let sentMessage, mediaType;

            if (ctx.message.text || ctx.message.caption) {
                const text = ctx.message.text || ctx.message.caption;
                const entities = ctx.message.entities || ctx.message.caption_entities;
                const fullText = `${prefix}${text}${suffix}`;
                const opts = { entities: shiftEntities(entities, prefix.length) };

                if (ctx.message.text) {
                    sentMessage = await bot.telegram.sendMessage(targetId, fullText, opts);
                } else {
                    mediaType = mediaTypes.find(t => ctx.message[t]);
                    sentMessage = mediaType
                        ? await mediaHandlers[mediaType](ctx, targetId, fullText, opts)
                        : await mediaHandlers.photo(ctx, targetId, fullText, opts);
                }
            }
            else {
                mediaType = mediaTypes.find(t => ctx.message[t]);
                sentMessage = mediaType ? await mediaHandlers[mediaType](ctx, targetId) : null;
            }

            logMessage(ctx.from.id, targetId, ctx.message.text || ctx.message.caption || `[${mediaType || 'unknown'}]`);
            await ctx.reply(TEXTS[lang].msg_sent);

            if (sentMessage?.message_id) replyMap.set(sentMessage.message_id, ctx.from.id);
            ctx.session.state = 0;
            ctx.session.targetId = null;

        } catch (e) {
            console.error(e);
            await ctx.reply(TEXTS[lang].user_not_found);
        }
    });
};

module.exports = setupChat;