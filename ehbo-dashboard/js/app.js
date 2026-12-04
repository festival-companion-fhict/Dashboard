

const TYPES = {
  MEDICAL: { label: 'Medisch', className: 'type-medical' },
  SECURITY: { label: 'Security', className: 'type-security' },
  TOILET: { label: 'Toilet', className: 'type-toilet' },
  AFVAL: { label: 'Afval', className: 'type-afval' },
  KAPOT: { label: 'Kapot', className: 'type-kapot' },
  LEKKAGE: { label: 'Lekkage', className: 'type-lekkage' },
  VERLOREN: { label: 'Verloren', className: 'type-verloren' },
  OVERIG: { label: 'Overig', className: 'type-overig' },
};
const STATUS_LABEL = { OPEN: 'Open', IN_BEHANDELING: 'In behandeling', AFGEHANDELD: 'Afgehandeld' };
const EMERGENCY_TYPES = ['MEDICAL', 'SECURITY'];
const TIME_ZONE = 'Europe/Amsterdam';
const AUTH_ERROR = 'Geen toegang tot de API (controleer de key)';
const SYNC_ERROR = 'Verbinding verbroken';
const NEW_THRESHOLD_MIN = 5;
const REFRESH_MS = 10000;
const DRUKTE_MS = 30000;
const KAART_FOUT = 'Kaartgegevens konden niet worden geladen.';

const DEFAULT_DISPLAY = { fontSize: 'standard', strongerText: false, highContrast: false, spacious: false, reduceMotion: false };
const DEFAULT_SETTINGS = { sound: true, desktopNotices: false, autoRefresh: true };

const state = {
  user: null,
  loginError: null, // tekst van de foutmelding op het inlogscherm
  authBezig: true, // true tijdens het opstarten en tijdens het doorsturen naar Microsoft
  authUit: Auth.mode === 'uit', // inloggen niet beschikbaar: knop uit, niemand komt erin
  geenToegang: null, // ingelogd account zonder rol ehbo
  incidents: [],
  view: 'list', // list | map | accessibility | settings
  selectedId: null,
  statusFilter: 'ALLE',
  typeFilter: 'ALLE',
  crowd: true,
  // Kaart: podia en locaties worden één keer geladen, drukte elke 30 seconden.
  kaart: { podia: [], locaties: [], drukte: [], basisGeladen: false, drukteSync: null, fout: null },
  kaartInfo: null, // { soort: 'podium' | 'locatie' | 'melding', id } van het open infovenster
  kaartZoom: 1,
  lastSync: null,
  syncError: null, // null of de foutmelding die in de sync-indicator staat
  display: load('ehbo.display', DEFAULT_DISPLAY),
  settings: load('ehbo.settings', DEFAULT_SETTINGS),
};

let refreshTimer = null;
let drukteTimer = null;
const root = document.getElementById('app');

/* ---------- Hulpfuncties ---------- */

function load(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...fallback }; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* opslag niet beschikbaar */ }
}

// Meldingen komen van bezoekers: alles escapen voordat het in de HTML komt.
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function minutesSince(iso) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}
function relativeTime(iso) {
  const min = minutesSince(iso);
  if (min < 1) return 'zojuist';
  if (min < 60) return `${min} min geleden`;
  const hours = Math.floor(min / 60);
  return `${hours} uur geleden`;
}
// Tijden komen als UTC binnen en worden altijd in Nederlandse tijd getoond.
function clock(date) {
  return new Date(date).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
}
function dayKey(date) {
  return new Date(date).toLocaleDateString('nl-NL', { timeZone: TIME_ZONE });
}
function fullDate(iso) {
  const d = new Date(iso);
  const today = dayKey(new Date()) === dayKey(d);
  return `${today ? 'Vandaag' : d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', timeZone: TIME_ZONE })}, ${clock(d)}`;
}
function isNew(incident) {
  return incident.status === 'OPEN' && minutesSince(incident.tijd) < NEW_THRESHOLD_MIN;
}
function hasLocation(incident) {
  return incident.lat != null && incident.lon != null;
}
// Onbekende types tonen als "Overig", zodat de lijst nooit crasht.
function typeInfo(type) {
  return TYPES[type] || TYPES.OVERIG;
}
function descriptionText(incident) {
  return incident.beschrijving || 'Geen beschrijving';
}
function locationText(incident) {
  if (incident.zone) return `Zone ${incident.zone}`;
  if (hasLocation(incident)) return `${Number(incident.lat).toFixed(4)}, ${Number(incident.lon).toFixed(4)}`;
  return 'Geen locatie gedeeld';
}
function openCount() {
  return state.incidents.filter((i) => i.status === 'OPEN').length;
}
function sortNewestFirst(list) {
  return [...list].sort((a, b) => new Date(b.tijd) - new Date(a.tijd));
}

/* ---------- Kleine componenten ---------- */

const typeBadge = (type) =>
  `<span class="type-badge ${typeInfo(type).className}"><span class="type-dot"></span>${typeInfo(type).label}</span>`;

const statusBadge = (status) => {
  const value = String(status || '');
  return `<span class="status-badge status-${esc(value.toLowerCase())}"><span></span>${esc(STATUS_LABEL[value] || value)}</span>`;
};

const settingRow = (key, title, description, enabled) => `
  <div class="setting-row">
    <div><strong>${title}</strong><p>${description}</p></div>
    <label class="switch"><input type="checkbox" data-setting="${key}" ${enabled ? 'checked' : ''} aria-label="${title}"><i></i></label>
  </div>`;

const pageHeading = (eyebrow, title, intro, extra = '') => `
  <div class="page-heading">
    <div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${intro}</p></div>
    ${extra}
  </div>`;

