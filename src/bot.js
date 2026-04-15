import { Markup, Telegraf } from 'telegraf';
import {
  buttonText,
  formatMatches,
  formatNamesPage,
  formatNoMatches,
  formatSheetMessages,
} from './formatter.js';
import { findMatches } from './search.js';

const PAGE_SIZE = 10;
const AUTO_OPEN_SCORE = 83;

function listKeyboard(names, page) {
  const totalPages = Math.max(Math.ceil(names.length / PAGE_SIZE), 1);
  const safePage = Math.min(Math.max(page, 0), totalPages - 1);
  const start = safePage * PAGE_SIZE;
  const rows = names.slice(start, start + PAGE_SIZE).map((name, offset) => [
    Markup.button.callback(buttonText(name), `dev:${start + offset}`),
  ]);

  if (totalPages > 1) {
    rows.push([
      Markup.button.callback('Назад', safePage > 0 ? `page:${safePage - 1}` : 'noop'),
      Markup.button.callback(`${safePage + 1}/${totalPages}`, 'noop'),
      Markup.button.callback('Вперёд', safePage < totalPages - 1 ? `page:${safePage + 1}` : 'noop'),
    ]);
  }

  return Markup.inlineKeyboard(rows);
}

function matchesKeyboard(matches) {
  return Markup.inlineKeyboard(
    matches.map((match) => [Markup.button.callback(buttonText(match.name), `dev:${match.index}`)]),
  );
}

async function replyWithSheet(ctx, sheets, index) {
  const sheet = await sheets.getSheetByIndex(index);

  if (!sheet) {
    await ctx.reply('Раздел не найден. Обновите список командой /refresh.');
    return;
  }

  const messages = formatSheetMessages(sheet);

  for (const message of messages) {
    await ctx.reply(message, {
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
  }
}

async function replyWithList(ctx, sheets, page = 0, edit = false) {
  const names = await sheets.getNames();
  const { safePage, text } = formatNamesPage(names, page, PAGE_SIZE);
  const payload = {
    parse_mode: 'HTML',
    ...listKeyboard(names, safePage),
  };

  if (edit && ctx.callbackQuery?.message) {
    await ctx.editMessageText(text, payload);
    return;
  }

  await ctx.reply(text, payload);
}

function isAllowed(ctx, allowedChatIds) {
  if (!allowedChatIds.size) {
    return true;
  }

  const chatId = ctx.chat?.id ? String(ctx.chat.id) : '';
  return allowedChatIds.has(chatId);
}

function buildHelpText() {
  return [
    '<b>База условий застройщиков</b>',
    '',
    'Напишите название застройщика или раздела, например: <code>Брусника</code>, <code>4D</code>, <code>Комиссия</code>.',
    '',
    '/list - открыть список разделов',
    '/refresh - обновить данные из Google Таблицы',
    '/help - подсказка',
  ].join('\n');
}

export function createBot({ config, sheets }) {
  const bot = new Telegraf(config.telegramToken);

  bot.use(async (ctx, next) => {
    if (!isAllowed(ctx, config.allowedChatIds)) {
      await ctx.reply('Доступ к боту ограничен.');
      return;
    }

    await next();
  });

  bot.start(async (ctx) => {
    await ctx.reply(buildHelpText(), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('Открыть список', 'page:0')],
      ]),
    });
  });

  bot.help(async (ctx) => {
    await ctx.reply(buildHelpText(), {
      parse_mode: 'HTML',
    });
  });

  bot.command('list', async (ctx) => {
    await replyWithList(ctx, sheets);
  });

  bot.command('refresh', async (ctx) => {
    const names = await sheets.refresh();
    await ctx.reply(`Данные обновлены. Разделов в списке: ${names.length}.`);
  });

  bot.action('noop', async (ctx) => {
    await ctx.answerCbQuery();
  });

  bot.action(/^page:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    await replyWithList(ctx, sheets, Number(ctx.match[1]), true);
  });

  bot.action(/^dev:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery('Загружаю раздел...');
    await replyWithSheet(ctx, sheets, Number(ctx.match[1]));
  });

  bot.on('text', async (ctx) => {
    const query = ctx.message.text.trim();

    if (!query) {
      return;
    }

    const names = await sheets.getNames();
    const matches = findMatches(query, names);

    if (!matches.length) {
      await ctx.reply(formatNoMatches(query), {
        parse_mode: 'HTML',
      });
      return;
    }

    if (matches[0].score >= AUTO_OPEN_SCORE) {
      await replyWithSheet(ctx, sheets, matches[0].index);
      return;
    }

    await ctx.reply(formatMatches(matches), {
      parse_mode: 'HTML',
      ...matchesKeyboard(matches),
    });
  });

  bot.catch((error, ctx) => {
    console.error('Bot error:', error);
    return ctx.reply('Не удалось обработать запрос. Попробуйте ещё раз или обновите данные командой /refresh.');
  });

  return bot;
}
