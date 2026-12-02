/* ------------------------------------------------------------------
   API-laag
   Instellingen staan in js/config.js (zie js/config.example.js).
   Endpoints:
     GET   {API_BASE}/meldingen             -> [ melding, ... ] (nieuwste eerst)
     PATCH {API_BASE}/meldingen/{id}        body: { status }  -> melding
     GET   {API_BASE}/podia                 -> [ { id, naam, lat, lon }, ... ]
     GET   {API_BASE}/locaties              -> [ { id, naam, type, lat, lon, omschrijving }, ... ]
     GET   {API_BASE}/drukte                -> [ { zone_id, naam, niveau, percentage, ... }, ... ]
   Elke aanroep stuurt de header x-functions-key mee. Zonder geldige key: 401.
   Een melding: id, gebruiker_id, type, beschrijving, lat, lon, tijd (UTC), status, melder, zone
------------------------------------------------------------------ */
const CONFIG = (() => {
  if (typeof API_CONFIG !== 'undefined') return API_CONFIG;
  console.warn('js/config.js ontbreekt: het dashboard draait met voorbeelddata. Maak config.js aan op basis van config.example.js.');
  return { USE_MOCK: true, API_BASE: '', API_KEY: '' };
})();

const Api = (() => {
  let mockStore = MOCK_INCIDENTS.map((m) => ({ ...m }));

  async function request(path, options = {}) {
    const response = await fetch(CONFIG.API_BASE + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-functions-key': CONFIG.API_KEY || '',
        ...(options.headers || {}),
      },
    });
    if (!response.ok) {
      const error = new Error(`API-fout ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  return {
    // Tijdelijke login in de browser (geen netwerkverzoek). Echte login volgt via Static Web Apps.
    async login() {
      return { naam: 'Mees Jansen', rol: 'Coördinator', initialen: 'MJ' };
    },

    logout() {},

    async getIncidents() {
      if (CONFIG.USE_MOCK) return mockStore.map((m) => ({ ...m }));
      return request('/meldingen');
    },

    async updateStatus(id, status) {
      if (CONFIG.USE_MOCK) {
        mockStore = mockStore.map((m) => (m.id === id ? { ...m, status } : m));
        return { ...mockStore.find((m) => m.id === id) };
      }
      return request(`/meldingen/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    },

    async getPodia() {
      if (CONFIG.USE_MOCK) return MOCK_PODIA.map((p) => ({ ...p }));
      return request('/podia');
    },

    async getLocaties() {
      if (CONFIG.USE_MOCK) return MOCK_LOCATIES.map((l) => ({ ...l }));
      return request('/locaties');
    },

    async getDrukte() {
      if (CONFIG.USE_MOCK) return MOCK_DRUKTE.map((z) => ({ ...z, tijd: new Date().toISOString() }));
      return request('/drukte');
    },
  };
})();