// schermen in html
function renderLogin() {
  const knopUit = state.authBezig || state.authUit;
  return renderLoginPagina(`
      <div class="login-form" id="login-form">
        <div class="login-mobile-brand"><span class="brand-mark">${icon('pulse', 23)}</span><strong>EVENT AID</strong></div>
        <p class="eyebrow">WELKOM TERUG</p>
        <h2>Inloggen</h2>
        <p class="form-intro">Log in met je Microsoft-medewerkersaccount.</p>
        <p class="login-error" id="login-error" role="alert" ${state.loginError ? '' : 'hidden'}>${icon('alert', 16)}<span>${esc(state.loginError || '')}</span></p>
        <button class="login-button" type="button" data-action="login" ${knopUit ? 'disabled' : ''}>${state.authBezig ? 'Bezig met inloggen…' : `Inloggen met Microsoft ${icon('arrow', 18)}`}</button>
        <p class="login-help">Hulp nodig? Neem contact op met de coördinator.</p>
      </div>`);
}

function renderGeenToegang() {
  return renderLoginPagina(`
      <div class="login-form">
        <div class="login-mobile-brand"><span class="brand-mark">${icon('pulse', 23)}</span><strong>EVENT AID</strong></div>
        <p class="eyebrow">ACCOUNT ZONDER RECHTEN</p>
        <h2>Geen toegang</h2>
        <p class="form-intro">Je bent ingelogd als <strong>${esc(state.geenToegang.naam)}</strong>, maar dit account heeft geen EHBO-rechten. Neem contact op met de coördinator.</p>
        <button class="login-button" type="button" data-action="logout">${icon('logout', 18)} Uitloggen</button>
      </div>`);
}

// Gedeelde opmaak van het inlog- en het geen-toegangscherm: links het merkpaneel, rechts de inhoud.
function renderLoginPagina(inhoud) {
  return `
  <main class="login-page">
    <section class="login-brand-panel">
      <div class="login-brand">
        <span class="brand-mark">${icon('pulse', 25)}</span>
        <span><strong>EVENT AID</strong><small>EHBO &amp; beveiliging</small></span>
      </div>
      <div class="login-intro">
        <p class="login-eyebrow">OPERATIECENTRUM</p>
        <h1>Samen zorgen we voor een veilig evenement.</h1>
        <p>Bekijk noodmeldingen direct, stuur de juiste hulp en houd overzicht op het hele terrein.</p>
      </div>
      <div class="login-status">
        <span>${icon('shield', 20)}</span>
        <div><strong>Beveiligde werkomgeving</strong><small>Alleen toegankelijk voor geautoriseerde medewerkers</small></div>
      </div>
    </section>
    <section class="login-form-panel">${inhoud}
    </section>
  </main>`;
}

function renderShell(content) {
  const d = state.display;
  const classes = ['app-shell', `font-${d.fontSize}`, d.strongerText && 'text-strong', d.highContrast && 'high-contrast', d.spacious && 'spacious-ui', d.reduceMotion && 'reduced-motion'].filter(Boolean).join(' ');
  const nav = (view, iconName, label, badge = '') =>
    `<button class="${state.view === view ? 'active' : ''}" data-action="nav" data-view="${view}" data-focus="nav-${view}">${icon(iconName)}<span>${label}</span>${badge}</button>`;
  const syncText = state.syncError ? state.syncError : state.lastSync ? `Live · bijgewerkt ${clock(state.lastSync)}` : 'Verbinden…';

  return `
  <div class="${classes}">
    <header class="topbar">
      <button class="brand" data-action="nav" data-view="list" aria-label="Naar meldingenoverzicht">
        <span class="brand-mark">${icon('pulse', 24)}</span>
        <span><strong>EVENT AID</strong><small>EHBO &amp; beveiliging</small></span>
      </button>
      <div class="topbar-right">
        <div class="sync" aria-live="polite"><span ${state.syncError ? 'style="background:#e34c50;box-shadow:0 0 0 4px #e34c5020"' : ''}></span> ${syncText}</div>
        <div class="divider"></div>
        <button class="profile" data-action="nav" data-view="settings" aria-label="Instellingen openen">
          <span class="avatar">${esc(state.user.initialen)}</span>
          <span class="profile-copy"><strong>${esc(state.user.naam)}</strong><small>${esc(state.user.rol)}</small></span>
          <span class="profile-chevron">⌄</span>
        </button>
      </div>
    </header>
    <div class="workspace">
      <aside class="sidebar">
        <nav aria-label="Hoofdnavigatie">
          ${nav('list', 'list', 'Meldingen', `<b>${openCount()}</b>`)}
          ${nav('map', 'map', 'Kaart')}
          ${nav('accessibility', 'accessibility', 'Leesbaarheid')}
          ${nav('settings', 'settings', 'Instellingen')}
        </nav>
        <div class="sidebar-footer">
          <div class="service-state"><span></span><div><strong>${state.syncError === AUTH_ERROR ? AUTH_ERROR : state.syncError ? 'Geen verbinding met server' : 'Alle systemen actief'}</strong><small>Laatste controle ${state.lastSync ? clock(state.lastSync) : '–'}</small></div></div>
          <p>EVENT AID <span>v1.0</span></p>
        </div>
      </aside>
      <main id="main">${content}</main>
    </div>
  </div>`;
}

