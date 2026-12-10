# Steal a Country Egg

Multiplayer 3D game for Bloxity.

| Folder | What it is |
| --- | --- |
| `steal-a-country-egg-client/` | Three.js + React web client (Vite) |
| `steal-a-country-egg-server/` | Colyseus game server (Node 22, Docker) |
| `.github/workflows/deploy.yml` | Deployment to Bloxity (Legion) on push to `main` / `dev` |

## Run locally

```bash
# server
cd steal-a-country-egg-server
cp .env.example .env
npm install
npm run dev        # ws://localhost:2567

# client (new terminal)
cd steal-a-country-egg-client
cp .env.example .env
npm install
npm run dev
```

## Deploy

1. Create the app `steal-a-country-egg` on hosting.bloxity.io.
2. Add the repo secrets `LEGION_DEPLOY_TOKEN` and `GHCR_PUSH_TOKEN` (optional: `LEGION_DEPLOY_TOKEN_STAGE`).
3. Push to `main` (prod) or `dev` (dev channel).
4. After the first run, make the GHCR package `steal-a-country-egg-server` public.
