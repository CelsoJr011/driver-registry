// The screen: rendering, events, language switch and localStorage.
// The rules themselves (what is valid, who is cleared) live in rules.js.

import {
  CNH_CATEGORIES, DOCUMENTS, VEHICLE_TYPES,
  clearance, canEnter, documentReport, requiredDocuments, summary, upcomingExpiries,
  validateDriver, matchesSearch, toCSV, initials,
  formatCPF, maskCPF, formatPhone, formatPlate, plateFormat, normalizePlate, onlyDigits,
  parseDate,
} from './rules.js';
import { LANGUAGES, t, setLanguage, getLanguage, getLocale, detectLanguage } from './i18n.js';
import { sampleDrivers } from './sample-data.js';
import { ROUTES, DC_CITY, findRoute } from './routes.js';
import { rollNumber, holdToConfirm, collapseOut, CHECK_SVG } from './motion.js';

// v2: drivers now have a route. Old saves (without it) start from the sample again.
const STORAGE_KEY = 'driver-registry:v2';
const LANG_KEY = 'driver-registry:lang';

const $ = (selector, root = document) => root.querySelector(selector);

const state = {
  drivers: load(),
  filter: { level: 'all', vehicle: 'all', route: 'all', query: '' },
  openId: null,
  editingId: null,
};

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    // broken JSON in storage: start again from the sample
  }
  return sampleDrivers();
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.drivers));
}