function renderList() {
  const filtered = sortNewestFirst(state.incidents).filter((i) => {
    const statusOk = state.statusFilter === 'ALLE' || i.status === state.statusFilter;
    const emergency = EMERGENCY_TYPES.includes(i.type);
    const typeOk = state.typeFilter === 'ALLE' || (state.typeFilter === 'NOOD' ? emergency : !emergency);
    return statusOk && typeOk;
  });

  const filterButtons = (group, options) => options.map(([value, label]) => {
    const active = state[group] === value;
    return `<button class="${active ? 'active' : ''}" aria-pressed="${active}" data-action="filter" data-group="${group}" data-value="${value}" data-focus="${group}-${value}">${label}</button>`;
  }).join('');

  const cards = filtered.map((i) => {
    const fresh = isNew(i);
    return `
    <button class="incident-card ${fresh ? 'is-new' : ''}" data-action="open" data-id="${esc(i.id)}">
      <span class="incident-stripe ${typeInfo(i.type).className}"></span>
      <div class="incident-main">
        <div class="incident-tags">${typeBadge(i.type)}${fresh ? '<span class="new-label">Nieuw</span>' : ''}</div>
        <strong class="incident-title">${esc(descriptionText(i))}</strong>
        <span class="incident-location">${icon('pin', 15)}${esc(locationText(i))}</span>
      </div>
      <div class="incident-time"><strong>${relativeTime(i.tijd)}</strong><span>#${esc(i.id)}</span></div>
      ${statusBadge(i.status)}
      <span class="card-arrow">${icon('arrow', 20)}</span>
    </button>`;
  }).join('');

  return `
  <section class="content list-view">
    ${pageHeading('LIVE OVERZICHT', 'Meldingen', 'Bekijk en behandel binnenkomende meldingen op het terrein.',
      `<div class="open-counter"><span>${openCount()}</span><div><strong>Open meldingen</strong><small>vragen om aandacht</small></div></div>`)}
    <div class="filters" role="group" aria-label="Meldingen filteren">
      <div class="filter-group"><span>Status</span>
        ${filterButtons('statusFilter', [['ALLE', 'Alle'], ['OPEN', 'Open'], ['IN_BEHANDELING', 'In behandeling'], ['AFGEHANDELD', 'Afgehandeld']])}
      </div>
      <div class="filter-divider"></div>
      <div class="filter-group"><span>Type</span>
        ${filterButtons('typeFilter', [['ALLE', 'Alle'], ['NOOD', 'Nood'], ['OVERIG', 'Overig']])}
      </div>
    </div>
    <div class="list-meta"><strong>${filtered.length} ${filtered.length === 1 ? 'melding' : 'meldingen'}</strong><span>Nieuwste eerst</span></div>
    <div class="incident-list">
      ${cards || '<div class="empty-state">Geen meldingen binnen deze filters.</div>'}
    </div>
  </section>`;
}

function renderDetail(i) {
  const actions = [
    i.status === 'OPEN' && `<button class="primary-action" data-action="status" data-id="${esc(i.id)}" data-status="IN_BEHANDELING">${icon('activity')}In behandeling nemen</button>`,
    i.status !== 'AFGEHANDELD' && `<button class="complete-action" data-action="status" data-id="${esc(i.id)}" data-status="AFGEHANDELD">${icon('check')}Afhandelen</button>`,
  ].filter(Boolean).join('');

  const location = hasLocation(i)
    ? festivalMap({ compact: true, focus: i })
    : `<div class="no-location"><span>${icon('pin', 24)}</span><strong>${i.zone ? 'Geen GPS-locatie gedeeld' : 'Geen locatie gedeeld'}</strong><p>De melder heeft geen GPS-locatie meegestuurd.</p></div>`;

  return `
  <section class="content detail-view">
    <button class="back-button" data-action="back" data-focus="back">${icon('back', 19)} Terug naar meldingen</button>
    <div class="detail-heading">
      <div>
        <div class="detail-labels">${typeBadge(i.type)}${statusBadge(i.status)}</div>
        <h1>${esc(descriptionText(i))}</h1>
        <div class="detail-time">${icon('clock', 17)}${fullDate(i.tijd)}<span>·</span>#${esc(i.id)}</div>
      </div>
      <div class="detail-actions">${actions}</div>
    </div>
    <div class="detail-grid">
      <div class="detail-column">
        <article class="panel description-panel"><p class="panel-kicker">BESCHRIJVING</p><p>${esc(descriptionText(i))}</p></article>
        <article class="panel reporter-panel">
          <p class="panel-kicker">MELDER</p>
          <div class="reporter">
            <span class="reporter-icon">${icon('user')}</span>
            <div><strong>${esc(i.melder || 'Anoniem')}</strong><small>${i.gebruiker_id ? `Gebruikers-ID · ${esc(i.gebruiker_id)}` : 'Geen gebruikersgegevens gedeeld'}</small></div>
          </div>
        </article>
        <div class="tip">${icon('alert', 20)}<p><strong>Veiligheid voorop</strong><br>Neem bij twijfel altijd contact op met de coördinator via de portofoon.</p></div>
      </div>
      <article class="panel location-panel">
        <div class="location-header">
          <div><p class="panel-kicker">LOCATIE</p><strong>${esc(locationText(i))}</strong></div>
          ${hasLocation(i) ? `<span>${Number(i.lat).toFixed(4)}, ${Number(i.lon).toFixed(4)}</span>` : ''}
        </div>
        ${location}
      </article>
    </div>
  </section>`;
}

