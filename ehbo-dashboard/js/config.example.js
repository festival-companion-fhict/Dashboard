/* ------------------------------------------------------------------
   Voorbeeldconfiguratie
   Kopieer dit bestand naar js/config.js en vul API_BASE en API_KEY in.
   js/config.js staat in .gitignore: de echte key komt nooit in git.
   USE_MOCK: true gebruikt de voorbeelddata uit data.js (geen API nodig).
------------------------------------------------------------------ */
const API_CONFIG = {
  USE_MOCK: false,
  API_BASE: 'https://...azurewebsites.net/api',
  API_KEY: '',
};

/* Inloggen met Microsoft Entra (MSAL). Dit zijn geen geheimen.
   De redirect-URI hoeft hier niet: dat is automatisch het huidige adres
   (http://localhost:4321/ lokaal, de static website online). */
const AUTH_CONFIG = {
  CLIENT_ID: '18a2d093-bf40-47d3-a629-51743a9587bb',
  TENANT_ID: '956f8f0b-53ef-46dd-9124-44e3c4f32c48',
};
