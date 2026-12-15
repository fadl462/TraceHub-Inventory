# Google Maps location intelligence

TraceHub's asset registration form uses Google's current Place Autocomplete widget (`PlaceAutocompleteElement`) to find a business,
landmark or street address, then displays the selected place on a Google Map and stores
its GPS coordinates on the asset record.

## Configure the Google Maps key

1. In Google Cloud Console, select or create the project used by TraceHub.
2. Enable **Maps JavaScript API** and **Places API (New)**.
3. Ensure billing is enabled for the Google Cloud project.
4. Create an API key and restrict it to the website referrers that serve TraceHub.
   Include the staging hostname `https://cloudflare-deployment.tracehub-inventory.pages.dev/*`
   and the production hostname `https://tracehub-inventory.pages.dev/*` (plus any custom
   domain used by the organisation).
5. Restrict the key to the **Maps JavaScript API** and **Places API**.
6. In Cloudflare Pages, open the TraceHub Pages project settings and add the build
   environment variable `VITE_GOOGLE_MAPS_API_KEY` with the restricted key. Add it to
   both Preview and Production environments as applicable.
7. Trigger a new Pages deployment. Vite embeds `VITE_` variables at build time, so
   changing the variable alone does not update an already-built deployment.

The key is necessarily visible in the browser because the Maps JavaScript SDK runs
client-side. Protect it with HTTP-referrer and API restrictions; do not use an
unrestricted server key.

## Data stored

The selected formatted address is saved in `assets.freeTextLocation`. Coordinates are
saved in the existing `assets.gpsLat` and `assets.gpsLng` columns. No schema migration
is required because those GPS columns already exist in the initial D1 schema.

The existing managed `currentLocationId` remains optional for organisations that use
registered warehouses, branches or scan checkpoints. It is not required to map an
individual asset.