function renderMap() {
  const active = sortNewestFirst(state.incidents).filter((i) => i.status !== 'AFGEHANDELD' && hasLocation(i));
  const items = active.map((i) => `
    <button data-action="open" data-id="${esc(i.id)}">
      ${typeBadge(i.type)}
      <strong>${esc(descriptionText(i))}</strong>
      <small>${relativeTime(i.tijd)} · ${esc(locationText(i))}</small>
    </button>`).join('');

  const drukteTekst = state.kaart.drukteSync ? `Live drukte per podium · ${clock(state.kaart.drukteSync)}` : 'Live drukte per podium';
  const drukteLegenda = Object.values(DRUKTE_STIJL)
    .map((d) => `<span><i style="background:${d.kleur}"></i>${d.label}</span>`).join('');
  const typesOpKaart = [...new Set(state.kaart.locaties.map((l) => l.type))];
  const voorzieningLegenda = typesOpKaart
    .map((type) => locatieStijl(type))
    .map((s) => `<span><em class="kaart-punt legend-punt" style="--kleur:${s.kleur}">${puntInhoud(s)}</em>${esc(s.label)}</span>`).join('');

  return `
  <section class="content map-view">
    <div class="page-heading map-heading">
      <div><p class="eyebrow">LIVE OVERZICHT</p><h1>Terreinkaart</h1><p>${active.length} actieve meldingen op het festivalterrein.</p></div>
      <label class="toggle"><span><strong>Drukte tonen</strong><small>${drukteTekst}</small></span>
        <input type="checkbox" data-toggle="crowd" ${state.crowd ? 'checked' : ''}><i></i></label>
    </div>
    <div class="map-layout">
      ${festivalMap({ incidents: active })}
      <aside class="map-list">
        <div class="map-list-heading"><strong>Actieve meldingen</strong><span>${active.length}</span></div>
        ${items}
        <div class="legend"><p>Kaartlegenda</p><span><i class="legend-medical"></i>Medisch</span><span><i class="legend-security"></i>Security</span><span><i class="legend-other"></i>Overig</span></div>
        <div class="legend"><p>Drukte</p>${drukteLegenda}</div>
        ${voorzieningLegenda ? `<div class="legend"><p>Voorzieningen</p>${voorzieningLegenda}</div>` : ''}
      </aside>
    </div>
  </section>`;
}

/* ---------- Festivalkaart (zelfde afbeelding en omrekening als de app, zie kaart.js) ---------- */

const ZOOM_STAPPEN = [1, 1.5, 2, 3];
const SCHAAL_METER = 100;
const PODIUM_AFSTAND = 14; // kaartpixels: voorzieningen dichterbij een podium worden in de weergave opzij gezet

const posStyle = (pos) => `left:${pos.left.toFixed(3)}%;top:${pos.top.toFixed(3)}%`;

function zoneVanPodium(podium) {
  return state.kaart.drukte.find((z) => String(z.naam).toUpperCase() === String(podium.naam).toUpperCase()) || null;
}

function isGekozen(soort, id) {
  return state.kaartInfo?.soort === soort && state.kaartInfo.id === id;
}

// Pictogram uit de app, of een letter als er geen passend pictogram is.
function puntInhoud(stijl) {
  return stijl.picto ? `<img src="img/picto/${stijl.picto}.png" alt="" draggable="false">` : `<b>${esc(stijl.letter || '?')}</b>`;
}

// Podium = klikbaar zone-vierkant (zelfde middelpunt en oppervlak als de zone, zie zoneNaarVierkant).
// Geen marker in het midden, zodat de stagenaam op de kaart leesbaar blijft.
const PODIUM_VAK_ZONDER_ZONE = 56; // kaartpixels, als er (nog) geen zone bekend is

function podiumVak(podium, zone) {
  const vierkant = zone ? zoneNaarVierkant(zone) : null;
  if (vierkant) return vierkant;
  const midden = latLonNaarKaart(Number(podium.lat), Number(podium.lon));
  const zijde = PODIUM_VAK_ZONDER_ZONE;
  return { x: midden.x - zijde / 2, y: midden.y - zijde / 2, zijde };
}

function podiumMarkers() {
  const vakken = [];
  const labels = [];
  state.kaart.podia.forEach((p) => {
    if (!kaartPositie(p.lat, p.lon)) return;
    const zone = zoneVanPodium(p);
    const vak = podiumVak(p, zone);
    const metData = zone && zone.tijd != null;
    const drukte = metData ? drukteStijl(zone.niveau) : null;

    const classes = ['kaart-podium', state.crowd && (metData ? 'met-drukte' : 'geen-data'), isGekozen('podium', p.id) && 'is-selected'].filter(Boolean).join(' ');
    const style = [
      `left:${((vak.x / KAART.W) * 100).toFixed(3)}%`,
      `top:${((vak.y / KAART.H) * 100).toFixed(3)}%`,
      `width:${((vak.zijde / KAART.W) * 100).toFixed(3)}%`,
      `height:${((vak.zijde / KAART.H) * 100).toFixed(3)}%`,
      drukte && `--kleur:${drukte.kleur}`,
    ].filter(Boolean).join(';');
    const aria = `Podium ${p.naam}${metData ? `: ${drukte.label}, ${zone.percentage}%` : ': geen drukte-gegevens'}`;
    vakken.push(`<button class="${classes}" style="${style}" data-action="map-info" data-soort="podium" data-id="${esc(p.id)}" aria-label="${esc(aria)}"></button>`);

    // Percentage-label in een eigen laag boven de voorzieningen, net buiten de rechterbovenhoek.
    if (state.crowd) {
      const hoek = `left:${(((vak.x + vak.zijde) / KAART.W) * 100).toFixed(3)}%;top:${((vak.y / KAART.H) * 100).toFixed(3)}%`;
      labels.push(`<span class="podium-label ${metData ? '' : 'geen-data'}" style="${hoek}${drukte ? `;--kleur:${drukte.kleur}` : ''}" aria-hidden="true">${metData ? `${esc(zone.percentage)}%` : '–'}</span>`);
    }
  });
  return vakken.join('') + labels.join('');
}

