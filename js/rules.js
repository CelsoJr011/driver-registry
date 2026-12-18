// Business rules for the driver registry.
// Everything here is a pure function (no DOM, no localStorage), so it can be
// tested with node:test and reused if the screen is ever rewritten.

import { findRoute } from './routes.js';

export const DAY = 24 * 60 * 60 * 1000;

// A document expiring in this many days (or less) shows up as "attention".
export const EXPIRING_SOON_DAYS = 30;

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

// Dates are stored as 'YYYY-MM-DD'. Parsing them with new Date('2026-12-18')
// would give midnight UTC, which is still the 17th in Brazil. So I build the
// date in local time on purpose.
export function parseDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  // new Date(2026, 1, 31) silently becomes March 3rd, so check it round-trips
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function toISODate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

// Whole days from "today" until the date. Negative = already in the past.
// Math.round instead of floor because of daylight saving shifts.
export function daysUntil(iso, today = new Date()) {
  const date = parseDate(iso);
  if (!date) return null;
  return Math.round((date - startOfDay(today)) / DAY);
}

// ---------------------------------------------------------------------------
// Brazilian documents
// ---------------------------------------------------------------------------

export const onlyDigits = (value = '') => String(value).replace(/\D/g, '');

// CPF has two check digits at the end. Each one is a weighted sum of the
// digits before it, mod 11. Sequences like 111.111.111-11 pass the math but
// are not valid CPFs, so they are refused too.
export function cpfCheckDigits(nineDigits) {
  const digits = onlyDigits(nineDigits).split('').map(Number);
  const calc = (list) => {
    const weightStart = list.length + 1;
    const sum = list.reduce((acc, digit, i) => acc + digit * (weightStart - i), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const first = calc(digits);
  const second = calc([...digits, first]);
  return `${first}${second}`;
}

export function isValidCPF(value) {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  return cpfCheckDigits(cpf.slice(0, 9)) === cpf.slice(9);
}

export function formatCPF(value) {
  const cpf = onlyDigits(value).slice(0, 11);
  return cpf
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

// The CPF is personal data, so the list only shows the middle part,
// the same way receipts and apps usually do: ***.456.789-**
export function maskCPF(value) {
  const cpf = formatCPF(value);
  if (cpf.length !== 14) return cpf;
  return `***.${cpf.slice(4, 11)}-**`;
}

// RG numbers change format from state to state, so the rule is loose:
// 5 to 14 characters, digits, and an optional X as the last check digit.
export function isValidRG(value) {
  const rg = String(value || '').toUpperCase().replace(/[.\-\s]/g, '');
  return /^\d{4,13}[\dX]$/.test(rg);
}

// CNH (driver's licence) number: 11 digits.
export function isValidCNHNumber(value) {
  const cnh = onlyDigits(value);
  return cnh.length === 11 && !/^(\d)\1{10}$/.test(cnh);
}

// Plates: old format ABC-1234 and the Mercosul format ABC1D23.
export function normalizePlate(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidPlate(value) {
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(normalizePlate(value));
}

export function plateFormat(value) {
  const plate = normalizePlate(value);
  if (!isValidPlate(plate)) return null;
  return /\d/.test(plate[4]) ? 'old' : 'mercosul';
}

export function formatPlate(value) {
  const plate = normalizePlate(value);
  if (plateFormat(plate) === 'old') return `${plate.slice(0, 3)}-${plate.slice(3)}`;
  return plate;
}

export function formatPhone(value) {
  const phone = onlyDigits(value).slice(0, 11);
  if (phone.length <= 10) return phone.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3').replace(/-$/, '');
  return phone.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3');
}

// ---------------------------------------------------------------------------
// Licence category x vehicle type
// ---------------------------------------------------------------------------

// Vehicles that show up at a DC dock, and the minimum licence for each.
// VUC is the small urban truck (up to 3.5 t), which a "B" licence covers.
export const VEHICLE_TYPES = {
  van: { minCategory: 'B' },
  vuc: { minCategory: 'B' },
  'three-quarter': { minCategory: 'C' },
  toco: { minCategory: 'C' },
  truck: { minCategory: 'C' },
  carreta: { minCategory: 'E' },
};

export const CNH_CATEGORIES = ['B', 'C', 'D', 'E', 'AB', 'AC', 'AD', 'AE'];

// B < C < D < E. "A" (motorcycles) doesn't matter for trucks, so "AE" counts as "E".
const CATEGORY_RANK = { B: 1, C: 2, D: 3, E: 4 };

export function categoryRank(category) {
  const letter = String(category || '').toUpperCase().replace('A', '').slice(-1);
  return CATEGORY_RANK[letter] || 0;
}

export function categoryAllowsVehicle(category, vehicleType) {
  const vehicle = VEHICLE_TYPES[vehicleType];
  if (!vehicle) return false;
  return categoryRank(category) >= CATEGORY_RANK[vehicle.minCategory];
}

// Toxicology exam is required by law for C, D and E licences.
export function needsToxicologyExam(category) {
  return categoryRank(category) >= CATEGORY_RANK.C;
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

// Every document the DC checks before letting a driver in.
export const DOCUMENTS = ['cnh', 'toxicology', 'crlv', 'rntrc', 'insurance', 'induction'];

export function requiredDocuments(driver) {
  return DOCUMENTS.filter((doc) => {
    if (doc === 'toxicology') return needsToxicologyExam(driver.cnhCategory);
    // RNTRC (ANTT carrier registration) is for paid road transport,
    // so the company's own fleet doesn't need it.
    if (doc === 'rntrc') return driver.bond !== 'own-fleet';
    return true;
  });
}

// 'missing' | 'expired' | 'expiring' | 'ok'
export function documentStatus(expiry, today = new Date()) {
  const days = daysUntil(expiry, today);
  if (days === null) return 'missing';
  if (days < 0) return 'expired';
  if (days <= EXPIRING_SOON_DAYS) return 'expiring';
  return 'ok';
}

export function documentReport(driver, today = new Date()) {
  return requiredDocuments(driver).map((doc) => {
    const expiry = driver.documents?.[doc] || '';
    return {
      doc,
      expiry,
      days: daysUntil(expiry, today),
      status: documentStatus(expiry, today),
    };
  });
}

// ---------------------------------------------------------------------------
// Can this driver go through the gate today?
// ---------------------------------------------------------------------------

// Returns the overall clearance plus the list of reasons behind it, because
// the person at the gate needs to know *why* a driver is being held, not
// just a red label.
//   'cleared'   → can go in
//   'attention' → can go in, but something expires soon
//   'pending'   → active, but something is missing or expired
//   'inactive'  → not working with the DC right now
//   'blocked'   → blocked on purpose (with a reason)
export function clearance(driver, today = new Date()) {
  if (driver.status === 'blocked') {
    return { level: 'blocked', reasons: [{ code: 'blocked', detail: driver.blockReason || '' }] };
  }
  if (driver.status === 'inactive') {
    return { level: 'inactive', reasons: [{ code: 'inactive' }] };
  }

  const reasons = [];
  const report = documentReport(driver, today);

  for (const item of report) {
    if (item.status === 'missing') reasons.push({ code: 'doc-missing', doc: item.doc });
    if (item.status === 'expired') reasons.push({ code: 'doc-expired', doc: item.doc, days: item.days });
  }
  if (!categoryAllowsVehicle(driver.cnhCategory, driver.vehicle?.type)) {
    reasons.push({ code: 'category', category: driver.cnhCategory, vehicle: driver.vehicle?.type });
  }
  if (reasons.length) return { level: 'pending', reasons };

  const expiring = report.filter((item) => item.status === 'expiring');
  if (expiring.length) {
    return {
      level: 'attention',
      reasons: expiring.map((item) => ({ code: 'doc-expiring', doc: item.doc, days: item.days })),
    };
  }
  return { level: 'cleared', reasons: [] };
}

export const canEnter = (driver, today) => ['cleared', 'attention'].includes(clearance(driver, today).level);

// ---------------------------------------------------------------------------
// Validation of the form
// ---------------------------------------------------------------------------

// Returns { field: errorCode }. Empty object = valid.
export function validateDriver(driver, allDrivers = [], today = new Date()) {
  const errors = {};
  const others = allDrivers.filter((d) => d.id !== driver.id);

  if (!driver.name || driver.name.trim().split(/\s+/).length < 2) errors.name = 'fullName';

  if (!onlyDigits(driver.cpf)) errors.cpf = 'required';
  else if (!isValidCPF(driver.cpf)) errors.cpf = 'invalid';
  else if (others.some((d) => onlyDigits(d.cpf) === onlyDigits(driver.cpf))) errors.cpf = 'duplicate';

  if (!String(driver.rg || '').trim()) errors.rg = 'required';
  else if (!isValidRG(driver.rg)) errors.rg = 'invalid';

  if (!onlyDigits(driver.cnhNumber)) errors.cnhNumber = 'required';
  else if (!isValidCNHNumber(driver.cnhNumber)) errors.cnhNumber = 'invalid';
  if (!CNH_CATEGORIES.includes(driver.cnhCategory)) errors.cnhCategory = 'required';

  if (!onlyDigits(driver.phone)) errors.phone = 'required';
  else if (onlyDigits(driver.phone).length < 10) errors.phone = 'invalid';
  if (!driver.carrier?.trim()) errors.carrier = 'required';
  if (!findRoute(driver.route)) errors.route = 'required';

  const v = driver.vehicle || {};
  if (!normalizePlate(v.plate)) errors.plate = 'required';
  else if (!isValidPlate(v.plate)) errors.plate = 'invalid';
  else if (others.some((d) => normalizePlate(d.vehicle?.plate) === normalizePlate(v.plate))) errors.plate = 'duplicate';

  if (!v.brand?.trim()) errors.brand = 'required';
  if (!v.model?.trim()) errors.model = 'required';

  const year = Number(v.year);
  const maxYear = today.getFullYear() + 1; // next year's models are already sold
  if (!Number.isInteger(year) || year < 1980 || year > maxYear) errors.year = 'year';

  if (!VEHICLE_TYPES[v.type]) errors.vehicleType = 'required';
  else if (!errors.cnhCategory && !categoryAllowsVehicle(driver.cnhCategory, v.type)) errors.vehicleType = 'category';

  if (driver.status === 'blocked' && !driver.blockReason?.trim()) errors.blockReason = 'required';

  return errors;
}

// ---------------------------------------------------------------------------
// Lists and numbers for the screen
// ---------------------------------------------------------------------------

export function summary(drivers, today = new Date()) {
  const levels = drivers.map((d) => clearance(d, today).level);
  const expiringDocs = upcomingExpiries(drivers, today, EXPIRING_SOON_DAYS).filter((e) => e.days >= 0).length;
  return {
    total: drivers.length,
    cleared: levels.filter((l) => l === 'cleared' || l === 'attention').length,
    pending: levels.filter((l) => l === 'pending').length,
    blocked: levels.filter((l) => l === 'blocked').length,
    inactive: levels.filter((l) => l === 'inactive').length,
    expiringDocs,
  };
}

// Every document that is expired or expires in the next `withinDays`,
// for active drivers only, soonest first.
export function upcomingExpiries(drivers, today = new Date(), withinDays = 60) {
  const list = [];
  for (const driver of drivers) {
    if (driver.status !== 'active') continue;
    for (const item of documentReport(driver, today)) {
      if (item.days !== null && item.days <= withinDays) list.push({ driver, ...item });
    }
  }
  return list.sort((a, b) => a.days - b.days);
}

// Accent-insensitive search: "joao" finds "João".
export function normalizeText(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function matchesSearch(driver, query) {
  const q = normalizeText(query).trim();
  if (!q) return true;
  const qDigits = onlyDigits(q);
  const haystack = normalizeText(
    [driver.name, driver.carrier, driver.vehicle?.brand, driver.vehicle?.model, driver.vehicle?.plate, driver.route, findRoute(driver.route)?.city].join(' '),
  );
  if (haystack.includes(q)) return true;
  if (normalizePlate(driver.vehicle?.plate).includes(normalizePlate(q)) && normalizePlate(q).length >= 3) return true;
  // CPF search only with enough digits, so "2" doesn't match everybody
  return qDigits.length >= 4 && onlyDigits(driver.cpf).includes(qDigits);
}

// CSV with ";" because Excel in Portuguese opens it straight into columns.
export function toCSV(drivers, headers, today = new Date()) {
  const escape = (value) => {
    const text = String(value ?? '');
    return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = drivers.map((d) => [
    d.name, d.route || '', findRoute(d.route)?.city || '', formatCPF(d.cpf), d.rg, d.cnhNumber, d.cnhCategory, formatPhone(d.phone), d.carrier, d.bond,
    formatPlate(d.vehicle.plate), d.vehicle.brand, d.vehicle.model, d.vehicle.year, d.vehicle.type,
    ...DOCUMENTS.map((doc) => d.documents?.[doc] || ''),
    d.status, clearance(d, today).level,
  ]);
  return [headers, ...rows].map((row) => row.map(escape).join(';')).join('\n');
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}
