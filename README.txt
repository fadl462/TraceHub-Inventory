TRACEHUB — GOOGLE MAPS ASSET LOCATION UPDATE

This is a targeted update package. Copy the included files into the matching paths
in your TraceHub-Inventory-cloudflare-deployment repository, replacing the existing
files where paths match.

Included changes:
- Asset registration now has an asset-specific Google Places search field.
- Selecting a Google suggestion places a marker on the map and captures GPS latitude
  and longitude.
- The optional managed checkpoint selector remains available for warehouse/branch
  workflows; it is no longer the primary asset location entry.
- Asset creation API validates and persists gpsLat/gpsLng into existing D1 columns.
- Asset detail displays the saved Google Map location.
- Frontend .env.example documents the required VITE_GOOGLE_MAPS_API_KEY variable.
- GOOGLE-MAPS-SETUP.md explains Google Cloud and Cloudflare Pages configuration.

IMPORTANT — REQUIRED BEFORE THE GOOGLE AUTOCOMPLETE WILL WORK:
Configure VITE_GOOGLE_MAPS_API_KEY in the Cloudflare Pages build environment.
Enable Maps JavaScript API and Places API (New), enable billing, restrict the key by HTTP
referrer and API, then rebuild/redeploy the Pages frontend.

No D1 migration is included because gpsLat and gpsLng already exist in the initial
assets table schema.

Validation:
- cloudflare/src/routes/assets.js passed `node --check`.
- A full frontend production build was not completed in this environment because
  `npm ci` timed out. Run the normal GitHub CI build after applying these files.