function locatieMarkers() {
  const zichtbaar = state.kaart.locaties
    .map((l) => ({ l, pos: kaartPositie(l.lat, l.lon) }))
    .filter((v) => v.pos);

  // Voorzieningen op exact dezelfde plek iets uit elkaar zetten (alleen weergave, in schermpixels).
  const groepen = new Map();
  zichtbaar.forEach((v) => {
    const sleutel = `${v.pos.left.toFixed(2)},${v.pos.top.toFixed(2)}`;
    groepen.set(sleutel, [...(groepen.get(sleutel) || []), v]);
  });

  // Podiumposities in kaartpixels, om voorzieningen die eronder vallen opzij te zetten.
  const podia = state.kaart.podia
    .filter((p) => p.lat != null && p.lon != null)
    .map((p) => latLonNaarKaart(Number(p.lat), Number(p.lon)));

  return [...groepen.values()].flatMap((groep) => groep.map((v, index) => {
    const { l, pos } = v;
    const stijl = locatieStijl(l.type);
    let dx = 0;
    let dy = 0;
    if (groep.length > 1) {
      const hoek = (index / groep.length) * 2 * Math.PI;
      dx += Math.cos(hoek) * 0.6;
      dy += Math.sin(hoek) * 0.6;
    }
    const punt = latLonNaarKaart(Number(l.lat), Number(l.lon));
    const podium = podia.find((p) => Math.hypot(punt.x - p.x, punt.y - p.y) < PODIUM_AFSTAND);
    if (podium) {
      const afstand = Math.hypot(punt.x - podium.x, punt.y - podium.y);
      const [rx, ry] = afstand > 0.5 ? [(punt.x - podium.x) / afstand, (punt.y - podium.y) / afstand] : [0, -1];
      dx += rx * 1.3;
      dy += ry * 1.3;
    }
    const uitwijk = dx || dy ? `;--dx:${dx.toFixed(2)};--dy:${dy.toFixed(2)}` : '';
    return `<button class="kaart-punt ${isGekozen('locatie', l.id) ? 'is-selected' : ''}" style="${posStyle(pos)};--kleur:${stijl.kleur}${uitwijk}"
      data-action="map-info" data-soort="locatie" data-id="${esc(l.id)}" aria-label="${esc(`${stijl.label}: ${l.naam}`)}">${puntInhoud(stijl)}</button>`;
  })).join('');
}

function meldingMarkers(incidents) {
  return incidents.map((i) => {
    const pos = kaartPositie(i.lat, i.lon);
    if (!pos) return '';
    const classes = ['map-pin', typeInfo(i.type).className, i.status === 'OPEN' && 'is-open', isGekozen('melding', i.id) && 'is-selected'].filter(Boolean).join(' ');
    return `<button class="${classes}" style="${posStyle(pos)}" data-action="map-info" data-soort="melding" data-id="${esc(i.id)}"
      aria-label="${esc(`${typeInfo(i.type).label}: ${descriptionText(i)}`)}">${icon('pin', 16)}</button>`;
  }).join('');
}

function kaartInfoVenster(incidents) {
  const info = state.kaartInfo;
  if (!info) return '';
  let item, pos, inhoud;

  if (info.soort === 'podium') {
    item = state.kaart.podia.find((p) => p.id === info.id);
    if (!item) return '';
    const zone = zoneVanPodium(item);
    const d = zone ? drukteStijl(zone.niveau) : null;
    inhoud = `
      <p class="map-info-kicker">PODIUM</p>
      <strong>${esc(item.naam)}</strong>
      ${zone ? `
        <span class="drukte-chip" style="--kleur:${d.kleur}">${esc(d.label)}</span>
        <p>${esc(zone.percentage)}% · ${esc(zone.aantal)} van ${esc(zone.capaciteit)} personen</p>
        <small>Trend: ${esc(TREND_LABEL[zone.trend] || zone.trend || 'onbekend')}${zone.tijd ? ` · geteld ${clock(zone.tijd)}` : ''}</small>`
      : '<p>Geen drukte-gegevens voor dit podium.</p>'}`;
  } else if (info.soort === 'locatie') {
    item = state.kaart.locaties.find((l) => l.id === info.id);
    if (!item) return '';
    inhoud = `
      <p class="map-info-kicker">${esc(locatieStijl(item.type).label.toUpperCase())}</p>
      <strong>${esc(item.naam)}</strong>
      ${item.omschrijving ? `<p>${esc(item.omschrijving)}</p>` : ''}`;
  } else {
    item = incidents.find((i) => i.id === info.id);
    if (!item) return '';
    inhoud = `
      <div class="map-info-badges">${typeBadge(item.type)}${statusBadge(item.status)}</div>
      <strong>${esc(descriptionText(item))}</strong>
      <small>${relativeTime(item.tijd)} · ${esc(locationText(item))}</small>
      <button class="map-info-open" data-action="open" data-id="${esc(item.id)}">Melding openen ${icon('arrow', 15)}</button>`;
  }

  pos = kaartPositie(item.lat, item.lon);
  if (!pos) return '';
  const left = Math.min(86, Math.max(14, pos.left));
  return `
    <div class="map-info ${pos.top < 30 ? 'onder' : ''}" style="left:${left.toFixed(3)}%;top:${pos.top.toFixed(3)}%" role="dialog" aria-label="Informatie">
      <button class="map-info-close" data-action="map-info-close" aria-label="Sluiten">×</button>
      ${inhoud}
    </div>`;
}

