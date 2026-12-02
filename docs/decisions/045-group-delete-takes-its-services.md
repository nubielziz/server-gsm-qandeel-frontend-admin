# 045: deleting a group deletes the services in it

Status: accepted, 2026-12-02 (the owner's order: "when I delete a group, delete all services assigned to it"; the backend's decision 082 is the
rule itself).

- The delete question of the Group view's "With selected" strip names what goes: "This group is removed for good, with the 12 services in it.
  A service that orders, suppliers or the shop use is archived instead: it leaves every list, and its orders keep their history." The count
  is the sum of the ticked groups' `serviceCount`; "no service" for empty groups, "every service in it" when a count is missing.
- The server no longer refuses a group with services. A refusal (`409 CATEGORY_IN_USE`) now means a service was added to the group while it
  was being deleted; it comes back in the summary as before, in the server's words.
- The mock deletes a group's services with it (it has no archive).
- The wire types are unchanged, so the console and the backend can be released in either order.
