import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidCPF, formatCPF, maskCPF, isValidPlate, plateFormat, formatPlate, isValidRG,
  categoryAllowsVehicle, needsToxicologyExam, requiredDocuments, documentStatus,
  clearance, validateDriver, daysUntil, parseDate, matchesSearch, summary, upcomingExpiries, toCSV,
} from '../js/rules.js';
import { sampleDrivers } from '../js/sample-data.js';

const TODAY = new Date(2026, 11, 18); // 18 Dec 2026

const baseDriver = () => ({
  id: 'x1',
  name: 'Fulano de Tal',
  cpf: '31827459646',
  rg: '42.318.775-6',
  cnhNumber: '04718236590',
  cnhCategory: 'E',
  phone: '19987421156',
  carrier: 'Transportadora Teste',
  bond: 'carrier',
  route: 'SUM01',
  vehicle: { plate: 'ABC1D23', brand: 'Volvo', model: 'FH', year: 2022, type: 'carreta' },
  documents: {
    cnh: '2028-01-01', toxicology: '2027-06-01', crlv: '2027-03-01',
    rntrc: '2027-12-01', insurance: '2027-05-01', induction: '2027-04-01',
  },
  status: 'active',
  blockReason: '',
});

test('CPF: accepts valid numbers with or without mask', () => {
  assert.ok(isValidCPF('318.274.596-46'));
  assert.ok(isValidCPF('31827459646'));
});

test('CPF: refuses wrong check digits, wrong length and repeated digits', () => {
  assert.equal(isValidCPF('318.274.596-47'), false);
  assert.equal(isValidCPF('1234567890'), false);
  assert.equal(isValidCPF('111.111.111-11'), false);
});

test('CPF: format and mask', () => {
  assert.equal(formatCPF('31827459646'), '318.274.596-46');
  assert.equal(formatCPF('3182'), '318.2');
  assert.equal(maskCPF('31827459646'), '***.274.596-**');
});

test('RG: loose rule with optional X', () => {
  assert.ok(isValidRG('38.902.114-X'));
  assert.ok(isValidRG('123456789'));
  assert.equal(isValidRG('12'), false);
  assert.equal(isValidRG('AB.CDE'), false);
});

test('plates: old and Mercosul formats', () => {
  assert.ok(isValidPlate('ABC-1234'));
  assert.ok(isValidPlate('abc1d23'));
  assert.equal(isValidPlate('AB-12345'), false);
  assert.equal(plateFormat('GHT-5521'), 'old');
  assert.equal(plateFormat('RTA4B21'), 'mercosul');
  assert.equal(formatPlate('ght5521'), 'GHT-5521');
});

test('licence category vs vehicle', () => {
  assert.ok(categoryAllowsVehicle('B', 'vuc'));
  assert.equal(categoryAllowsVehicle('B', 'toco'), false);
  assert.ok(categoryAllowsVehicle('D', 'truck'));
  assert.equal(categoryAllowsVehicle('D', 'carreta'), false);
  assert.ok(categoryAllowsVehicle('AE', 'carreta'));
});

test('toxicology exam only for C, D and E', () => {
  assert.equal(needsToxicologyExam('B'), false);
  assert.equal(needsToxicologyExam('AB'), false);
  assert.ok(needsToxicologyExam('C'));
  assert.ok(needsToxicologyExam('AE'));
});

test('required documents depend on category and relationship', () => {
  const d = baseDriver();
  assert.ok(requiredDocuments(d).includes('rntrc'));
  assert.equal(requiredDocuments({ ...d, bond: 'own-fleet' }).includes('rntrc'), false);
  assert.equal(requiredDocuments({ ...d, cnhCategory: 'B' }).includes('toxicology'), false);
});

test('dates are parsed in local time and impossible dates are refused', () => {
  assert.equal(parseDate('2026-12-18').getDate(), 18);
  assert.equal(parseDate('2026-02-31'), null);
  assert.equal(daysUntil('2026-12-19', TODAY), 1);
  assert.equal(daysUntil('2026-12-18', TODAY), 0);
  assert.equal(daysUntil('2026-12-01', TODAY), -17);
});

test('document status thresholds', () => {
  assert.equal(documentStatus('', TODAY), 'missing');
  assert.equal(documentStatus('2026-12-17', TODAY), 'expired');
  assert.equal(documentStatus('2026-12-18', TODAY), 'expiring');
  assert.equal(documentStatus('2027-01-17', TODAY), 'expiring'); // 30 days
  assert.equal(documentStatus('2027-01-18', TODAY), 'ok');
});

test('clearance: everything in date → cleared', () => {
  assert.equal(clearance(baseDriver(), TODAY).level, 'cleared');
});

test('clearance: a document expiring soon → attention, still allowed', () => {
  const d = baseDriver();
  d.documents.cnh = '2026-12-25';
  const result = clearance(d, TODAY);
  assert.equal(result.level, 'attention');
  assert.deepEqual(result.reasons[0], { code: 'doc-expiring', doc: 'cnh', days: 7 });
});