function festivalMap({ incidents = [], compact = false, focus = null } = {}) {
  const zoom = compact ? 1 : state.kaartZoom;
  const schaalBreedte = (SCHAAL_METER / KAART.METER_PER_PIXEL / KAART.W) * 100;
  let lagen;

  if (compact) {
    const pos = focus ? kaartPositie(focus.lat, focus.lon) : null;
    lagen = pos
      ? `<span class="map-pin pin-focus ${typeInfo(focus.type).className}" style="${posStyle(pos)}" role="img" aria-label="Locatie van de melding">${icon('pin', 18)}</span>`
      : '<p class="map-notice">Deze locatie valt buiten de festivalkaart.</p>';
  } else {
    lagen = `${locatieMarkers()}${podiumMarkers()}${meldingMarkers(incidents)}${kaartInfoVenster(incidents)}`;
  }

  const melding = !compact && state.kaart.fout ? `<p class="map-notice">${esc(state.kaart.fout)}</p>` : '';
  const zoomIndex = ZOOM_STAPPEN.indexOf(zoom);

  return `
  <div class="festival-map ${compact ? 'compact' : ''}">
    <div class="site-map-scroll">
      <div class="site-map zoom-${String(zoom).replace('.', '-')}" style="width:${zoom * 100}%">
        <img src="${KAART.AFBEELDING}" alt="Plattegrond van het festivalterrein" ${compact ? '' : 'data-action="map-info-close"'} draggable="false">
        ${lagen}
        <div class="map-scale" style="width:${schaalBreedte.toFixed(2)}%">${SCHAAL_METER} m</div>
      </div>
    </div>
    ${melding}
    ${compact ? '' : `<div class="map-controls">
      <button data-action="zoom" data-richting="in" aria-label="Inzoomen" ${zoomIndex >= ZOOM_STAPPEN.length - 1 ? 'disabled' : ''}>+</button>
      <button data-action="zoom" data-richting="uit" aria-label="Uitzoomen" ${zoomIndex <= 0 ? 'disabled' : ''}>−</button>
    </div>`}
  </div>`;
}

function renderAccessibility() {
  const d = state.display;
  const sizes = [['standard', 'Standaard'], ['large', 'Groot'], ['extra-large', 'Extra groot']].map(([value, label]) => `
    <button class="${d.fontSize === value ? 'active' : ''}" aria-pressed="${d.fontSize === value}" data-action="font-size" data-value="${value}" data-focus="size-${value}">
      <span class="size-sample sample-${value}">Aa</span><strong>${label}</strong>
      <i ${d.fontSize === value ? '' : 'hidden'}>${icon('check', 13)}</i>
    </button>`).join('');

  return `
  <section class="content accessibility-view">
    ${pageHeading('PERSOONLIJKE WEERGAVE', 'Leesbaarheid', 'Pas het dashboard aan voor prettig en snel gebruik.',
      '<button class="reset-display" data-action="reset-display" data-focus="reset-display">Standaard herstellen</button>')}
    <div class="accessibility-layout">
      <div class="accessibility-options">
        <article class="settings-card">
          <div class="settings-card-heading"><span><span class="text-size-icon">Aa</span></span><div><h2>Tekstgrootte</h2><p>Vergroot alle informatie zonder functies te verbergen.</p></div></div>
          <div class="size-options" role="group" aria-label="Tekstgrootte">${sizes}</div>
        </article>
        <article class="settings-card">
          <div class="settings-card-heading"><span>${icon('eye')}</span><div><h2>Duidelijkheid en contrast</h2><p>Maak tekst, randen en bediening makkelijker te onderscheiden.</p></div></div>
          ${settingRow('display.strongerText', 'Stevigere tekst', 'Gebruik een hoger lettergewicht voor labels en beschrijvingen.', d.strongerText)}
          ${settingRow('display.highContrast', 'Hoog contrast', 'Maak tekst donkerder en randen duidelijker zichtbaar.', d.highContrast)}
        </article>
        <article class="settings-card">
          <div class="settings-card-heading"><span>${icon('layout')}</span><div><h2>Bediening en beweging</h2><p>Vergroot klikvlakken of verminder visuele beweging.</p></div></div>
          ${settingRow('display.spacious', 'Ruimere bediening', 'Meer ruimte tussen regels en grotere knoppen voor touchgebruik.', d.spacious)}
          ${settingRow('display.reduceMotion', 'Minder animatie', 'Schakel knipperende meldingen en bewegingseffecten uit.', d.reduceMotion)}
        </article>
      </div>
      <aside class="readability-preview">
        <p class="panel-kicker">LIVE VOORBEELD</p>
        <h2>Zo ziet een melding eruit</h2>
        <div class="preview-incident">${typeBadge('MEDICAL')}<strong>Bezoeker heeft medische hulp nodig</strong><p>Hoofdpodium · vak B</p>${statusBadge('OPEN')}</div>
        <div class="preview-tip">${icon('eye', 18)}<span>Wijzigingen zijn direct zichtbaar in het hele dashboard.</span></div>
      </aside>
    </div>
  </section>`;
}

