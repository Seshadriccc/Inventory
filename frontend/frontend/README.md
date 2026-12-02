# Stockroom frontend

The frontend is a React application built with Vite. Its pages, shared components, API client, and styles are under `src/`.

For full setup, backend configuration, MySQL instructions, routes, and pre-push checks, see the [project README](../../README.md).

## Frontend commands

Run these commands from `frontend/frontend`:

```powershell
npm ci
npm run dev
npm run lint
npm run build
```

The development server expects the Django API at `http://localhost:8000/api/` by default. Set `VITE_API_URL` before starting Vite to use a different API URL.
