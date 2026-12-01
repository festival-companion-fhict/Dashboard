/* Voorbeelddata uit het Figma-ontwerp. Wordt alleen gebruikt als USE_MOCK = true.
   Zelfde velden als de echte API. tijd wordt relatief aan "nu" gezet, zodat "x min geleden" klopt. */
const minutesAgo = (min) => new Date(Date.now() - min * 60000).toISOString();

const MOCK_INCIDENTS = [
  {
    id: 1048, gebruiker_id: 892, type: 'MEDICAL', status: 'OPEN',
    beschrijving: 'Bezoeker onwel geworden bij de ingang. Zit op de grond naast de kluisjes, is aanspreekbaar maar erg duizelig.',
    lat: 51.4478, lon: 5.4552, melder: 'Sophie Jansen', zone: 'RED', tijd: minutesAgo(2),
  },
  {
    id: 1047, gebruiker_id: null, type: 'SECURITY', status: 'IN_BEHANDELING',
    beschrijving: 'Ruzie tussen drie personen aan de rechterzijde van de bar. Lijkt nog niet fysiek.',
    lat: 51.4471, lon: 5.4569, melder: 'Anoniem', zone: 'BLUE', tijd: minutesAgo(5),
  },
  {
    id: 1046, gebruiker_id: 104, type: 'LEKKAGE', status: 'OPEN',
    beschrijving: 'Lekkende waterleiding bij toiletgroep B, er staat water op het pad.',
    lat: 51.4465, lon: 5.4545, melder: 'Daan de Wit', zone: null, tijd: minutesAgo(12),
  },
  {
    id: 1045, gebruiker_id: 511, type: 'AFVAL', status: 'OPEN',
    beschrijving: 'Volle afvalbakken naast de foodcourt, er ligt inmiddels afval naast.',
    lat: 51.4459, lon: 5.4561, melder: 'Lina Bakker', zone: 'GREEN', tijd: minutesAgo(18),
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