function renderSettings() {
  const s = state.settings;
  return `
  <section class="content settings-view">
    ${pageHeading('PERSOONLIJKE VOORKEUREN', 'Instellingen', 'Beheer meldingen en je actieve werksessie.')}
    <div class="settings-layout">
      <div class="settings-main">
        <article class="settings-card">
          <div class="settings-card-heading"><span>${icon('volume')}</span><div><h2>Meldingen</h2><p>Bepaal hoe nieuwe meldingen je aandacht krijgen.</p></div></div>
          ${settingRow('settings.sound', 'Geluid bij noodmeldingen', 'Speel een signaal af bij nieuwe medische en securitymeldingen.', s.sound)}
          ${settingRow('settings.desktopNotices', 'Desktopmeldingen', 'Toon een melding buiten het actieve browservenster.', s.desktopNotices)}
        </article>
        <article class="settings-card">
          <div class="settings-card-heading"><span>${icon('refresh')}</span><div><h2>Synchronisatie</h2><p>Instellingen voor het ophalen van nieuwe data.</p></div></div>
          ${settingRow('settings.autoRefresh', 'Automatisch verversen', `Vraag elke ${REFRESH_MS / 1000} seconden de nieuwste meldingen op.`, s.autoRefresh)}
          <div class="setting-info"><span>Verversingsinterval</span><strong>${s.autoRefresh ? `${REFRESH_MS / 1000} seconden` : 'Uitgeschakeld'}</strong></div>
        </article>
      </div>
      <aside class="account-card">
        <div class="account-avatar">${esc(state.user.initialen)}</div>
        <h2>${esc(state.user.naam)}</h2>
        <p>${esc(state.user.rol)}</p>
        <div class="account-details">
          <span><small>Medewerker-ID</small><strong>${esc(state.user.medewerker_id || 'EVT-0241')}</strong></span>
          <span><small>Actieve dienst</small><strong>${esc(state.user.dienst || '14:00 – 22:00')}</strong></span>
          <span><small>Team</small><strong>${esc(state.user.team || 'Central control')}</strong></span>
        </div>
        <button class="logout-button" data-action="logout">${icon('logout', 18)}Veilig uitloggen</button>
      </aside>
    </div>
  </section>`;
}

/* ---------- Render ---------- */

function render() {
  // Focus bewaren over re-renders heen (belangrijk voor toetsenbordgebruik).
  const focusKey = document.activeElement?.dataset?.focus || document.activeElement?.dataset?.setting;

  if (state.geenToegang) {
    root.innerHTML = renderGeenToegang();
    return;
  }
  if (!state.user) {
    root.innerHTML = renderLogin();
    return;
  }

  const selected = state.incidents.find((i) => i.id === state.selectedId);
  let content;
  if (selected) content = renderDetail(selected);
  else if (state.view === 'map') content = renderMap();
  else if (state.view === 'accessibility') content = renderAccessibility();
  else if (state.view === 'settings') content = renderSettings();
  else content = renderList();

  // Kaart: het midden van het zichtbare deel bewaren, zodat verversen en zoomen niet terugspringen.
  const scroller = root.querySelector('.map-view .site-map-scroll');
  const midden = scroller && scroller.scrollWidth
    ? { x: (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth, y: (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight }
    : null;

  root.innerHTML = renderShell(content);
  document.title = `${openCount() ? `(${openCount()}) ` : ''}EHBO Meldingen · Event Aid`;

  const nieuweScroller = root.querySelector('.map-view .site-map-scroll');
  if (midden && nieuweScroller) {
    nieuweScroller.scrollLeft = midden.x * nieuweScroller.scrollWidth - nieuweScroller.clientWidth / 2;
    nieuweScroller.scrollTop = midden.y * nieuweScroller.scrollHeight - nieuweScroller.clientHeight / 2;
  }

  if (focusKey) {
    root.querySelector(`[data-focus="${focusKey}"], [data-setting="${focusKey}"]`)?.focus();
  }
}

/* ---------- Data & live verversen ---------- */

async function refresh({ notify = true } = {}) {
  try {
    const previousIds = new Set(state.incidents.map((i) => i.id));
    const incidents = await Api.getIncidents();
    const arrived = incidents.filter((i) => !previousIds.has(i.id));
    state.incidents = incidents;
    state.lastSync = new Date();
    state.syncError = null;
    if (notify && previousIds.size) alertNewIncidents(arrived);
  } catch (error) {
    console.error(error);
    state.syncError = error.status === 401 ? AUTH_ERROR : SYNC_ERROR;
  }
  render();
}

// Podia en voorzieningen veranderen niet tijdens het festival: één keer laden.
let kaartBasisBezig = false;
async function laadKaartBasis() {
  if (state.kaart.basisGeladen || kaartBasisBezig) return;
  kaartBasisBezig = true;
  try {
    const [podia, locaties] = await Promise.all([Api.getPodia(), Api.getLocaties()]);
    state.kaart.podia = Array.isArray(podia) ? podia : [];
    state.kaart.locaties = Array.isArray(locaties) ? locaties : [];
    state.kaart.basisGeladen = true;
    state.kaart.fout = null;
  } catch (error) {
    console.error(error);
    state.kaart.fout = error.status === 401 ? AUTH_ERROR : KAART_FOUT;
  } finally {
    kaartBasisBezig = false;
  }
  render();
}

// Drukte alleen ophalen als de kaart in beeld is.
let drukteBezig = false;
async function verversDrukte() {
  if (!state.user || state.view !== 'map' || state.selectedId != null || drukteBezig) return;
  drukteBezig = true;
  try {
    const drukte = await Api.getDrukte();
    state.kaart.drukte = Array.isArray(drukte) ? drukte : [];
    state.kaart.drukteSync = new Date();
    if (state.kaart.basisGeladen) state.kaart.fout = null;
  } catch (error) {
    console.error(error);
    state.kaart.fout = error.status === 401 ? AUTH_ERROR : KAART_FOUT;
  } finally {
    drukteBezig = false;
  }
  render();
}

function kaartOpenen() {
  laadKaartBasis();
  const verouderd = !state.kaart.drukteSync || Date.now() - state.kaart.drukteSync.getTime() >= DRUKTE_MS;
  if (verouderd) verversDrukte();
}

function startAutoRefresh() {
  stopAutoRefresh();
  if (state.settings.autoRefresh) {
    refreshTimer = setInterval(refresh, REFRESH_MS);
    drukteTimer = setInterval(verversDrukte, DRUKTE_MS);
  }
}
function stopAutoRefresh() {
  clearInterval(refreshTimer);
  clearInterval(drukteTimer);
  refreshTimer = null;
  drukteTimer = null;
}

function alertNewIncidents(arrived) {
  const emergencies = arrived.filter((i) => EMERGENCY_TYPES.includes(i.type));
  if (!emergencies.length) return;
  if (state.settings.sound) playAlertSound();
  if (state.settings.desktopNotices && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
    emergencies.forEach((i) => new Notification(`${typeInfo(i.type).label}: ${descriptionText(i)}`, { body: locationText(i), tag: String(i.id) }));
  }
}

function playAlertSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.22);
    });
  } catch { /* geen audio beschikbaar */ }
}

