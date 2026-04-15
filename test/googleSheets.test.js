import assert from 'node:assert/strict';
import test from 'node:test';
import { parseSheet } from '../src/googleSheets.js';

test('parses sheet rows into readable sections', () => {
  const csv = [
    '"Брусника",""',
    '"Сайт","https://example.com"',
    '"Контакты","Иван +70000000000"',
    '"","Петр +71111111111"',
    '"Комиссия","2%"',
    '"Пустой раздел",""',
  ].join('\n');

  const sheet = parseSheet('Брусника', csv);

  assert.equal(sheet.title, 'Брусника');
  assert.deepEqual(sheet.sections, [
    { title: 'Сайт', body: 'https://example.com' },
    { title: 'Контакты', body: 'Иван +70000000000\n\nПетр +71111111111' },
    { title: 'Комиссия', body: '2%' },
  ]);
});

test('keeps first row when a sheet has no standalone title', () => {
  const csv = [
    '"4D","Ипотечные условия"',
    '"Брусника","Скидка 3%"',
  ].join('\n');

  const sheet = parseSheet('ИПОТЕКА', csv);

  assert.equal(sheet.title, 'ИПОТЕКА');
  assert.deepEqual(sheet.sections, [
    { title: '4D', body: 'Ипотечные условия' },
    { title: 'Брусника', body: 'Скидка 3%' },
  ]);
});
