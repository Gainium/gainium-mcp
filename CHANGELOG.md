# Changelog

## [3.4.0] - 2026-12-01

### Added

- manage_deal gains a merge action: merge open DCA deals into one, with the same take profit, stop loss and DCA options as the dashboard's Merge Deals dialog

### Changed

- An account with no exchange connected now gets an explanation and a link to connect one, when listing exchanges and when creating a bot or deal

### Fixed

- `pm:restart` now also restarts any other pm2 process running from this checkout (by id, keeping its own environment), so a second copy started outside `ecosystem.config.cjs` no longer keeps serving the previous build after a deploy

### Security

- Updated the HTTP server dependencies used by the HTTP transport (hono 4.13.20, @hono/node-server 2.1.11) to versions with published security fixes

