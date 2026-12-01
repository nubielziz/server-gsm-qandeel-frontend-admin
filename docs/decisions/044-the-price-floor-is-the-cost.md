# 044: the price floor is the cost; no minimum profit

Status: accepted, 2026-12-01 (the owner's ruling; the backend's decision 081 is the rule itself).

- The "Minimum profit" boxes are gone (Set Pricing of a service, the merchant price rule dialog). A new rule sends `minProfit: "0.0000"`, because
  the server still has the key; nothing else sends it.
- Every sentence that named "cost plus minimum profit" or "base price plus 10%" says the cost. The `below_floor` badge reads "Below cost".
- The wire types are unchanged, so the console and the backend can be released in either order.
