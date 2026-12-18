// Fictional drivers for the demo. Each one is responsible for one route
// (see routes.js for how the SUM/CAM codes are built).
// Names, CPFs, RGs, licence numbers, plates
// and carriers are all made up (the CPFs only pass the check-digit math).
//
// Expiry dates are written as "days from today", so the demo always has a
// mix of situations: someone cleared, someone with a licence about to
// expire, someone with an expired exam, a blocked driver, and so on.

import { addDays, startOfDay, toISODate } from './rules.js';

const D = (days) => (days === null ? '' : toISODate(addDays(startOfDay(), days)));

// cnh, toxicology, crlv, rntrc, insurance, induction
const docs = (cnh, toxicology, crlv, rntrc, insurance, induction) => ({
  cnh: D(cnh),
  toxicology: D(toxicology),
  crlv: D(crlv),
  rntrc: D(rntrc),
  insurance: D(insurance),
  induction: D(induction),
});

const RAW = [
  {
    name: 'Rogério Antunes Prado', cpf: '31827459646', rg: '42.318.775-6', cnhNumber: '04718236590', cnhCategory: 'E',
    phone: '19987421156', carrier: 'Rodo Ipê Transportes', bond: 'carrier', route: 'SUM12',
    vehicle: { plate: 'RTA4B21', brand: 'Volvo', model: 'FH 540', year: 2022, type: 'carreta' },
    documents: docs(820, 410, 190, 600, 240, 150), status: 'active',
  },
  {
    name: 'Marcos Vinícius Teles', cpf: '40291387560', rg: '38.902.114-X', cnhNumber: '06215478930', cnhCategory: 'D',
    phone: '19991370248', carrier: 'Expresso Sabiá', bond: 'carrier', route: 'CAM10',
    vehicle: { plate: 'FJK8C40', brand: 'Mercedes-Benz', model: 'Atego 2430', year: 2020, type: 'truck' },
    documents: docs(12, 300, 95, 410, 180, 75), status: 'active',
  },
  {
    name: 'Adriana Lopes Figueira', cpf: '52760814335', rg: '29.554.307-1', cnhNumber: '07833014562', cnhCategory: 'AE',
    phone: '11976650213', carrier: 'TransAurora Logística', bond: 'carrier', route: 'SUM11',
    vehicle: { plate: 'QWE2F87', brand: 'Scania', model: 'R 450', year: 2021, type: 'carreta' },
    documents: docs(640, -9, 210, 380, 150, 200), status: 'active',
  },
  {
    name: 'Cláudio Bezerra Neto', cpf: '13946520898', rg: '51.207.668-3', cnhNumber: '02954418870', cnhCategory: 'B',
    phone: '19983317702', carrier: 'Agregado (autônomo)', bond: 'aggregate', route: 'SUM03',
    vehicle: { plate: 'GHT-5521', brand: 'Volkswagen', model: 'Delivery 11.180', year: 2017, type: 'toco' },
    documents: docs(900, null, 120, 330, 90, 60), status: 'active',
  },
  {
    name: 'Fernando Quaresma Lima', cpf: '68430271996', rg: '33.871.240-9', cnhNumber: '05520983317', cnhCategory: 'E',
    phone: '19992045581', carrier: 'Rodo Ipê Transportes', bond: 'carrier', route: 'SUM07',
    vehicle: { plate: 'BRS7D19', brand: 'DAF', model: 'XF 480', year: 2023, type: 'carreta' },
    documents: docs(1100, 520, 260, 700, 300, 280), status: 'blocked',
    blockReason: 'Avaria recorrente no descarregamento (3 ocorrências no mês). Aguardando reunião com a transportadora.',
  },
  {
    name: 'Juliana Matos Ferraz', cpf: '27519036499', rg: '47.663.019-2', cnhNumber: '08341276605', cnhCategory: 'C',
    phone: '11989542207', carrier: 'Frota própria CD', bond: 'own-fleet', route: 'CAM01',
    vehicle: { plate: 'CDX3E55', brand: 'Iveco', model: 'Daily 35-150', year: 2024, type: 'vuc' },
    documents: docs(1300, 700, 230, null, 330, 310), status: 'active',
  },
  {
    name: 'Paulo Henrique Sardinha', cpf: '85173642017', rg: '36.118.402-5', cnhNumber: '03366891254', cnhCategory: 'D',
    phone: '19981123349', carrier: 'Expresso Sabiá', bond: 'carrier', route: 'SUM06',
    vehicle: { plate: 'MNO6G02', brand: 'Volkswagen', model: 'Constellation 24.280', year: 2019, type: 'truck' },
    documents: docs(400, 210, 25, 150, 18, 40), status: 'active',
  },
  {
    name: 'Sérgio Albuquerque Dias', cpf: '39058712621', rg: '24.905.731-0', cnhNumber: '01187452236', cnhCategory: 'E',
    phone: '19974418820', carrier: 'TransAurora Logística', bond: 'carrier', route: 'CAM11',
    vehicle: { plate: 'KLM-2093', brand: 'Volvo', model: 'VM 330', year: 2015, type: 'truck' },
    documents: docs(-40, -120, -60, 90, -30, -200), status: 'inactive',
  },
  {
    name: 'Tatiane Rocha Medeiros', cpf: '74602195334', rg: '55.402.877-4', cnhNumber: '09923105478', cnhCategory: 'C',
    phone: '11991206634', carrier: 'Rota Clara Cargas', bond: 'carrier', route: 'CAM04',
    vehicle: { plate: 'PZT9H31', brand: 'Mercedes-Benz', model: 'Accelo 1017', year: 2022, type: 'three-quarter' },
    documents: docs(560, 380, 170, 260, 210, null), status: 'active',
  },
  {
    name: 'Wagner Pimentel Assis', cpf: '21386904740', rg: '40.776.215-8', cnhNumber: '04402187763', cnhCategory: 'E',
    phone: '19993380017', carrier: 'Rota Clara Cargas', bond: 'carrier', route: 'SUM10',
    vehicle: { plate: 'EWR1J66', brand: 'Scania', model: 'G 410', year: 2018, type: 'carreta' },
    documents: docs(720, 450, 140, 520, 260, 6), status: 'active',
  },
  {
    name: 'Luciana Brandão Costa', cpf: '56843029124', rg: '31.249.006-7', cnhNumber: '07710358829', cnhCategory: 'B',
    phone: '19986674490', carrier: 'Frota própria CD', bond: 'own-fleet', route: 'SUM01',
    vehicle: { plate: 'SVA4K12', brand: 'Renault', model: 'Master Furgão', year: 2023, type: 'van' },
    documents: docs(1500, null, 280, null, 350, 220), status: 'active',
  },
  {
    name: 'Edson Garcia Valente', cpf: '90715463225', rg: '27.830.551-1', cnhNumber: '02268814407', cnhCategory: 'AD',
    phone: '11978823341', carrier: 'Agregado (autônomo)', bond: 'aggregate', route: 'SUM04',
    vehicle: { plate: 'HBC-7710', brand: 'Ford', model: 'Cargo 1119', year: 2014, type: 'toco' },
    documents: docs(300, 160, -3, 210, 120, 130), status: 'active',
  },
  {
    name: 'Renata Siqueira Moura', cpf: '43129678573', rg: '49.115.332-6', cnhNumber: '06659021143', cnhCategory: 'E',
    phone: '19990087756', carrier: 'TransAurora Logística', bond: 'carrier', route: 'SUM08',
    vehicle: { plate: 'TUV5L48', brand: 'Volvo', model: 'FH 460', year: 2024, type: 'carreta' },
    documents: docs(980, 640, 300, 810, 320, 290), status: 'active',
  },
  {
    name: 'Gilberto Nogueira Paes', cpf: '18274036913', rg: '22.684.190-3', cnhNumber: '03094475518', cnhCategory: 'C',
    phone: '19984456623', carrier: 'Expresso Sabiá', bond: 'carrier', route: 'CAM02',
    vehicle: { plate: 'NOP8M70', brand: 'Volkswagen', model: 'Delivery 9.170', year: 2021, type: 'three-quarter' },
    documents: docs(450, 28, 200, 330, 160, 110), status: 'active',
  },
];

// A few gate entries so the history isn't empty on the first visit.
function sampleHistory(index) {
  if (index % 3 === 2) return [];
  const base = startOfDay();
  return [1, 3, 8].slice(0, 1 + (index % 3) + 1).map((daysAgo, i) => {
    const when = addDays(base, -daysAgo);
    when.setHours(6 + ((index + i * 5) % 12), (index * 7 + i * 13) % 60);
    return { type: 'gate-in', at: when.toISOString() };
  });
}

export function sampleDrivers() {
  return RAW.map((driver, index) => ({
    id: `d${String(index + 1).padStart(3, '0')}`,
    blockReason: '',
    notes: '',
    ...driver,
    history: sampleHistory(index),
    createdAt: addDays(startOfDay(), -200 + index * 9).toISOString(),
  }));
}
