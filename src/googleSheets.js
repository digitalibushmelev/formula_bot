import { parse } from 'csv-parse/sync';
import { cleanText, normalizeText } from './text.js';

const GOOGLE_SHEETS_BASE_URL = 'https://docs.google.com/spreadsheets/d';
const INDEX_TITLE = normalizeText('Условия застройщиков для начисления вознаграждения');
const SHEET_NAME_ALIASES = new Map(
  [
    ['Характер девелопмент (ГК B72)', 'Характер (ГК B72)'],
    ['ТАКТ (Торговый дом СОЮЗ)', 'ТАКТ (ТД Союз)'],
    ['ЭНКО (подрядчик Еврогаз)', 'Еврогаз (ЭНКО)'],
    ['ТРАНШЕВАЯ ИПОТЕКА', 'Траншевая'],
  ].map(([alias, sheetName]) => [normalizeText(alias), sheetName]),
);

function parseCsv(rawCsv) {
  return parse(rawCsv, {
    bom: true,
    relax_column_count: true,
    skip_empty_lines: false,
    trim: false,
  });
}

function joinCells(cells) {
  return cells.map(cleanText).filter(Boolean).join('\n\n');
}

function firstNonEmptyCell(row) {
  return row.map(cleanText).find(Boolean) ?? '';
}

function uniqueNames(rows) {
  const seen = new Set();
  const names = [];

  for (const row of rows) {
    const name = firstNonEmptyCell(row);
    const normalized = normalizeText(name);

    if (!normalized || normalized === INDEX_TITLE || seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    names.push(name);
  }

  return names;
}

export function parseSheet(sheetName, rawCsv) {
  const rows = parseCsv(rawCsv);
  const firstDataRowIndex = rows.findIndex((row) => row.some((cell) => cleanText(cell)));
  const firstDataRow = firstDataRowIndex >= 0 ? rows[firstDataRowIndex].map(cleanText) : [];
  const firstRowLabel = firstDataRow[0] ?? '';
  const firstRowBody = joinCells(firstDataRow.slice(1));
  const hasStandaloneTitle = Boolean(firstRowLabel && !firstRowBody);
  const title = hasStandaloneTitle ? firstRowLabel : sheetName;
  const startIndex = hasStandaloneTitle ? firstDataRowIndex + 1 : firstDataRowIndex;
  const sections = [];
  let currentSection = null;

  for (const row of rows.slice(Math.max(startIndex, 0))) {
    const cells = row.map(cleanText);

    if (!cells.some(Boolean)) {
      continue;
    }

    const label = cells[0] ?? '';
    const body = joinCells(cells.slice(1));

    if (label) {
      currentSection = {
        title: label,
        body,
      };
      sections.push(currentSection);
      continue;
    }

    if (body && currentSection) {
      currentSection.body = [currentSection.body, body].filter(Boolean).join('\n\n');
      continue;
    }

    if (body) {
      currentSection = {
        title: 'Дополнительно',
        body,
      };
      sections.push(currentSection);
    }
  }

  return {
    title: title || sheetName,
    sections: sections.filter((section) => section.body),
  };
}

function resolveSheetName(sheetName) {
  return SHEET_NAME_ALIASES.get(normalizeText(sheetName)) ?? sheetName;
}

export class GoogleSheetsClient {
  #spreadsheetId;

  #indexSheetName;

  #cacheTtlMs;

  #indexCache = null;

  #sheetCache = new Map();

  constructor({ spreadsheetId, indexSheetName, cacheTtlMs }) {
    this.#spreadsheetId = spreadsheetId;
    this.#indexSheetName = indexSheetName;
    this.#cacheTtlMs = cacheTtlMs;
  }

  async getNames({ force = false } = {}) {
    const now = Date.now();

    if (!force && this.#indexCache && this.#indexCache.expiresAt > now) {
      return this.#indexCache.names;
    }

    const csv = await this.#fetchCsv(this.#indexSheetName);
    const names = uniqueNames(parseCsv(csv));

    this.#indexCache = {
      names,
      expiresAt: now + this.#cacheTtlMs,
    };

    return names;
  }

  async getSheetByIndex(index) {
    const names = await this.getNames();
    const sheetName = names[index];

    if (!sheetName) {
      return null;
    }

    return this.getSheetByName(sheetName);
  }

  async getSheetByName(sheetName, { force = false } = {}) {
    const normalized = normalizeText(sheetName);
    const resolvedSheetName = resolveSheetName(sheetName);
    const now = Date.now();
    const cached = this.#sheetCache.get(normalized);

    if (!force && cached && cached.expiresAt > now) {
      return cached.sheet;
    }

    const csv = await this.#fetchCsv(resolvedSheetName);
    const sheet = parseSheet(resolvedSheetName, csv);

    this.#sheetCache.set(normalized, {
      sheet,
      expiresAt: now + this.#cacheTtlMs,
    });

    return sheet;
  }

  async refresh() {
    this.#indexCache = null;
    this.#sheetCache.clear();
    return this.getNames({ force: true });
  }

  async #fetchCsv(sheetName) {
    const url = new URL(`${GOOGLE_SHEETS_BASE_URL}/${this.#spreadsheetId}/gviz/tq`);
    url.searchParams.set('tqx', 'out:csv');

    if (sheetName) {
      url.searchParams.set('sheet', sheetName);
    }

    const response = await fetch(url, {
      headers: {
        accept: 'text/csv,*/*',
      },
    });

    if (!response.ok) {
      throw new Error(`Google Sheets returned ${response.status} for sheet "${sheetName}".`);
    }

    const text = await response.text();

    if (text.trimStart().startsWith('<!DOCTYPE html') || text.includes('google.visualization.Query.setResponse')) {
      throw new Error(`Could not read sheet "${sheetName}" as CSV.`);
    }

    return text;
  }
}