const findDriver = (id) => state.drivers.find((d) => d.id === id);

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function escapeHTML(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatDate(iso) {
  const date = parseDate(iso);
  return date ? date.toLocaleDateString(getLocale(), { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

function formatDateTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString(getLocale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// Same name → same colour, so people get used to "the blue one" in the list.
const AVATAR_COLORS = ['#5e5ce6', '#0a84ff', '#30b0c7', '#34a853', '#ff9f0a', '#bf5af2', '#ff6482', '#8e8e93', '#ac8e68'];
function avatarColor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function plateHTML(plate) {
  const kind = plateFormat(plate) === 'old' ? 'old' : 'mercosul';
  return `<span class="plate ${kind}"><span>${escapeHTML(formatPlate(plate))}</span></span>`;
}

function daysText(days) {
  if (days === null) return t('docStatus.missing');
  if (days < 0) return t('docStatus.daysAgo', { days: Math.abs(days) });
  if (days === 0) return t('docStatus.today');
  return t('docStatus.daysLeft', { days });
}

function reasonText(reason) {
  const params = { ...reason };
  if (reason.doc) params.doc = t(`doc.${reason.doc}`);
  if (reason.days !== undefined) params.days = Math.abs(reason.days);
  if (reason.vehicle) params.vehicle = t(`vehicle.${reason.vehicle}`);
  return t(`reason.${reason.code}`, params);
}

function toast(message, withCheck = false) {
  const zone = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = (withCheck ? CHECK_SVG : '') + `<span>${escapeHTML(message)}</span>`;
  zone.append(el);
  setTimeout(() => {
    el.classList.add('out');
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400); // in case animations are off
  }, 2600);
}

function routeOptions() {
  return ['SUM', 'CAM'].map((prefix) => `
    <optgroup label="${t(prefix === 'SUM' ? 'routes.legendSum' : 'routes.legendCam')}">
      ${ROUTES.filter((r) => r.prefix === prefix).map((r) => `<option value="${r.code}">${r.code} · ${escapeHTML(r.city)}</option>`).join('')}
    </optgroup>`).join('');
}

function routeTag(code) {
  const route = findRoute(code);
  if (!route) return '';
  return `<span class="route-tag ${route.prefix.toLowerCase()}" title="${escapeHTML(route.city)}">${route.code}</span>`;
}

// ---------------------------------------------------------------------------
// Static texts (data-i18n attributes)
// ---------------------------------------------------------------------------

function applyTexts() {
  document.documentElement.lang = getLocale();
  document.title = t('page.title');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });

  // Language switch
  const switcher = $('#lang-switch');
  switcher.innerHTML = Object.entries(LANGUAGES)
    .map(([code, lang]) => `<button type="button" data-lang="${code}" aria-pressed="${code === getLanguage()}" lang="${lang.locale}" title="${lang.name}">${lang.label}</button>`)
    .join('');

  // Vehicle filter
  const vehicleFilter = $('#vehicle-filter');
  vehicleFilter.innerHTML = `<option value="all">${t('list.allVehicles')}</option>` +
    Object.keys(VEHICLE_TYPES).map((type) => `<option value="${type}">${t(`vehicle.${type}`)}</option>`).join('');
  vehicleFilter.value = state.filter.vehicle;

  // Route filter and form select, grouped by prefix
  const routeFilter = $('#route-filter');
  routeFilter.innerHTML = `<option value="all">${t('list.allRoutes')}</option>` + routeOptions();
  routeFilter.value = state.filter.route;
  $('#f-route').innerHTML = `<option value="">${t('form.select')}</option>` + routeOptions();

  // Form selects
  $('#f-cnhCategory').innerHTML = `<option value="">${t('form.select')}</option>` + CNH_CATEGORIES.map((c) => `<option>${c}</option>`).join('');
  $('#f-vehicleType').innerHTML = `<option value="">${t('form.select')}</option>` +
    Object.keys(VEHICLE_TYPES).map((type) => `<option value="${type}">${t(`vehicle.${type}`)}</option>`).join('');
  $('#f-bond').innerHTML = ['carrier', 'aggregate', 'own-fleet'].map((b) => `<option value="${b}">${t(`bond.${b}`)}</option>`).join('');
  $('#doc-fields').innerHTML = DOCUMENTS.map((doc) => `
    <div class="field" data-doc="${doc}">
      <label for="f-doc-${doc}">${t(`doc.${doc}`)}</label>
      <input type="date" id="f-doc-${doc}" name="doc-${doc}">
    </div>`).join('');
  $('#f-status').innerHTML = ['active', 'inactive', 'blocked']
    .map((s) => `<button type="button" role="radio" data-status="${s}" aria-checked="false">${t(`status.${s}`)}</button>`).join('');
}

// ---------------------------------------------------------------------------
// KPIs, list and expiries
// ---------------------------------------------------------------------------

function renderKPIs() {
  const s = summary(state.drivers);
  rollNumber($('#kpi-total'), s.total);
  rollNumber($('#kpi-cleared'), s.cleared);
  rollNumber($('#kpi-pending'), s.pending);
  rollNumber($('#kpi-expiring'), s.expiringDocs);
}

const LEVEL_FILTERS = {
  all: () => true,
  cleared: (level) => level === 'cleared' || level === 'attention',
  pending: (level) => level === 'pending',
  blocked: (level) => level === 'blocked',
  inactive: (level) => level === 'inactive',
};

function renderChips() {
  const levels = state.drivers.map((d) => clearance(d).level);
  $('#level-filter').innerHTML = Object.keys(LEVEL_FILTERS).map((key) => {
    const count = levels.filter(LEVEL_FILTERS[key]).length;
    return `<button type="button" class="chip" data-level="${key}" aria-pressed="${state.filter.level === key}">${t(`filter.${key}`)}<span class="chip-count">${count}</span></button>`;
  }).join('');
}

function visibleDrivers() {
  const { level, vehicle, query } = state.filter;
  return state.drivers
    .filter((d) => LEVEL_FILTERS[level](clearance(d).level))
    .filter((d) => vehicle === 'all' || d.vehicle.type === vehicle)
    .filter((d) => state.filter.route === 'all' || d.route === state.filter.route)
    .filter((d) => matchesSearch(d, query))
    .sort((a, b) => a.name.localeCompare(b.name, getLocale()));
}

function driverRow(driver) {
  const { level } = clearance(driver);
  const issues = documentReport(driver).filter((r) => r.status !== 'ok').length;
  const docsText = issues ? t('list.docsIssues', { count: issues }) : t('list.docsOk');
  return `
    <li data-id="${driver.id}">
      <button type="button" class="row" data-open="${driver.id}">
        <span class="avatar" style="--avatar:${avatarColor(driver.name)}" aria-hidden="true">${escapeHTML(initials(driver.name))}</span>
        <span class="row-main">
          <span class="row-title">${escapeHTML(driver.name)}</span>
          <span class="row-sub">${routeTag(driver.route)} ${escapeHTML(findRoute(driver.route)?.city || '')} · ${escapeHTML(driver.carrier)} · CPF ${escapeHTML(maskCPF(driver.cpf))}</span>
        </span>
        <span class="row-vehicle">
          ${plateHTML(driver.vehicle.plate)}
          <span class="row-main">
            <span class="row-title" style="font-weight:500">${escapeHTML(driver.vehicle.brand)} ${escapeHTML(driver.vehicle.model)}</span>
            <span class="row-sub">${escapeHTML(t(`vehicle.${driver.vehicle.type}`))} · ${escapeHTML(driver.vehicle.year)}</span>
          </span>
        </span>
        <span class="row-end">
          <span class="pill ${level}">${t(`level.${level}`)}</span>
          <span class="row-docs ${issues && level !== 'inactive' ? 'has-issues' : ''}">${docsText}</span>
        </span>
      </button>
    </li>`;
}

function renderList() {
  const list = visibleDrivers();
  $('#driver-list').innerHTML = list.map(driverRow).join('');
  $('#driver-list').hidden = list.length === 0;
  $('#list-empty').hidden = list.length > 0;
  $('#list-count').textContent = t('list.count', { count: list.length, total: state.drivers.length });
}

function renderExpiries() {
  const items = upcomingExpiries(state.drivers);
  $('#expiry-list').innerHTML = items.map((item) => `
    <li>
      <button type="button" class="exp-row" data-open="${item.driver.id}">
        <span class="exp-days ${item.status}">
          <strong>${Math.abs(item.days)}</strong>
          <small>${item.days < 0 ? t('docStatus.expired') : t('docStatus.daysLeft', { days: '' }).trim()}</small>
        </span>
        <span class="row-main">
          <span class="row-title">${escapeHTML(t(`doc.${item.doc}`))}</span>
          <span class="row-sub">${escapeHTML(item.driver.name)} · ${escapeHTML(formatPlate(item.driver.vehicle.plate))} · ${formatDate(item.expiry)}</span>
        </span>
        <span class="pill ${item.status}">${t(`docStatus.${item.status}`)}</span>
      </button>
    </li>`).join('');
  $('#expiry-list').hidden = items.length === 0;
  $('#expiry-empty').hidden = items.length > 0;
}

// Two columns (SUM and CAM), each route a row with who is responsible for it.
function renderRoutes() {
  $('#route-board').innerHTML = ['SUM', 'CAM'].map((prefix) => `
    <ul class="group-list route-list">
      ${ROUTES.filter((r) => r.prefix === prefix).map((route) => {
        const drivers = state.drivers.filter((d) => d.route === route.code);
        const names = drivers.map((d) => {
          const { level } = clearance(d);
          return `<span class="route-driver"><span class="dot ${level}" aria-hidden="true"></span>${escapeHTML(d.name.split(' ').slice(0, 2).join(' '))}<span class="sr-only"> (${t(`level.${level}`)})</span></span>`;
        }).join('');
        const km = route.city === DC_CITY.name ? t('routes.dc') : t('routes.km', { km: route.kmFromDC });
        return `
          <li>
            <button type="button" class="route-row" data-route="${route.code}" aria-label="${t('routes.showDrivers', { code: route.code })}">
              <span class="route-tag ${prefix.toLowerCase()}">${route.code}</span>
              <span class="row-main">
                <span class="row-title">${escapeHTML(route.city)}</span>
                <span class="row-sub">${km}</span>
              </span>
              <span class="route-drivers">${names || `<span class="route-empty">${t('routes.noDriver')}</span>`}</span>
            </button>
          </li>`;
      }).join('')}
    </ul>`).join('');
}

function renderAll() {
  renderKPIs();
  renderRoutes();
  renderChips();
  renderList();
  renderExpiries();
  if (state.openId && $('#detail').open) renderDetail(state.openId);
}

// ---------------------------------------------------------------------------
// Detail sheet
// ---------------------------------------------------------------------------

function renderDetail(id, { justEntered = false } = {}) {
  const driver = findDriver(id);
  if (!driver) return;
  const result = clearance(driver);
  const report = documentReport(driver);
  const allowed = canEnter(driver);
  const kv = (k, v, extra = '') => `<li><span class="k">${k}</span><span class="v ${extra}">${v}</span></li>`;

  const reasons = result.reasons.length ? `
    <div class="reasons ${result.level}">
      <h3>${t('detail.why')}</h3>
      <ul>${result.reasons.map((r) => `<li>${escapeHTML(reasonText(r))}</li>`).join('')}</ul>
    </div>` : '';

  const history = (driver.history || []).slice().reverse().slice(0, 8);

  $('#detail-body').innerHTML = `
    <div class="detail-top">
      <button type="button" class="close-btn" data-close-detail aria-label="${t('detail.close')}">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <span class="avatar" style="--avatar:${avatarColor(driver.name)}" aria-hidden="true">${escapeHTML(initials(driver.name))}</span>
      <h2 id="detail-name">${escapeHTML(driver.name)}</h2>
      <p>${routeTag(driver.route)} ${escapeHTML(findRoute(driver.route)?.city || '')} · ${escapeHTML(driver.carrier)}</p>
      <span class="pill ${result.level}">${t(`level.${result.level}`)}</span>
    </div>

    ${reasons}

    <div class="gate">
      <button type="button" class="btn btn-primary btn-small" data-gate ${allowed ? '' : 'disabled'}>
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h12M12 6l6 6-6 6"/><path d="M20 4v16"/></svg>
        ${t('detail.registerEntry')}
      </button>
      <span class="gate-msg ${justEntered ? 'ok' : ''}" aria-live="polite">${
        justEntered ? CHECK_SVG + t('detail.entryRegistered') : allowed ? '' : t('detail.entryRefused')
      }</span>
    </div>

    <section class="detail-group">
      <h3>${t('detail.documents')}</h3>
      <ul class="kv">
        ${report.map((r) => kv(
          escapeHTML(t(`doc.${r.doc}`)),
          `<span class="pill ${r.status}">${t(`docStatus.${r.status}`)}</span><small>${r.expiry ? `${formatDate(r.expiry)} · ${daysText(r.days)}` : ''}</small>`,
        )).join('')}
      </ul>
    </section>

    <section class="detail-group">
      <h3>${t('detail.vehicle')}</h3>
      <ul class="kv">
        ${kv(t('detail.route'), `${routeTag(driver.route)} ${escapeHTML(findRoute(driver.route)?.city || '—')}`)}
        ${kv(t('detail.plate'), plateHTML(driver.vehicle.plate))}
        ${kv(t('detail.model'), `${escapeHTML(driver.vehicle.brand)} ${escapeHTML(driver.vehicle.model)}`)}
        ${kv(t('detail.year'), escapeHTML(driver.vehicle.year), 'tabular')}
        ${kv(t('detail.type'), escapeHTML(t(`vehicle.${driver.vehicle.type}`)))}
      </ul>
    </section>

    <section class="detail-group">
      <h3>${t('detail.personal')}</h3>
      <ul class="kv">
        ${kv(t('detail.cpf'), escapeHTML(formatCPF(driver.cpf)), 'tabular')}
        ${kv(t('detail.rg'), escapeHTML(driver.rg), 'tabular')}
        ${kv(t('detail.cnh'), `${escapeHTML(driver.cnhNumber)} · ${escapeHTML(driver.cnhCategory)}`, 'tabular')}
        ${kv(t('detail.phone'), `<a href="tel:+55${onlyDigits(driver.phone)}">${escapeHTML(formatPhone(driver.phone))}</a>`, 'tabular')}
        ${driver.notes ? kv(t('detail.notes'), escapeHTML(driver.notes)) : ''}
      </ul>
    </section>

    <section class="detail-group">
      <h3>${t('detail.history')}</h3>
      <ul class="kv">
        ${history.length
          ? history.map((h) => kv(t('detail.gateIn'), formatDateTime(h.at), 'tabular')).join('')
          : `<li><span class="k">${t('detail.noHistory')}</span></li>`}
      </ul>
    </section>

    <div class="detail-actions">
      <button type="button" class="btn btn-quiet" data-edit>${t('detail.edit')}</button>
      <button type="button" class="btn btn-quiet" data-toggle-block>${driver.status === 'blocked' ? t('detail.unblock') : t('detail.block')}</button>
      <button type="button" class="btn btn-quiet" data-toggle-active>${driver.status === 'inactive' ? t('detail.activate') : t('detail.deactivate')}</button>
      <button type="button" class="btn btn-danger btn-hold" data-delete>${t('detail.delete')}</button>
    </div>`;

  holdToConfirm($('[data-delete]', $('#detail-body')), { duration: 1200, onConfirm: () => deleteDriver(id) });
}

function openDetail(id) {
  state.openId = id;
  renderDetail(id);
  const dialog = $('#detail');
  if (!dialog.open) dialog.showModal();
  $('#detail-body').scrollTop = 0;
}

function closeDetail() {
  $('#detail').close();
}

function registerEntry(id) {
  const driver = findDriver(id);
  if (!driver || !canEnter(driver)) return;
  driver.history = [...(driver.history || []), { type: 'gate-in', at: new Date().toISOString() }];
  save();
  renderDetail(id, { justEntered: true });
  toast(t('toast.entry', { name: driver.name.split(' ')[0] }));
}

async function deleteDriver(id) {
  const driver = findDriver(id);
  if (!driver) return;
  closeDetail();
  const row = $(`#driver-list li[data-id="${id}"]`);
  await collapseOut(row);
  state.drivers = state.drivers.filter((d) => d.id !== id);
  state.openId = null;
  save();
  renderAll();
  toast(t('toast.deleted', { name: driver.name }));
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

const form = () => $('#driver-form');

function setStatus(status) {
  $('#f-status').querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.status === status)));
  $('#f-status').dataset.value = status;
  $('#block-reason-field').hidden = status !== 'blocked';
}

