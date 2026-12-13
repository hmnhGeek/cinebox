# Changelog

All notable changes to this project are recorded here. Every commit adds an entry under **Unreleased**; entries move under a version heading when a release is cut.

## Unreleased

### Added
- A "Hover previews" panel on each collection page: shows how many movies have a preview, creates the missing ones with live progress and the titles being processed, can be stopped, offers "Try again" and a details list when some movies fail, and reports when it finishes even if you have left the page.
- `PreviewProvider` and `previewApi` service for the new preview endpoints.
- MIT `LICENSE`.
- The CineBox wordmark at the top of the README.
- A project `README.md` replacing the Vite template, and an `.env.example`.

### Changed
- Collection sync no longer asks the server for a preview-progress route that does not exist, and the sync dialog no longer claims to be preparing previews.
- `.env` is no longer tracked and is now git-ignored; copy `.env.example` to create it.

## 1.1.0 - 2026-12-13

No functional changes in the web UI. The version number is aligned with the CineBox 1.1.0 release, which bundles FFmpeg in the installer.

## Baseline (as of 2026-12-13)
Everything merged to main up to this date. See git history for detail.
