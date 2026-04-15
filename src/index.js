import { createBot } from './bot.js';
import { loadConfig } from './config.js';
import { GoogleSheetsClient } from './googleSheets.js';

const config = loadConfig();
const sheets = new GoogleSheetsClient({
  spreadsheetId: config.spreadsheetId,
  indexSheetName: config.indexSheetName,
  cacheTtlMs: config.cacheTtlMs,
});

const bot = createBot({ config, sheets });

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));

await bot.launch();
console.log('Telegram bot is running.');
