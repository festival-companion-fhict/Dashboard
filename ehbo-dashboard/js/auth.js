/* ------------------------------------------------------------------
   Inloggen met Microsoft Entra via MSAL.js (js/vendor/msal-browser.min.js)
   Instellingen: AUTH_CONFIG in js/config.js (zie js/config.example.js).

   Drie standen:
     'msal' : config.js met AUTH_CONFIG en MSAL geladen -> echte login.
     'mock' : geen config.js (API_CONFIG ontbreekt) -> demo-login met voorbeelddata.
     'uit'  : config.js is er wel, maar AUTH_CONFIG of MSAL ontbreekt -> niemand komt erin.

   Flow: knop -> loginRedirect naar Microsoft -> terug op deze pagina ->
   handleRedirectPromise leest het ID-token -> rol 'ehbo' in claim "roles"?
   De sessie staat in sessionStorage: verversen houdt je ingelogd.
------------------------------------------------------------------ */
const Auth = (() => {
  const ROL = 'ehbo';

  const mode = (() => {
    if (typeof API_CONFIG === 'undefined') return 'mock';
    if (typeof AUTH_CONFIG === 'undefined' || !AUTH_CONFIG.CLIENT_ID || !AUTH_CONFIG.TENANT_ID) return 'uit';
    if (typeof msal === 'undefined') return 'uit';
    return 'msal';
  })();

  if (mode === 'mock') console.warn('Geen config.js: demo-login met voorbeelddata.');
  if (mode === 'uit') console.error('Inloggen niet beschikbaar: AUTH_CONFIG in js/config.js of MSAL (js/vendor/msal-browser.min.js) ontbreekt.');

  const loginRequest = { scopes: ['openid', 'profile'] };
  let client = null;

  function initialen(naam) {
    return String(naam || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  }

  function naarGebruiker(account) {
    const claims = account.idTokenClaims || {};
    const naam = account.name || claims.name || account.username;
    const rollen = Array.isArray(claims.roles) ? claims.roles : [];
    return {
      naam,
      initialen: initialen(naam),
      rol: 'EHBO',
      email: account.username || '',
      heeftRol: rollen.includes(ROL),
    };
  }

  return {
    mode,

    // Bij het laden: verwerkt een terugkeer van Microsoft en geeft de ingelogde gebruiker of null.
    async init() {
      if (mode !== 'msal') return null;
      const adres = window.location.origin + '/';
      try {
        client = new msal.PublicClientApplication({
          auth: {
            clientId: AUTH_CONFIG.CLIENT_ID,
            authority: `https://login.microsoftonline.com/${AUTH_CONFIG.TENANT_ID}`,
            redirectUri: adres,
            postLogoutRedirectUri: adres,
          },
          cache: { cacheLocation: 'sessionStorage' },
        });
        await client.initialize();
      } catch (error) {
        client = null;
        error.nietBeschikbaar = true; // MSAL kan niet starten: inloggen is niet mogelijk
        throw error;
      }

      // Een mislukte of afgebroken login (bijv. annuleren bij Microsoft) geeft hier een fout: opnieuw proberen mag.
      const resultaat = await client.handleRedirectPromise();
      const account = resultaat?.account || client.getActiveAccount() || client.getAllAccounts()[0];
      if (!account) return null;
      client.setActiveAccount(account);
      return naarGebruiker(account);
    },

    async login() {
      if (mode === 'mock') {
        const user = await Api.login();
        return { ...user, initialen: user.initialen || initialen(user.naam), heeftRol: true };
      }
      if (mode !== 'msal' || !client) throw new Error('Inloggen niet beschikbaar');
      await client.loginRedirect(loginRequest); // de pagina gaat hierna naar Microsoft
      return null;
    },

    async logout() {
      if (mode === 'mock') { Api.logout(); return; }
      if (!client) return;
      await client.logoutRedirect({ account: client.getActiveAccount() });
    },
  };
})();
