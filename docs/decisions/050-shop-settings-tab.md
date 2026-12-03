# 050: a "Shop" tab in Settings; the console's type menus leave hidden types out

Status: accepted, 2026-12-03 (the owner's order, with the backend's decision of the same day). Six keys in the system settings, changed through `PATCH /admin/storefront/settings`
(needs `settings:storefront`; the tab opens with `settings:read`), one key per request, the server's sentence for a refused key shown under its field.

- `helpCenter` (boolean, missing means on): one switch, "Help Center".
- `hiddenServiceTypes` (list of types, no repeats, at least one stays on show): one switch per type, on means on show. Turning one off sends the whole new list. The switch of the last type
  on show is off-limits ("Keep at least one service type on show."). A hidden type leaves the shop's menu, lists and search and the console's type menus; its services are not switched off,
  so merchants who order through the API still can.
- `contactTelegram`, `contactFacebook`, `contactEmail`, `contactPhone` (text, empty clears): four boxes with Save (Enter saves too). The console does not check them; the server does.
- The System tab does not list the six keys under "Other settings".

## The console's own menus
`useShownServiceTypes` (`src/lib/useShownServiceTypes.ts`, below the features, beside `serviceTypes.ts`) reads `GET /admin/settings` through the app's query client (the shared
`SETTINGS_KEY`, one cache entry with the Settings page) and returns the types on show. While it loads, on an error or for a role without `settings:read` it returns every type:
hiding is a convenience, never a lock. Used by the Product / Services strip of kinds and by the Suppliers kind switch (which also leaves rent out, decision 049). Not used by Orders,
the dashboard, filters over history or the Settings tab. A page opened on a hidden kind by its address still works; it only has no tab.
The "new group" and "new service" forms take the kind from the strip, so they have no picker to filter.
