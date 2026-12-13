# Total Recall

A personal log for notes, links, ratings, and Things, with Ask over your own entries. The web app and the iOS app share domain logic, Firestore access, and the API client.

## Layout

- `apps/web` — Nuxt app and the Nitro API (chat, embeddings, deletes, link previews)
- `apps/native` — Expo SDK 58 iOS app
- `packages/domain` — types, threads, widgets, imports
- `packages/data` — Firestore reads and writes
- `packages/api-client` — typed calls to the Nitro API

Firebase rules stay at the repo root. Run `firebase` commands from here.

## Setup

```bash
pnpm install
```

Web environment lives in `apps/web/.env` (see `apps/web/.env.example`). The iOS app reads `apps/native/.env` (see `apps/native/.env.example`) and calls the Nuxt server.

## Develop

```bash
pnpm dev
pnpm dev:native
pnpm test
```

`pnpm ios` builds a development client. Expo Go for SDK 58 is not on the App Store yet, and Google sign-in needs that development build. The iPhone Duo simulator needs Xcode 27.1.
