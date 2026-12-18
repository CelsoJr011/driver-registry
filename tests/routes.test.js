import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES, CITIES, DC_CITY, CAPITAL, buildRoutes, distanceKm, routePrefix, findRoute } from '../js/routes.js';
import { sampleDrivers } from '../js/sample-data.js';

test('the examples from the naming rule: Sumaré is SUM01, Campinas is CAM01', () => {
  assert.equal(findRoute('SUM01').city, 'Sumaré');
  assert.equal(findRoute('CAM01').city, 'Campinas');
});

test('CAM = closer to the capital than Sumaré, SUM = farther (or Sumaré itself)', () => {
  const dcToCapital = distanceKm(DC_CITY, CAPITAL);
  for (const city of CITIES) {
    const expected = distanceKm(city, CAPITAL) < dcToCapital ? 'CAM' : 'SUM';
    assert.equal(routePrefix(city), expected, city.name);
  }
  assert.equal(routePrefix(DC_CITY), 'SUM');
  assert.equal(findRoute('CAM10').city, 'Jundiaí');
  assert.ok(findRoute('SUM12').city === 'Ribeirão Preto');
});

test('numbers go up with the distance from Sumaré, separately per prefix', () => {
  for (const prefix of ['SUM', 'CAM']) {
    const list = ROUTES.filter((r) => r.prefix === prefix);
    list.forEach((r, i) => assert.equal(r.code, `${prefix}${String(i + 1).padStart(2, '0')}`));
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].kmFromDC <= list[i].kmFromDC, `${list[i - 1].code} → ${list[i].code}`);
  }
});

test('every city gets exactly one unique code', () => {
  assert.equal(ROUTES.length, CITIES.length);
  assert.equal(new Set(ROUTES.map((r) => r.code)).size, ROUTES.length);
});

test('adding a closer city shifts the numbers after it', () => {
  const routes = buildRoutes([...CITIES, { name: 'Test City', lat: -22.80, lon: -47.27 }]);
  assert.equal(routes.find((r) => r.city === 'Test City').code, 'SUM02');
  assert.equal(routes.find((r) => r.city === 'Nova Odessa').code, 'SUM03');
});

test('sample drivers all have a valid route', () => {
  for (const d of sampleDrivers()) assert.ok(findRoute(d.route), `${d.name} → ${d.route}`);
});
