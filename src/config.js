import 'dotenv/config';

const DEFAULT_SPREADSHEET_ID = '1_Udcpm6oIWIdROvbUEfhwohIHKt2NFdsFoHJZzA4AKc';

function parseInteger(value, fallback) {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseChatIds(value) {
  if (!value) {
    return new Set();
  }

  return new Set(
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

export function loadConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();

  if (!token) {
    throw new Error('Set TELEGRAM_BOT_TOKEN in .env or environment variables.');
  }

  return {
    telegramToken: token,
    spreadsheetId: process.env.SPREADSHEET_ID?.trim() || DEFAULT_SPREADSHEET_ID,
    indexSheetName: process.env.INDEX_SHEET_NAME?.trim() || 'Оглавление',
    cacheTtlMs: parseInteger(process.env.CACHE_TTL_SECONDS, 600) * 1000,
    allowedChatIds: parseChatIds(process.env.ALLOWED_CHAT_IDS),
  };
}
