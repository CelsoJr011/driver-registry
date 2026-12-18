import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allMessages, t, setLanguage, detectLanguage } from '../js/i18n.js';
import { DOCUMENTS, VEHICLE_TYPES } from '../js/rules.js';

const languages = Object.keys(allMessages);

test('every language has exactly the same keys as English', () => {
  const english = Object.keys(allMessages.en).sort();
  for (const lang of languages) {
    assert.deepEqual(Object.keys(allMessages[lang]).sort(), english, `missing or extra keys in ${lang}`);
  }
});

test('every document and vehicle type has a label', () => {
  for (const lang of languages) {
    for (const doc of DOCUMENTS) assert.ok(allMessages[lang][`doc.${doc}`], `${lang} doc.${doc}`);
    for (const type of Object.keys(VEHICLE_TYPES)) assert.ok(allMessages[lang][`vehicle.${type}`], `${lang} vehicle.${type}`);
  }
});

test('placeholders are the same in every language', () => {
  const names = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
  for (const key of Object.keys(allMessages.en)) {
    for (const lang of languages) assert.equal(names(allMessages[lang][key]), names(allMessages.en[key]), `${lang} ${key}`);
  }
});

test('CSV headers have the same number of columns', () => {
  const count = allMessages.en['csv.headers'].split(';').length;
  for (const lang of languages) assert.equal(allMessages[lang]['csv.headers'].split(';').length, count);
});

test('t() fills placeholders and detectLanguage follows the browser', () => {
  setLanguage('pt');
  assert.equal(t('list.count', { count: 3, total: 10 }), '3 de 10 motoristas');
  setLanguage('en');
  assert.equal(detectLanguage(null, ['fr-CA', 'en']), 'fr');
  assert.equal(detectLanguage('pt', ['fr-CA']), 'pt');
  assert.equal(detectLanguage(null, ['de-DE']), 'en');
});