// Greys out the documents that don't apply (toxicology for "B", RNTRC for own fleet).
function refreshRequiredDocs() {
  const draft = { cnhCategory: $('#f-cnhCategory').value, bond: $('#f-bond').value };
  const required = requiredDocuments(draft);
  document.querySelectorAll('#doc-fields .field').forEach((field) => {
    field.classList.toggle('not-required', !required.includes(field.dataset.doc));
  });
}

function openForm(id = null, { status } = {}) {
  state.editingId = id;
  const driver = id ? findDriver(id) : null;
  const f = form();
  f.reset();
  clearErrors();
  $('#form-title').textContent = id ? t('form.editTitle') : t('form.newTitle');

  // carriers already in use, so people don't type the same company 3 ways
  const carriers = [...new Set(state.drivers.map((d) => d.carrier))].sort();
  $('#carrier-options').innerHTML = carriers.map((c) => `<option value="${escapeHTML(c)}">`).join('');
  $('#f-year').max = new Date().getFullYear() + 1;

  if (driver) {
    f.name.value = driver.name;
    f.cpf.value = formatCPF(driver.cpf);
    f.rg.value = driver.rg;
    f.cnhNumber.value = driver.cnhNumber;
    f.cnhCategory.value = driver.cnhCategory;
    f.phone.value = formatPhone(driver.phone);
    f.carrier.value = driver.carrier;
    f.bond.value = driver.bond;
    f.route.value = driver.route || '';
    f.plate.value = formatPlate(driver.vehicle.plate);
    f.vehicleType.value = driver.vehicle.type;
    f.brand.value = driver.vehicle.brand;
    f.model.value = driver.vehicle.model;
    f.year.value = driver.vehicle.year;
    DOCUMENTS.forEach((doc) => { f[`doc-${doc}`].value = driver.documents?.[doc] || ''; });
    f.blockReason.value = driver.blockReason || '';
    f.notes.value = driver.notes || '';
  }
  setStatus(status || driver?.status || 'active');
  refreshRequiredDocs();
  closeDetail();
  $('#form-dialog').showModal();
  if (status === 'blocked') f.blockReason.focus();
  else f.name.focus();
}

