// Delivery routes, named the way we do it: a prefix and a number.
//
//   SUM = the city is farther from the capital (São Paulo) than Sumaré is
//   CAM = the city is closer to the capital than Sumaré is
//
// The DC is in Sumaré, so the number grows with the distance from Sumaré,
// separately for each prefix: Sumaré itself is SUM01, Campinas is CAM01.
//
// The codes are calculated, not typed by hand, so adding a city to the list
// puts it in the right place automatically. Distances are in a straight line
// (good enough to order the routes, not to plan fuel).

export const DC_CITY = { name: 'Sumaré', lat: -22.8219, lon: -47.2669 };
export const CAPITAL = { name: 'São Paulo', lat: -23.5505, lon: -46.6333 };

// Cities in the interior of São Paulo state that the routes cover.
export const CITIES = [
  { name: 'Sumaré', lat: -22.8219, lon: -47.2669 },
  { name: 'Nova Odessa', lat: -22.7797, lon: -47.2958 },
  { name: 'Americana', lat: -22.7374, lon: -47.3331 },
  { name: "Santa Bárbara d'Oeste", lat: -22.7536, lon: -47.4136 },
  { name: 'Capivari', lat: -22.9951, lon: -47.5071 },
  { name: 'Limeira', lat: -22.5647, lon: -47.4017 },
  { name: 'Piracicaba', lat: -22.7253, lon: -47.6492 },
  { name: 'Araras', lat: -22.3572, lon: -47.3842 },
  { name: 'Mogi Mirim', lat: -22.4320, lon: -46.9578 },
  { name: 'Rio Claro', lat: -22.4149, lon: -47.5651 },
  { name: 'São Carlos', lat: -22.0175, lon: -47.8910 },
  { name: 'Ribeirão Preto', lat: -21.1704, lon: -47.8103 },
  { name: 'Campinas', lat: -22.9099, lon: -47.0626 },
  { name: 'Indaiatuba', lat: -23.0903, lon: -47.2181 },
  { name: 'Jaguariúna', lat: -22.7037, lon: -46.9858 },
  { name: 'Valinhos', lat: -22.9706, lon: -46.9958 },
  { name: 'Vinhedo', lat: -23.0302, lon: -46.9833 },
  { name: 'Salto', lat: -23.2003, lon: -47.2869 },
  { name: 'Louveira', lat: -23.0864, lon: -46.9506 },
  { name: 'Itatiba', lat: -23.0058, lon: -46.8389 },
  { name: 'Itu', lat: -23.2642, lon: -47.2992 },
  { name: 'Jundiaí', lat: -23.1864, lon: -46.8842 },
  { name: 'Bragança Paulista', lat: -22.9527, lon: -46.5419 },
  { name: 'Atibaia', lat: -23.1171, lon: -46.5563 },
];

// Great-circle distance in km (haversine).
export function distanceKm(a, b) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Closer to the capital than the DC → CAM. Same distance or farther → SUM
// (that's why Sumaré itself is SUM).
export function routePrefix(city, dc = DC_CITY, capital = CAPITAL) {
  return distanceKm(city, capital) < distanceKm(dc, capital) ? 'CAM' : 'SUM';
}

export function buildRoutes(cities = CITIES, dc = DC_CITY, capital = CAPITAL) {
  const withInfo = cities.map((city) => ({
    city: city.name,
    prefix: routePrefix(city, dc, capital),
    kmFromDC: Math.round(distanceKm(dc, city)),
    kmFromCapital: Math.round(distanceKm(city, capital)),
    exact: distanceKm(dc, city),
  }));

  const routes = [];
  for (const prefix of ['SUM', 'CAM']) {
    withInfo
      .filter((r) => r.prefix === prefix)
      .sort((a, b) => a.exact - b.exact)
      .forEach((r, i) => {
        const { exact, ...rest } = r;
        routes.push({ code: `${prefix}${String(i + 1).padStart(2, '0')}`, ...rest });
      });
  }
  return routes;
}

export const ROUTES = buildRoutes();

export const findRoute = (code) => ROUTES.find((r) => r.code === code) || null;
