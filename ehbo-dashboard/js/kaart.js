/* ------------------------------------------------------------------
   Festivalkaart: dezelfde afbeelding en omrekening als de app.
   Posities staan in pixels van de afbeelding (1337 x 1176) en worden
   als percentage getoond, zodat ze meeschalen met de getoonde grootte.
------------------------------------------------------------------ */
const KAART = {
  W: 1337,
  H: 1176,
  AFBEELDING: 'img/festivalkaart.png',
  METER_PER_PIXEL: 1.4325752072451463,
};

// lat/lon -> punt op de kaartafbeelding (zelfde formule en kalibratie als de app:
// draaiing +4°, oost -38 m, noord -32 m).
function latLonNaarKaart(lat, lon) {
  const bLat = 52.4385909075603, bLon = 5.756181012893264, k = 67870.2714194008;
  const c = 0.8255098304247614, si = 0.56438773894556, s = 1.4325752072451463;
  const e = (lon - bLon) * k + 38;
  const n = (lat - bLat) * 111320 + 32;
  return { x: 850 + (c * e + si * n) / s, y: 600 + (si * e - c * n) / s };
}

// Positie in procenten van de afbeelding, of null zonder locatie of buiten de kaart.
function kaartPositie(lat, lon) {
  if (lat == null || lon == null) return null;
  const { x, y } = latLonNaarKaart(Number(lat), Number(lon));
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > KAART.W || y > KAART.H) return null;
  return { left: (x / KAART.W) * 100, top: (y / KAART.H) * 100 };
}

// Voorzieningen: kleur en pictogram (img/picto, uit de app) of een letter als er geen passend pictogram is.
const LOCATIE_STIJL = {
  FOOD: { label: 'Eten', kleur: '#FFE500', picto: 'Eten' },
  BAR: { label: 'Bar', kleur: '#FF5638', picto: 'Drinken' },
  WATER: { label: 'Waterpunt', kleur: '#00D9D9', picto: 'Waterpunt' },
  WC: { label: 'Toilet', kleur: '#BDFC16', picto: 'Wc' },
  MEDICAL: { label: 'EHBO-post', kleur: '#FFFFFF', picto: 'EHBO' },
  SECURITY: { label: 'Security', kleur: '#FF8C00', picto: 'Security' },
  INFO: { label: 'Informatie', kleur: '#FFFFFF', picto: 'Info' },
  ENTRANCE: { label: 'Ingang', kleur: '#7CFC00', picto: 'Pijl_rechts' },
  MEETINGPOINT: { label: 'Verzamelpunt', kleur: '#FF69B4', picto: 'Duo_kaart' },
  TOKENS: { label: 'Tokens', kleur: '#FFD700', letter: 'T' },
  LOCKERS: { label: 'Lockers', kleur: '#BBBBBB', letter: 'L' },
  RECYCLE: { label: 'Recycling', kleur: '#2ECC71', letter: 'R' },
  CHARGING: { label: 'Opladen', kleur: '#4DA6FF', letter: 'O' },
};
const LOCATIE_ONBEKEND = { label: 'Voorziening', kleur: '#9AA3AF', letter: '?' };

function locatieStijl(type) {
  return LOCATIE_STIJL[type] || LOCATIE_ONBEKEND;
}

// Drukte per zone: het niveau komt van de API (RUSTIG < 40%, GEMIDDELD <= 75%, DRUK).
const DRUKTE_STIJL = {
  RUSTIG: { label: 'Rustig', kleur: '#2fbf71' },
  GEMIDDELD: { label: 'Gemiddeld', kleur: '#f29b30' },
  DRUK: { label: 'Druk', kleur: '#e5484d' },
};
const DRUKTE_ONBEKEND = { label: 'Onbekend', kleur: '#9AA3AF' };
const TREND_LABEL = { GELIJK: 'Gelijk', DRUKKER: 'Drukker', RUSTIGER: 'Rustiger' };

function drukteStijl(niveau) {
  return DRUKTE_STIJL[niveau] || DRUKTE_ONBEKEND;
}

// De vier hoeken van een zone (lat/lon-rechthoek) als punten op de kaart.
function zoneNaarPolygoon(zone) {
  if ([zone.x_min, zone.x_max, zone.y_min, zone.y_max].some((v) => v == null)) return null;
  return [
    [zone.y_min, zone.x_min],
    [zone.y_min, zone.x_max],
    [zone.y_max, zone.x_max],
    [zone.y_max, zone.x_min],
  ].map(([lat, lon]) => latLonNaarKaart(Number(lat), Number(lon)));
}

// Alleen voor de weergave: een vierkant dat recht op de kaart staat, met hetzelfde
// middelpunt en hetzelfde oppervlak als de (gedraaide) zone. De data blijft ongewijzigd.
function zoneNaarVierkant(zone) {
  const hoeken = zoneNaarPolygoon(zone);
  if (!hoeken) return null;
  const midden = latLonNaarKaart((Number(zone.y_min) + Number(zone.y_max)) / 2, (Number(zone.x_min) + Number(zone.x_max)) / 2);
  const oppervlak = Math.abs(hoeken.reduce((som, p, i) => {
    const q = hoeken[(i + 1) % hoeken.length];
    return som + p.x * q.y - q.x * p.y;
  }, 0)) / 2;
  const zijde = Math.sqrt(oppervlak);
  return { x: midden.x - zijde / 2, y: midden.y - zijde / 2, zijde, midden, oppervlak };
}
