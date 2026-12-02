/* Voorbeelddata uit het Figma-ontwerp. Wordt alleen gebruikt als USE_MOCK = true.
   Zelfde velden als de echte API. tijd wordt relatief aan "nu" gezet, zodat "x min geleden" klopt. */
const minutesAgo = (min) => new Date(Date.now() - min * 60000).toISOString();

const MOCK_INCIDENTS = [
  {
    id: 1048, gebruiker_id: 892, type: 'MEDICAL', status: 'OPEN',
    beschrijving: 'Bezoeker onwel geworden bij de ingang. Zit op de grond naast de kluisjes, is aanspreekbaar maar erg duizelig.',
    lat: 52.43985, lon: 5.75832, melder: 'Sophie Jansen', zone: 'RED', tijd: minutesAgo(2),
  },
  {
    id: 1047, gebruiker_id: null, type: 'SECURITY', status: 'IN_BEHANDELING',
    beschrijving: 'Ruzie tussen drie personen aan de rechterzijde van de bar. Lijkt nog niet fysiek.',
    lat: 52.43958, lon: 5.75112, melder: 'Anoniem', zone: 'BLUE', tijd: minutesAgo(5),
  },
  {
    id: 1046, gebruiker_id: 104, type: 'LEKKAGE', status: 'OPEN',
    beschrijving: 'Lekkende waterleiding bij toiletgroep B, er staat water op het pad.',
    lat: 52.43805, lon: 5.75772, melder: 'Daan de Wit', zone: null, tijd: minutesAgo(12),
  },
  {
    id: 1045, gebruiker_id: 511, type: 'AFVAL', status: 'OPEN',
    beschrijving: 'Volle afvalbakken naast de foodcourt, er ligt inmiddels afval naast.',
    lat: 52.43792, lon: 5.75618, melder: 'Lina Bakker', zone: 'GREEN', tijd: minutesAgo(18),
  },
  {
    id: 1044, gebruiker_id: 722, type: 'KAPOT', status: 'AFGEHANDELD',
    beschrijving: 'Hek bij backstage doorgang staat los: onderste scharnier zit los.',
    lat: null, lon: null, melder: 'Mark van Dijk', zone: null, tijd: minutesAgo(31),
  },
  {
    id: 1043, gebruiker_id: null, type: 'VERLOREN', status: 'OPEN',
    beschrijving: null,
    lat: null, lon: null, melder: 'Anoniem', zone: 'RED', tijd: minutesAgo(46),
  },
];

/* Kaartgegevens voor mock-modus: zelfde velden als GET /podia, /locaties en /drukte. */
const MOCK_PODIA = [
  { id: 1, naam: 'RED', lat: 52.440189, lon: 5.757956 },
  { id: 2, naam: 'BLUE', lat: 52.439695, lon: 5.750826 },
  { id: 3, naam: 'BLACK', lat: 52.436642, lon: 5.756947 },
  { id: 4, naam: 'UV', lat: 52.440323, lon: 5.752743 },
  { id: 5, naam: 'MAGENTA', lat: 52.438821, lon: 5.752394 },
  { id: 6, naam: 'GREEN', lat: 52.437906, lon: 5.756144 },
  { id: 7, naam: 'YELLOW', lat: 52.439029, lon: 5.755473 },
  { id: 8, naam: 'GOLD', lat: 52.437882, lon: 5.753767 },
  { id: 9, naam: 'SILVER', lat: 52.43671, lon: 5.754416 },
  { id: 10, naam: 'PURPLE', lat: 52.440975, lon: 5.755822 },
  { id: 11, naam: 'STAMPKROEG', lat: null, lon: null },
];

const MOCK_LOCATIES = [
  { id: 4, naam: 'WC Noord', type: 'WC', lat: 52.438132, lon: 5.757898, omschrijving: 'Toiletten in het noorden van het terrein.' },
  { id: 7, naam: 'EHBO Noord', type: 'MEDICAL', lat: 52.440852, lon: 5.752394, omschrijving: 'EHBO-post in het noorden van het terrein, voor medische hulp.' },
  { id: 9, naam: 'EHBO Oost', type: 'MEDICAL', lat: 52.438891, lon: 5.75851, omschrijving: 'EHBO-post in het oosten van het terrein, voor medische hulp.' },
  { id: 11, naam: 'Foodtruck Aziatisch voedsel', type: 'FOOD', lat: 52.437165, lon: 5.751815, omschrijving: 'Foodtruck met Aziatisch eten.' },
  { id: 19, naam: 'Security Centraal', type: 'SECURITY', lat: 52.438001, lon: 5.755463, omschrijving: 'Security-post in het midden van het terrein.' },
  { id: 25, naam: 'Waterpunt Purple', type: 'WATER', lat: 52.440944, lon: 5.755999, omschrijving: 'Tappunt voor drinkwater bij PURPLE.' },
  { id: 28, naam: 'Bar Centraal', type: 'BAR', lat: 52.437609, lon: 5.756085, omschrijving: 'Bar in het midden van het terrein.' },
  { id: 30, naam: 'Info Noord', type: 'INFO', lat: 52.440983, lon: 5.755033, omschrijving: 'Informatiepunt in het noorden van het terrein.' },
  { id: 32, naam: 'Entrance', type: 'ENTRANCE', lat: 52.4353, lon: 5.760173, omschrijving: 'Ingang aan de zuidkant van het terrein.' },
  { id: 40, naam: 'Meeting', type: 'MEETINGPOINT', lat: 52.438825, lon: 5.757576, omschrijving: 'Verzamelpunt in het midden van het terrein.' },
];

const mockZone = (zone_id, naam, capaciteit, aantal, niveau, trend, x_min, x_max, y_min, y_max) => ({
  zone_id, naam, capaciteit, aantal, percentage: Math.round((aantal / capaciteit) * 100), niveau, trend, x_min, x_max, y_min, y_max,
});

const MOCK_DRUKTE = [
  mockZone(2, 'RED', 300, 262, 'DRUK', 'DRUKKER', 5.756506, 5.759406, 52.439337, 52.44104),
  mockZone(3, 'BLUE', 80, 41, 'GEMIDDELD', 'GELIJK', 5.750049, 5.751602, 52.439293, 52.440098),
  mockZone(4, 'UV', 50, 12, 'RUSTIG', 'RUSTIGER', 5.752085, 5.753401, 52.439931, 52.440715),
  mockZone(5, 'PURPLE', 30, 9, 'RUSTIG', 'GELIJK', 5.755263, 5.75638, 52.440672, 52.441278),
  mockZone(6, 'MAGENTA', 50, 44, 'DRUK', 'DRUKKER', 5.751548, 5.75324, 52.438372, 52.43927),
  mockZone(7, 'YELLOW', 30, 18, 'GEMIDDELD', 'GELIJK', 5.754916, 5.756029, 52.438686, 52.439371),
  mockZone(8, 'GOLD', 25, 6, 'RUSTIG', 'GELIJK', 5.753266, 5.754269, 52.437594, 52.438169),
  mockZone(9, 'GREEN', 30, 20, 'GEMIDDELD', 'DRUKKER', 5.755576, 5.756712, 52.437548, 52.438263),
  mockZone(10, 'SILVER', 25, 4, 'RUSTIG', 'GELIJK', 5.753912, 5.754921, 52.43643, 52.43699),
  mockZone(11, 'BLACK', 60, 51, 'DRUK', 'GELIJK', 5.756137, 5.757756, 52.436182, 52.437103),
];