/* ---------- Events ---------- */

root.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const { action } = el.dataset;

  switch (action) {
    case 'nav':
      state.view = el.dataset.view;
      state.selectedId = null;
      state.kaartInfo = null;
      break;
    case 'filter':
      state[el.dataset.group] = el.dataset.value;
      break;
    case 'open':
      state.selectedId = Number(el.dataset.id);
      state.kaartInfo = null;
      window.scrollTo(0, 0);
      break;
    case 'back':
      state.selectedId = null;
      break;
    case 'map-info': {
      const keuze = { soort: el.dataset.soort, id: Number(el.dataset.id) };
      state.kaartInfo = isGekozen(keuze.soort, keuze.id) ? null : keuze;
      break;
    }
    case 'map-info-close':
      if (!state.kaartInfo) return;
      state.kaartInfo = null;
      break;
    case 'zoom': {
      const index = ZOOM_STAPPEN.indexOf(state.kaartZoom);
      const nieuw = index + (el.dataset.richting === 'in' ? 1 : -1);
      if (nieuw < 0 || nieuw >= ZOOM_STAPPEN.length) return;
      state.kaartZoom = ZOOM_STAPPEN[nieuw];
      break;
    }
    case 'status': {
      el.disabled = true;
      try {
        const updated = await Api.updateStatus(Number(el.dataset.id), el.dataset.status);
        state.incidents = state.incidents.map((i) => (i.id === updated.id ? { ...i, ...updated } : i));
      } catch (error) {
        console.error(error);
        alert(error.status === 401 ? AUTH_ERROR : 'De status kon niet worden opgeslagen. Probeer het opnieuw.');
      }
      break;
    }
    case 'font-size':
      state.display.fontSize = el.dataset.value;
      save('ehbo.display', state.display);
      break;
    case 'reset-display':
      state.display = { ...DEFAULT_DISPLAY };
      save('ehbo.display', state.display);
      break;
    case 'login':
      return inloggen();
    case 'logout':
      stopAutoRefresh();
      if (Auth.mode === 'msal') {
        // Microsoft logt uit en stuurt terug naar de inlogpagina.
        try { await Auth.logout(); } catch (error) { console.error(error); window.location.assign(window.location.origin + '/'); }
        return;
      }
      await Auth.logout();
      state.user = null;
      state.geenToegang = null;
      state.selectedId = null;
      state.view = 'list';
      state.kaartInfo = null;
      state.kaartZoom = 1;
      break;
    default:
      return;
  }
  render();
  if (state.user && state.view === 'map' && state.selectedId == null) kaartOpenen();
});

root.addEventListener('change', (event) => {
  const input = event.target;

  if (input.dataset.toggle === 'crowd') {
    state.crowd = input.checked;
    return render();
  }

  if (input.dataset.setting) {
    const [group, key] = input.dataset.setting.split('.');
    state[group][key] = input.checked;
    save(`ehbo.${group}`, state[group]);

    if (group === 'settings' && key === 'autoRefresh') startAutoRefresh();
    if (group === 'settings' && key === 'desktopNotices' && input.checked && 'Notification' in window) {
      Notification.requestPermission();
    }
    render();
  }
});

/* ---------- Inloggen ---------- */

const NIET_BESCHIKBAAR = 'Inloggen is nu niet beschikbaar.';

// Na inloggen (of bij verversen met een bestaande sessie): rol controleren en het dashboard starten.
async function naInloggen(user) {
  if (!user) return render();
  if (!user.heeftRol) {
    state.geenToegang = user;
    return render();
  }
  state.user = user;
  await refresh({ notify: false });
  startAutoRefresh();
}

async function inloggen() {
  if (state.authUit || state.authBezig) return;
  state.loginError = null;
  state.authBezig = true;
  render();
  try {
    const user = await Auth.login();
    if (Auth.mode === 'msal') return; // de pagina gaat naar Microsoft en komt via start() terug
    state.authBezig = false;
    await naInloggen(user);
  } catch (error) {
    console.error(error);
    state.authBezig = false;
    state.loginError = 'Inloggen is mislukt. Probeer het opnieuw.';
    render();
  }
}

async function start() {
  if (state.authUit) {
    state.authBezig = false;
    state.loginError = NIET_BESCHIKBAAR;
    return render();
  }
  render(); // inlogscherm met "Bezig met inloggen…"
  let user = null;
  try {
    user = await Auth.init();
  } catch (error) {
    console.error(error);
    // MSAL kon niet starten: niemand doorlaten. Een mislukte of afgebroken login mag opnieuw.
    if (error?.nietBeschikbaar) state.authUit = true;
    state.loginError = state.authUit ? NIET_BESCHIKBAAR : 'Inloggen is mislukt. Probeer het opnieuw.';
  }
  state.authBezig = false;
  await naInloggen(user);
}

// Relatieve tijden ("2 min geleden") ook bijwerken als verversen uit staat.
setInterval(() => { if (state.user && !state.settings.autoRefresh) render(); }, 60000);

start();
