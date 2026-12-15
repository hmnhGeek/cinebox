<p align="center">
  <img src="src/assets/logo.png" alt="CineBox" width="320">
</p>

# CineBox

CineBox is a personal, self-hosted movie library with a cinematic black-and-gold interface. This repository is the web interface (React and Vite). It talks to the backend in [cinebox-server](https://github.com/hmnhGeek/cinebox-server).

## Features

- Browse collections as poster fans, with movie grids, previews and a media bar.
- Search by title, tags, genres, studios, actors and directors.
- A built-in video player with continue watching and remembered positions.
- Technical information per movie (codecs, resolution, audio).
- Actor pages with profile editing, and metadata management (see [the metadata guide](src/user-guides/Metadata-Management.md)).
- An optional chat assistant for natural-language search and recommendations.
- A settings page for playback, discovery, library and assistant preferences.

## Requirements

- A current Node.js LTS release
- A running CineBox server (see the server repository)

## Getting started

```bash
npm ci
cp .env.example .env
npm run dev
```

The development server runs at http://localhost:5173 and proxies `/api` requests to the address in `VITE_API_BASE_URL`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build in `dist` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

## Configuration

| Variable | Purpose | Example |
|---|---|---|
| `VITE_API_BASE_URL` | Address of the CineBox server used by the dev proxy | `http://localhost:8080` |

## Contributing

Issues and pull requests are welcome. Please keep changes focused and add an entry to `CHANGELOG.md` with each commit.

## Licence

Released under the [MIT License](LICENSE).

The CineBox name, logo and artwork are **not** covered by the MIT licence and are reserved. See [BRAND.md](BRAND.md) for what you may and may not do, and [SECURITY.md](SECURITY.md) to report a vulnerability.

Copyright (c) 2026 [Himanshu Sharma](https://github.com/hmnhGeek).
