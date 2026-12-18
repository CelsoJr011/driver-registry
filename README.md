<h1 align="center">Driver Registry</h1>

<p align="center">
  Driver and vehicle registry for a distribution center: personal data, licence, plate, documents with expiry dates,<br>
  and a clear answer to the question the gate asks all day long: <strong>can this driver come in today?</strong><br>
  Plain HTML, CSS and JavaScript. No frameworks, no back-end.
</p>

<p align="center">
  <a href="https://celsojr011.github.io/driver-registry/"><img src="https://img.shields.io/badge/Live%20demo-GitHub%20Pages-0071e3?style=for-the-badge&logo=github" alt="Live demo"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white" alt="CSS3">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Tests-node%3Atest-339933?style=flat&logo=nodedotjs&logoColor=white" alt="Node test runner">
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat" alt="MIT License">
</p>

<p align="center">
  <img src="docs/home.png" alt="Home screen with the summary numbers" width="900">
</p>

---

## Why I built this

I work in operations at a distribution center. Every day a lot of trucks show up at the gate: carrier drivers, owner-operators, our own vans. Before anyone goes in, someone has to check a pile of things: is the licence still valid, does the licence category even cover that truck, is the toxicology exam in date, is the vehicle licensing paid, did the driver do the safety induction…

When this lives in a spreadsheet (or worse, in someone's head), the problem shows up at the worst moment: the truck is already at the gate and only then someone notices the exam expired last week.

So I built a registry around that one decision. Every driver has their data, vehicle and documents in one place, and the app answers **cleared / attention / pending / blocked / inactive**, always with the reason next to it.

> ⚠️ All names, CPFs, RGs, licence numbers, plates and carriers here are **fictional**. Nothing comes from a real company or person. The CPFs only pass the check-digit math.

---

## Features

**Registry**
- Full driver record: name, CPF, RG, licence (CNH) number and category, phone, carrier, relationship with the DC (carrier driver, owner-operator, own fleet)
- Vehicle: plate (old `ABC-1234` and Mercosul `ABC1D23`), brand, model, model year and type (van, VUC, 3/4, toco, truck, semi-trailer)
- Route the driver is responsible for (SUM / CAM codes, see below)
- Status: active, inactive or blocked (a block always needs a reason)
- Notes and gate entry history for each driver

**Routes**
- 24 routes to cities in the interior of São Paulo state, coded **SUM** or **CAM** plus a number (SUM01, CAM01…)
- The codes are calculated from the cities' coordinates, not typed by hand (rule below)
- Routes board: each route with its city, distance from the DC and the driver(s) on it, with a status dot. Tap a route to filter the driver list by it
- Route filter and route search in the driver list (`cam01` or `campinas` both work)

**Documents and expiry**
- Six documents per driver: licence, toxicology exam, vehicle licensing (CRLV), ANTT registration (RNTRC), cargo insurance and the DC safety induction
- Each one is *in date*, *expiring soon* (≤ 30 days), *expired* or *missing*
- Only what applies is required: the toxicology exam only for C, D and E licences, RNTRC not for the own fleet
- "Coming up" list: everything that expired or expires in the next 60 days, soonest first

**Gate clearance**
- One clear answer per driver, with the reasons written out (for example *"Toxicology exam: expired 9 day(s) ago"*)
- Checks that the licence category covers the vehicle (a "B" licence can't bring a truck)
- "Register gate entry" only works when the driver is cleared

**Validation that knows Brazilian documents**
- CPF with check digits (and refusing `111.111.111-11` style numbers), duplicated CPF and plate refused
- Plate in both formats, model year between 1980 and next year
- Masks while typing (CPF, phone, plate)

**Everything else**
- Summary numbers: registered, cleared, pending, documents expiring in 30 days
- Search by name, CPF, plate or carrier (ignores accents: `joao` finds `João`), filters by situation and vehicle type
- CPF masked in the list (`***.274.596-**`), shown in full only on the driver's card
- Export to CSV with `;` so Excel in Portuguese opens it straight into columns
- **Three languages: EN · PT · FR**, switching the whole screen (the choice is remembered; the first visit follows the browser language)
- Light and dark mode following the system, responsive down to 390 px
- Data saved in the browser (`localStorage`)
- Unit tests for the rules and for the translations

**Animations (only where they explain something)**
- *Number that rolls*: the summary numbers roll to their new value after a save, a block or a delete, so you see that something changed
- *Hold to confirm*: deleting a driver and resetting the demo can't be undone, so the button has to be held. Let go early and it empties back
- *Checkmark that draws itself*: on "Save driver" and on a registered gate entry
- *Delete that closes the gap*: the removed row fades and the list closes the space, so the eye follows what went away

All of them are plain JS/CSS (`js/motion.js`) and turn off with the system's "reduce motion" setting.

<p align="center">
  <img src="docs/list-light.png" alt="Driver list" width="49%">
  <img src="docs/list-dark.png" alt="Driver list in dark mode" width="49%">
</p>
<p align="center">
  <img src="docs/routes.png" alt="Routes board with SUM and CAM routes" width="900">
</p>
<p align="center">
  <img src="docs/detail.png" alt="Driver card with the reason for a pending clearance" width="900">
</p>

---

## How it works

### 1. Status of each document

| Status | Rule | What it means in practice |
|---|---|---|
| 🟢 In date | more than 30 days left | Nothing to do. |
| 🟠 Expiring soon | 0 to 30 days left | Driver still goes in, but it's time to ask for the new one. |
| 🔴 Expired | date in the past | Driver is held until it's renewed. |
| 🔴 Missing | no date registered | Driver never sent it. |

### 2. Clearance at the gate

The order matters, so it's checked like this:

1. **Blocked** (on purpose, with a reason) → can't go in, whatever the documents say
2. **Inactive** (not working with the DC right now) → can't go in
3. Any required document **missing or expired**, or a **licence that doesn't cover the vehicle** → **pending**
4. Something **expiring in 30 days** → **cleared · attention**
5. Otherwise → **cleared**

| Vehicle | Minimum licence |
|---|---|
| Van, VUC | B |
| 3/4, toco, truck | C |
| Semi-trailer (carreta) | E |

### 3. Route codes (SUM / CAM)

The DC is in Sumaré, and this is the naming we use:

- **SUM** = the city is *farther* from the capital (São Paulo) than Sumaré is. Sumaré itself is SUM.
- **CAM** = the city is *closer* to the capital than Sumaré is.
- The **number** grows with the distance from Sumaré, counted separately for each prefix.

So Sumaré is **SUM01** and Campinas is **CAM01**. `js/routes.js` calculates it with the straight-line distance (haversine) between the coordinates, which means adding a city to the list puts it in the right place and renumbers the rest.

| SUM | City | km from DC | | CAM | City | km from DC |
|---|---|---|---|---|---|---|
| SUM01 | Sumaré | 0 | | CAM01 | Campinas | 23 |
| SUM02 | Nova Odessa | 6 | | CAM02 | Indaiatuba | 30 |
| SUM03 | Americana | 12 | | CAM03 | Jaguariúna | 32 |
| SUM04 | Santa Bárbara d'Oeste | 17 | | CAM04 | Valinhos | 32 |
| SUM05 | Capivari | 31 | | CAM05 | Vinhedo | 37 |
| SUM06 | Limeira | 32 | | CAM06 | Salto | 42 |
| SUM07 | Piracicaba | 41 | | CAM07 | Louveira | 44 |
| SUM08 | Araras | 53 | | CAM08 | Itatiba | 48 |
| SUM09 | Mogi Mirim | 54 | | CAM09 | Itu | 49 |
| SUM10 | Rio Claro | 55 | | CAM10 | Jundiaí | 56 |
| SUM11 | São Carlos | 110 | | CAM11 | Bragança Paulista | 76 |
| SUM12 | Ribeirão Preto | 192 | | CAM12 | Atibaia | 80 |

### 4. CPF check digits

The last two digits of a CPF are calculated from the first nine: a weighted sum (weights 10 → 2, then 11 → 2), times 10, mod 11 (10 becomes 0). It's a cheap way to catch a typo before it goes into the registry.

---

## Technical decisions

- **Rules separated from the screen.** `js/rules.js` has only pure functions (no DOM, no storage), so they are easy to test and would survive a rewrite in React.
- **Dates in local time.** `new Date('2026-12-18')` is midnight UTC, which is still the 17th in Brazil. Dates are built with `new Date(y, m, d)` and impossible dates like 31 Feb are refused.
- **Reasons, not just colours.** Every status comes with text and an icon next to the colour, and the driver card lists *why*.
- **Personal data with care.** The list shows the CPF masked; the full number only appears on the driver card.
- Visual inspired by Apple's Human Interface Guidelines (custom Hallmark theme): system font, one blue for actions, grouped lists, glass only on the navigation bar, solid fallback when transparency is reduced.
- No dependencies. Tests use Node's built-in `node:test`.

---

## Project structure

```
driver-registry/
├── index.html          # Single page: summary, driver list, expiries, detail card, form
├── css/
│   └── style.css       # Design tokens, light/dark, components, responsive rules
├── js/
│   ├── rules.js        # Business rules: CPF/plate validation, documents, clearance, search, CSV
│   ├── routes.js       # Cities, distances and the SUM/CAM route codes
│   ├── sample-data.js  # 14 fictional drivers, dates relative to today
│   ├── i18n.js         # EN / PT / FR texts and the t() helper
│   ├── motion.js       # Rolling numbers, hold to confirm, drawn check, delete that closes
│   └── app.js          # Screen: rendering, events, form, language switch, localStorage
├── tests/
│   ├── rules.test.js   # Unit tests for the rules (node:test)
│   ├── routes.test.js  # SUM/CAM naming rule and numbering
│   └── i18n.test.js    # No language missing a text or a placeholder
├── docs/               # Screenshots for this README
├── package.json
└── LICENSE
```

---

## Running locally

The app uses ES modules, so it needs to be served (opening `index.html` straight from the file system won't load the scripts).

```bash
git clone https://github.com/CelsoJr011/driver-registry.git
cd driver-registry

# any static server works
python3 -m http.server 8000
# or
npx serve .
```

Then open **http://localhost:8000**.

### Running the tests

Requires Node.js 18+ (nothing to install):

```bash
npm test
```

---

## What I learned

- The hard part of a registry isn't the form, it's deciding what "valid" means. A missing toxicology exam is a problem for a truck driver and irrelevant for a van driver.
- Showing the *reason* next to the status changes how people trust the tool. "Pending" alone starts an argument at the gate; "CRLV expired 3 days ago" doesn't.
- Brazilian documents have small rules (CPF check digits, two plate formats, licence categories) that are worth getting right in code instead of trusting the person typing.
- Dates are always trickier than they look.

---

## Next steps

- [ ] Upload a photo/PDF of each document
- [ ] Real road distance and a map for each route
- [ ] Dock scheduling linked to the gate entry
- [ ] Alert by e-mail or WhatsApp to the carrier when a document is about to expire
- [ ] Import drivers from a CSV sent by the carrier
- [ ] Back-end (Node + SQLite) with login, so the gate and the office share the same data
- [ ] Rewrite the screen in React + TypeScript

---

## 🇧🇷 Resumo em português

Sistema de cadastro de motoristas para um centro de distribuição. Guarda os dados do motorista (nome, CPF, RG, CNH e categoria, telefone, transportadora, vínculo), do veículo (placa antiga ou Mercosul, marca, modelo, ano e tipo), a rota pela qual ele é responsável e os vencimentos dos documentos: CNH, exame toxicológico, CRLV, RNTRC, seguro de carga e integração de segurança do CD. Para cada motorista o sistema responde se ele está **liberado, liberado com atenção, pendente, bloqueado ou inativo**, sempre mostrando o motivo, e confere se a categoria da CNH cobre o veículo. As rotas seguem a nomenclatura SUM/CAM: SUM para cidades mais longe da capital do que Sumaré e CAM para as mais perto, com o número crescendo conforme a distância do CD em Sumaré (Sumaré = SUM01, Campinas = CAM01). Tem lista de vencimentos dos próximos 60 dias, registro de entrada na portaria, busca, filtros, exportação para CSV, validação de CPF com dígito verificador, modo claro e escuro e troca de idioma entre português, inglês e francês. Feito com HTML, CSS e JavaScript puro, com testes. Todos os dados são fictícios.

---

## License

MIT, see [LICENSE](LICENSE).

## Author

**Celso de Azevedo Rodrigues Junior**
Logistics Operations · Data · IT Support | Building with JavaScript and TypeScript

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/celso-j-a25688153)
[![GitHub](https://img.shields.io/badge/GitHub-CelsoJr011-181717?style=flat&logo=github&logoColor=white)](https://github.com/CelsoJr011)