function readForm() {
  const f = form();
  const existing = state.editingId ? findDriver(state.editingId) : null;
  const status = $('#f-status').dataset.value;
  return {
    ...(existing || {}),
    id: existing?.id || `d${Date.now().toString(36)}`,
    name: f.name.value.trim().replace(/\s+/g, ' '),
    cpf: onlyDigits(f.cpf.value),
    rg: f.rg.value.trim().toUpperCase(),
    cnhNumber: onlyDigits(f.cnhNumber.value),
    cnhCategory: f.cnhCategory.value,
    phone: onlyDigits(f.phone.value),
    carrier: f.carrier.value.trim(),
    bond: f.bond.value,
    route: f.route.value,
    vehicle: {
      plate: normalizePlate(f.plate.value),
      type: f.vehicleType.value,
      brand: f.brand.value.trim(),
      model: f.model.value.trim(),
      year: Number(f.year.value),
    },
    documents: Object.fromEntries(DOCUMENTS.map((doc) => [doc, f[`doc-${doc}`].value])),
    status,
    blockReason: status === 'blocked' ? f.blockReason.value.trim() : '',
    notes: f.notes.value.trim(),
    history: existing?.history || [],
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
}

// error keys from rules.js → form field names
const FIELD_FOR_ERROR = { vehicleType: 'vehicleType', plate: 'plate', brand: 'brand', model: 'model', year: 'year' };

function clearErrors() {
  form().querySelectorAll('.field.invalid').forEach((field) => {
    field.classList.remove('invalid');
    field.querySelector('.error')?.remove();
    field.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  });
  $('#form-error').textContent = '';
}

function showErrors(errors) {
  clearErrors();
  let first = null;
  for (const [key, code] of Object.entries(errors)) {
    const input = form().elements[FIELD_FOR_ERROR[key] || key];
    const field = input?.closest('.field');
    if (!field) continue;
    field.classList.add('invalid');
    input.setAttribute('aria-invalid', 'true');
    const message = document.createElement('small');
    message.className = 'error';
    message.id = `err-${key}`;
    message.textContent = t(`error.${code}`);
    input.setAttribute('aria-describedby', message.id);
    field.append(message);
    first ??= input;
  }
  $('#form-error').textContent = t('form.fixErrors');
  first?.focus();
}

function submitForm(event) {
  event.preventDefault();
  const driver = readForm();
  const errors = validateDriver(driver, state.drivers);
  if (Object.keys(errors).length) {
    showErrors(errors);
    return;
  }
  const index = state.drivers.findIndex((d) => d.id === driver.id);
  if (index >= 0) state.drivers[index] = driver;
  else state.drivers.push(driver);
  save();

  // Show the drawn check on the button for a moment before closing
  const button = $('#btn-save');
  button.innerHTML = CHECK_SVG + `<span>${t('form.saved')}</span>`;
  button.disabled = true;
  setTimeout(() => {
    $('#form-dialog').close();
    button.innerHTML = `<span>${t('form.save')}</span>`;
    button.disabled = false;
    renderAll();
    toast(t('toast.saved', { name: driver.name }), true);
    highlightRow(driver.id);
  }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 750);
}

function highlightRow(id) {
  const row = $(`#driver-list li[data-id="${id}"] .row`);
  if (!row) return;
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  row.animate?.([{ background: 'color-mix(in srgb, var(--accent) 14%, transparent)' }, { background: 'transparent' }], { duration: 1600, easing: 'ease-out' });
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

function exportCSV() {
  const csv = toCSV(visibleDrivers(), t('csv.headers').split(';'));
  // BOM so Excel reads the accents correctly
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `drivers-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast(t('toast.exported'));
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

function bindEvents() {
  $('#lang-switch').addEventListener('click', (event) => {
    const button = event.target.closest('[data-lang]');
    if (!button) return;
    setLanguage(button.dataset.lang);
    localStorage.setItem(LANG_KEY, button.dataset.lang);
    applyTexts();
    renderAll();
  });

  $('#btn-new').addEventListener('click', () => openForm());
  $('#btn-export').addEventListener('click', exportCSV);

  let searchTimer = 0;
  $('#search').addEventListener('input', (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.filter.query = event.target.value;
      renderList();
    }, 120);
  });
  $('#route-filter').addEventListener('change', (event) => {
    state.filter.route = event.target.value;
    renderList();
  });
  // Tapping a route filters the driver list by it
  $('#route-board').addEventListener('click', (event) => {
    const row = event.target.closest('[data-route]');
    if (!row) return;
    state.filter.route = row.dataset.route;
    state.filter.level = 'all';
    $('#route-filter').value = row.dataset.route;
    renderChips();
    renderList();
    $('#drivers').scrollIntoView({ behavior: 'smooth' });
  });
  $('#vehicle-filter').addEventListener('change', (event) => {
    state.filter.vehicle = event.target.value;
    renderList();
  });
  $('#level-filter').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-level]');
    if (!chip) return;
    state.filter.level = chip.dataset.level;
    renderChips();
    renderList();
  });

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open]');
    if (opener) openDetail(opener.dataset.open);
  });

  // Detail actions
  $('#detail').addEventListener('click', (event) => {
    if (event.target === $('#detail')) return closeDetail(); // click on the backdrop
    const id = state.openId;
    const driver = findDriver(id);
    if (event.target.closest('[data-close-detail]')) return closeDetail();
    if (event.target.closest('[data-gate]')) return registerEntry(id);
    if (event.target.closest('[data-edit]')) return openForm(id);
    if (event.target.closest('[data-toggle-block]')) {
      if (driver.status === 'blocked') {
        driver.status = 'active';
        driver.blockReason = '';
        save();
        return renderAll();
      }
      return openForm(id, { status: 'blocked' }); // a block always needs a reason
    }
    if (event.target.closest('[data-toggle-active]')) {
      driver.status = driver.status === 'inactive' ? 'active' : 'inactive';
      if (driver.status === 'active') driver.blockReason = '';
      save();
      renderAll();
    }
  });

  // Form
  form().addEventListener('submit', submitForm);
  $('#form-dialog').addEventListener('click', (event) => {
    if (event.target === $('#form-dialog') || event.target.closest('[data-close]')) $('#form-dialog').close();
  });
  $('#f-status').addEventListener('click', (event) => {
    const button = event.target.closest('[data-status]');
    if (button) setStatus(button.dataset.status);
  });
  $('#f-status').addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const order = ['active', 'inactive', 'blocked'];
    const index = order.indexOf($('#f-status').dataset.value);
    const next = order[(index + (event.key === 'ArrowRight' ? 1 : 2)) % 3];
    setStatus(next);
    $(`[data-status="${next}"]`).focus();
  });
  $('#f-cnhCategory').addEventListener('change', refreshRequiredDocs);
  $('#f-bond').addEventListener('change', refreshRequiredDocs);

  // Light input masks while typing
  $('#f-cpf').addEventListener('input', (e) => { e.target.value = formatCPF(e.target.value); });
  $('#f-phone').addEventListener('input', (e) => { e.target.value = formatPhone(e.target.value); });
  $('#f-plate').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase(); });
  $('#f-cnhNumber').addEventListener('input', (e) => { e.target.value = onlyDigits(e.target.value).slice(0, 11); });

  // Reset demo data: hold to confirm
  holdToConfirm($('#btn-reset'), {
    duration: 1400,
    onConfirm: () => {
      state.drivers = sampleDrivers();
      save();
      renderAll();
      toast(t('toast.reset'), true);
    },
  });
}

// Sections fade in once when they enter the screen.
function revealOnScroll() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08 });
  items.forEach((el) => observer.observe(el));
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

setLanguage(detectLanguage(localStorage.getItem(LANG_KEY), navigator.languages || [navigator.language]));
applyTexts();
bindEvents();
renderAll();
revealOnScroll();
save();
