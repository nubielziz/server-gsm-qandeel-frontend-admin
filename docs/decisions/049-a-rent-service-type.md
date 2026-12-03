# 049: a fifth service type, `rent`

Status: accepted, 2026-12-03 (the owner's order, with the backend's decision of the same day). The API now knows five types: `imei`, `server`, `remote`, `file`, `rent`.

- A rent service behaves exactly as a server service: custom fields only, delivered by hand, from code stock or by a linked supplier service. The console
  therefore needs no new screen: `rent` is added to the shared type list (`src/lib/serviceTypes.ts`: the type, the label "Rent", the list with rent last) and to every
  copy of it: the order drawer's main-input label and default reply (as `server`), the Product / Services strip ("Rent Service"), the Orders filter, the
  dashboard (a count the server did not send reads as 0) and the chart series.
- Colour: the chart palette has four hues (`--s1` to `--s4`) and a fifth was not added. Rent is drawn in the kit's grey (`ink3`), in the stacked chart, its legend and the type tag's dot.
- Suppliers, "+Add Services" and "+Add Group": the kind switch means the kind of the supplier's own service (a service keeps its supplier's kind, backend decision 085), and a
  supplier has no rent kind. It offers `SUPPLIER_KINDS` (the four kinds without rent) and an address with `kind=rent` opens IMEI. Offering Rent there would promise services that cannot exist.
- The create forms (+Add Group, +Add Service) take the kind from the strip, so they have no type picker of their own and nothing to change.
- The dev mock accepts a rent group and service and makes the code `RENT-<id>` (a guess: the backend's prefix is the backend's to say). The demo data has no rent orders, so the
  dashboard and system health mocks send none.
