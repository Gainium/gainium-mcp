# Changelog

## [3.5.0] - 2026-12-21

### Added

- `manage_deal` addFunds/reduceFunds take an optional `price`: the order rests as a limit order at that price instead of filling at market (not available for Combo deals)
- `manage_deal` now refuses fields it does not define (e.g. `orderType`) with an error instead of ignoring them, and sends the paper-context flag on Terminal deal add/reduce funds
- `manage_deal` addFunds takes an optional `orderType`: `chasingLimit` (a limit order that follows the price until it fills) or `split` (the amount in slices), with their parameters, as in the dashboard's add funds dialog. Not available for Combo deals or reduceFunds

### Changed

- Bot id descriptions point to _id; the API now shows a bot's webhook uuid blank

### Security

- Updated a development dependency (vite 8.3.7 or later) to pick up an upstream dev-server security fix

## [3.4.0] - 2026-12-01

### Added

- manage_deal gains a merge action: merge open DCA deals into one, with the same take profit, stop loss and DCA options as the dashboard's Merge Deals dialog

### Changed

- An account with no exchange connected now gets an explanation and a link to connect one, when listing exchanges and when creating a bot or deal

### Fixed

- `pm:restart` now also restarts any other pm2 process running from this checkout (by id, keeping its own environment), so a second copy started outside `ecosystem.config.cjs` no longer keeps serving the previous build after a deploy

### Security

- Updated the HTTP server dependencies used by the HTTP transport (hono 4.13.20, @hono/node-server 2.1.11) to versions with published security fixes
