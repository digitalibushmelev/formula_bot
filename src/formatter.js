import { shortenText } from './text.js';

const TELEGRAM_MESSAGE_LIMIT = 3900;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function splitLongBlock(heading, body) {
  const escapedHeading = `<b>${escapeHtml(heading)}</b>`;
  const paragraphs = escapeHtml(body).split(/\n{2,}/);
  const chunks = [];
  let current = `${escapedHeading}\n`;

  for (const paragraph of paragraphs) {
    const addition = `${paragraph}\n\n`;

    if (addition.length > TELEGRAM_MESSAGE_LIMIT - escapedHeading.length - 10) {
      const lines = paragraph.split('\n');
      for (const line of lines) {
        const lineAddition = `${line}\n`;
        if (current.length + lineAddition.length > TELEGRAM_MESSAGE_LIMIT) {
          chunks.push(current.trim());
          current = `${escapedHeading}\n`;
        }
        current += lineAddition;
      }
      current += '\n';
      continue;
    }

    if (current.length + addition.length > TELEGRAM_MESSAGE_LIMIT) {
      chunks.push(current.trim());
      current = `${escapedHeading}\n`;
    }

    current += addition;
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks;
}

export function formatSheetMessages(sheet) {
  const messages = [];
  let current = `<b>${escapeHtml(sheet.title)}</b>\n\n`;

  for (const section of sheet.sections) {
    const block = `<b>${escapeHtml(section.title)}</b>\n${escapeHtml(section.body)}\n\n`;

    if (block.length > TELEGRAM_MESSAGE_LIMIT) {
      if (current.trim()) {
        messages.push(current.trim());
        current = '';
      }
      messages.push(...splitLongBlock(section.title, section.body));
      continue;
    }

    if (current.length + block.length > TELEGRAM_MESSAGE_LIMIT) {
      messages.push(current.trim());
      current = '';
    }

    current += block;
  }

  if (current.trim()) {
    messages.push(current.trim());
  }

  return messages;
}

export function formatNamesPage(names, page, pageSize) {
  const totalPages = Math.max(Math.ceil(names.length / pageSize), 1);
  const safePage = Math.min(Math.max(page, 0), totalPages - 1);
  const start = safePage * pageSize;
  const pageNames = names.slice(start, start + pageSize);
  const lines = pageNames.map((name, index) => `${start + index + 1}. ${escapeHtml(name)}`);

  return {
    safePage,
    text: `<b>Разделы таблицы</b>\nСтраница ${safePage + 1} из ${totalPages}\n\n${lines.join('\n')}`,
  };
}

export function formatMatches(matches) {
  const lines = matches.map((match, index) => `${index + 1}. ${escapeHtml(match.name)}`);

  return `<b>Нашёл несколько вариантов</b>\nВыберите нужный раздел:\n\n${lines.join('\n')}`;
}

export function formatNoMatches(query) {
  return [
    `<b>Ничего не нашёл по запросу:</b> ${escapeHtml(query)}`,
    '',
    'Проверьте написание или откройте список командой /list.',
  ].join('\n');
}

export function buttonText(value) {
  return shortenText(value, 48);
}
