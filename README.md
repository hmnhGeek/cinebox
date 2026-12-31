<p align="center">
  <img src="src/assets/logo.png" alt="CineBox" width="320">
</p>

# CineBox

CineBox is a personal, self-hosted movie and photo library with a cinematic black-and-gold interface. This repository is the web interface (React and Vite). It talks to the backend in [cinebox-server](https://github.com/hmnhGeek/cinebox-server).

## Features

- Browse collections as poster fans, with movie grids, previews and a media bar.
- An Explore page with full-width studio and actor sliders, and a page listing all studios.
- Search by title, tags, genres, studios, actors and directors.
- A built-in video player with continue watching and remembered positions.
- A wishlist for films to get or watch later: add by search or by hand, save a free link that opens in the browser, see where a film streams, and keep your rating in History once you have watched it. A link to a site other than the well-known video sites shows that site's icon, loaded from the site.
- Technical information per movie (codecs, resolution, audio).
- Actor pages with profile editing, and metadata management (see [the metadata guide](src/user-guides/Metadata-Management.md)).
- An optional chat assistant for natural-language search and recommendations.
- A settings page for playback, discovery, library and assistant preferences.
- User accounts: administrators manage the library and people; members watch the collections they are given (see [the users guide](src/user-guides/Users.md)).

## Photos

- Add a photo collection from the same Add collection dialog (type Photos), and pick its folder with **Browse**. Browse works on the computer running CineBox.
- Albums open with a banner, a justified grid, a viewer and a full-screen slideshow. The music is generated in the browser, with a different theme each time.
- Tag albums with people and tags. Names that are not actors yet are offered on the collection page.
- Choose an actor's portrait and banner from their albums, or upload them.
- Photos also appear on the home page, in search, on the dashboard, in the statistics and in the assistant.

## Install the finished app

If you only want to use CineBox, you do not need this repository. A Windows installer that bundles this interface, the server, a Java runtime and FFmpeg is published on the [releases page](https://github.com/hmnhGeek/cinebox-installer/releases). The rest of this document is for running or changing the interface from source.

For the architecture, design language and decisions behind it, see the [CineBox design book](https://hmnhgeek.github.io/cinebox/).

## Requirements

- A current Node.js LTS release
- A running CineBox server (see the server repository)

## Getting started

```bash
npm ci
cp .env.example .env
npm run dev
```

The development server runs at http://localhost:5173 and proxies `/api` requests to the address in `VITE_PROXY_TARGET`.

## Project layout

```
src/
  pages/       one folder per screen (collections, video, dashboard, search, settings)
  components/  shared UI, each in its own folder with a matching .css file
  service/     all calls to the server; components never call fetch directly
  context/     shared state such as library sync progress and settings
  user-guides/ end-user guides
```

Styling is plain CSS, with every class prefixed by its component name. Collection ids are strings (UUIDs), never numbers.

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
| `VITE_PROXY_TARGET` | Address of the CineBox server used by the dev proxy | `http://localhost:8080` |

## Using the server's API

The interface talks to the server under `/api/v1`. To explore that API on your own, start the server with `CINEBOX_API_DOCS=true` and open `http://localhost:8080/swagger-ui.html` (see the [server README](https://github.com/hmnhGeek/cinebox-server#api-documentation)).

## Contributing

Issues and pull requests are welcome. Please keep changes focused and add an entry to `CHANGELOG.md` with each commit.

## Licence

Released under the [MIT License](LICENSE).

The CineBox name, logo and artwork are **not** covered by the MIT licence and are reserved. See [BRAND.md](BRAND.md) for what you may and may not do, and [SECURITY.md](SECURITY.md) to report a vulnerability.

Copyright (c) 2026 [Himanshu Sharma](https://github.com/hmnhGeek).
