---
bump: minor
section: Added
---
- `manage_deal` addFunds/reduceFunds take an optional `price`: the order rests as a limit order at that price instead of filling at market (not available for Combo deals)
- `manage_deal` now refuses fields it does not define (e.g. `orderType`) with an error instead of ignoring them, and sends the paper-context flag on Terminal deal add/reduce funds
