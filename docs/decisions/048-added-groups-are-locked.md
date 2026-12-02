# 048: a group already added shows a lock and "Already added"

Status: accepted, 2026-12-02 (the owner's order, from the live console: "for every group that was added, add a lock icon and a message
that tells the user it is added").

- In the whole-groups picker (the Suppliers page's +Add Group view and the "Add services from a supplier" form of Product / Services), a
  group whose every service the console can sell is in the console already (`addable = 0` and `imported > 0`, the server's counts) has a
  lock instead of a tick box, and "Already added" beside its name; both carry the title "Every service of this group is in the console.
  Delete the group in Product / Services to add it again." A group that still has services to add keeps its tick box; a group with nothing
  the console can sell keeps its switched-off tick box and no lock.
- When no group of the kind has anything to add, the table is still listed (with its locks) under the line "Nothing to add: every <kind>
  group of this supplier is already added, or cannot be added."; it was an empty state that hid the groups.
- With the backend's decision 084, a group whose services were deleted counts as not added, so it loses its lock and can be added again.
