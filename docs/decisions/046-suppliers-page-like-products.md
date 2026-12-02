# 046: the Suppliers page is laid out like Product / Services

Status: accepted, 2026-12-02 (the owner's order, with a screenshot of the old page: "redesign the layout of the Suppliers page to make the
same idea as the Products page": a head navbar holding every supplier as a tab, and under it tab 1 add a supplier, tab 2 the log, status, API
and health, tab 3 the connection details and editing them, tab 4 Quick add merged with Import services. Console only: no backend change. The
owner chose the strip of suppliers on top, and the table of a supplier's services inside tab 4.)

## The page

- **Title** "Suppliers" with the health counts (no "Connect supplier" button: +Add Supplier is a view now).
- **Strip** (the kit's `StripTabs`, level 1): one tab per supplier, in the list's order, with a small dot in the colour of its state. It
  replaces the list on the left. No tab is raised on +Add Supplier.
- **Row of views** (`ViewLinks`, level 2): **+Add Supplier** (`suppliers:create`), **Health & API Log**, **Connection**, **Add Services**
  (the three need a supplier). Each link is a full view of the page; the address keeps it: `/suppliers?supplier=<id>&view=<view>` (and `kind=`
  on Add Services). `/suppliers?supplier=<id>`, the link the dashboard and the alerts use, still opens that supplier (its health).
- **The three supplier views** start with the supplier's block: name, state, API and host, Test connection, Sync now, the ⋯ menu, and the
  banner of a degraded or down supplier. The menu's "Edit connection" opens the Connection view.
  - **Health & API Log:** the four figures, the 7-day report line, the 24-hour charts and the live API log.
  - **Connection:** what is stored (API, base URL, account, the key's hint, last sync, alert, limits) beside the form that edits it, saved by
    the pinned bar ("Save changes"; only the fields that changed are sent). It was the Edit connection dialog.
  - **Add Services:** the services this supplier feeds (Edit links…, Publish to the shop…), then "Add services from <supplier>": a switch
    for the kind of service and the form of the Product / Services page's +Add Service view (whole groups, which was Quick add, or single
    services, which was Import services) with the supplier fixed (`AddFromSupplierForm` `fixedSupplier`).
- **+Add Supplier:** the connect form as a view, saved by the pinned bar ("Connect"); the new supplier opens on its health and the toast
  offers Test connection. With no supplier yet it is the page's only view.

## What went

The list on the left, the Connect supplier, Edit connection, Quick add and Import services dialogs, and the components only they used. The
dialogs that ask before acting stay dialogs: disable, delete, reroute, and a service's links.

The kit's `StripTabs` takes an optional `marker` drawn before a label (the dot), decorative: the supplier's block says the state in words.
