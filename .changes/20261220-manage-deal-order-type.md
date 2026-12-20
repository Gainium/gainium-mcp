---
bump: minor
section: Added
---
- `manage_deal` addFunds takes an optional `orderType`: `chasingLimit` (a limit order that follows the price until it fills) or `split` (the amount in slices), with their parameters, as in the dashboard's add funds dialog. Not available for Combo deals or reduceFunds