test('clearance: expired or missing document → pending, with reasons', () => {
  const d = baseDriver();
  d.documents.toxicology = '2026-12-01';
  d.documents.induction = '';
  const result = clearance(d, TODAY);
  assert.equal(result.level, 'pending');
  assert.deepEqual(result.reasons.map((r) => r.code), ['doc-expired', 'doc-missing']);
});

test('clearance: licence that does not cover the vehicle → pending', () => {
  const d = baseDriver();
  d.cnhCategory = 'C';
  const result = clearance(d, TODAY);
  assert.equal(result.level, 'pending');
  assert.equal(result.reasons[0].code, 'category');
});

test('clearance: blocked and inactive win over documents', () => {
  const d = baseDriver();
  assert.equal(clearance({ ...d, status: 'blocked', blockReason: 'x' }, TODAY).level, 'blocked');
  assert.equal(clearance({ ...d, status: 'inactive' }, TODAY).level, 'inactive');
});

test('validation: a good driver has no errors', () => {
  assert.deepEqual(validateDriver(baseDriver(), [], TODAY), {});
});

test('validation: catches bad fields', () => {
  const d = baseDriver();
  d.name = 'Fulano';
  d.cpf = '12345678900';
  d.vehicle.plate = 'XX1';
  d.vehicle.year = 1975;
  d.status = 'blocked';
  const errors = validateDriver(d, [], TODAY);
  assert.equal(errors.name, 'fullName');
  assert.equal(errors.cpf, 'invalid');
  assert.equal(errors.plate, 'invalid');
  assert.equal(errors.year, 'year');
  assert.equal(errors.blockReason, 'required');
});

test('validation: duplicated CPF and plate are refused', () => {
  const other = { ...baseDriver(), id: 'other' };
  const errors = validateDriver(baseDriver(), [other], TODAY);
  assert.equal(errors.cpf, 'duplicate');
  assert.equal(errors.plate, 'duplicate');
});

test('validation: next year model is fine, two years ahead is not', () => {
  const d = baseDriver();
  d.vehicle.year = 2027;
  assert.equal(validateDriver(d, [], TODAY).year, undefined);
  d.vehicle.year = 2028;
  assert.equal(validateDriver(d, [], TODAY).year, 'year');
});

test('validation: licence category must cover the vehicle', () => {
  const d = baseDriver();
  d.cnhCategory = 'B';
  assert.equal(validateDriver(d, [], TODAY).vehicleType, 'category');
});

test('validation: route must be one of the known routes', () => {
  assert.equal(validateDriver({ ...baseDriver(), route: '' }, [], TODAY).route, 'required');
  assert.equal(validateDriver({ ...baseDriver(), route: 'XYZ99' }, [], TODAY).route, 'required');
});

test('search: finds by route code and route city', () => {
  const d = { ...baseDriver(), route: 'CAM01' };
  assert.ok(matchesSearch(d, 'cam01'));
  assert.ok(matchesSearch(d, 'campinas'));
});

test('search: accents, plate and CPF digits', () => {
  const d = { ...baseDriver(), name: 'João Câmara' };
  assert.ok(matchesSearch(d, 'joao'));
  assert.ok(matchesSearch(d, 'abc1d'));
  assert.ok(matchesSearch(d, '2745'));
  assert.equal(matchesSearch(d, '9'), false); // a single digit doesn't search the CPF
  assert.ok(matchesSearch(d, ''));
});

test('sample data: all CPFs valid and unique, every level represented', () => {
  const drivers = sampleDrivers();
  assert.ok(drivers.every((d) => isValidCPF(d.cpf)));
  assert.equal(new Set(drivers.map((d) => d.cpf)).size, drivers.length);
  assert.equal(new Set(drivers.map((d) => d.vehicle.plate)).size, drivers.length);
  const levels = new Set(drivers.map((d) => clearance(d).level));
  for (const level of ['cleared', 'attention', 'pending', 'blocked', 'inactive']) assert.ok(levels.has(level), level);
});

test('summary and expiries', () => {
  const drivers = sampleDrivers();
  const s = summary(drivers);
  assert.equal(s.total, drivers.length);
  assert.equal(s.cleared + s.pending + s.blocked + s.inactive, drivers.length);
  const list = upcomingExpiries(drivers);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].days <= list[i].days);
  assert.ok(list.every((item) => item.driver.status === 'active'));
});

test('CSV uses ";" and quotes values that need it', () => {
  const d = { ...baseDriver(), name: 'Nome; com "aspas"' };
  const csv = toCSV([d], ['a', 'b'], TODAY);
  const [header, row] = csv.split('\n');
  assert.equal(header, 'a;b');
  assert.ok(row.startsWith('"Nome; com ""aspas"""'));
  assert.ok(row.endsWith(';active;cleared'));
});
