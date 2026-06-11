# Copilot Instructions for Faculty Load Management

## Project shape

- Monorepo with a Node/Express/TypeScript backend and a React/Vite/TypeScript frontend.
- PostgreSQL is the primary datastore, managed through TypeORM on the backend.
- `CLAUDE.md` is already present and describes the same project conventions; keep this file aligned with it.

## Build, test, and lint

### Root

- `npm run install:all` - install dependencies in the root, backend, and frontend.
- `npm run dev` - run backend and frontend together.
- `npm run build` - build the frontend bundle.
- `npm start` - start the backend from `backend/dist`.

### Backend

- `cd backend && npm run dev` - run the API in watch mode.
- `cd backend && npm run build` - compile TypeScript to `backend/dist`.
- `cd backend && npm run typecheck` - run TypeScript without emitting files.
- `cd backend && npm run lint` - run ESLint on `src/**/*.ts`.

### Frontend

- `cd frontend && npm run dev` - start the Vite dev server on port 3000.
- `cd frontend && npm run build` - type-check and build the app.
- `cd frontend && npm run typecheck` - run TypeScript without emitting files.
- `cd frontend && npm run lint` - run ESLint on `src/**/*.{ts,tsx}`.

### Tests

- No test script is currently defined in the root, backend, or frontend package scripts.

## Architecture

- Backend entry point: `backend/src/server.ts`.
  - Loads env vars, initializes `AppDataSource`, runs the database seeder, then starts Express.
  - `/api/auth` is public; the other API route groups are protected with `authMiddleware`.
  - Health check lives at `GET /api/health`.
- Backend persistence: `backend/src/config/database.ts` wires TypeORM entities for users, faculty, courses, assignments, ITEES records, sections, and rooms.
- Backend structure follows controllers/routes/services/middleware separation.
  - Controllers return JSON and handle repository access.
  - Services hold scheduling, validation, and business rules.
- Frontend entry point: `frontend/src/App.tsx`.
  - `useAuth()` gates the whole app; unauthenticated users see `Login`.
  - A custom `auth:logout` window event clears auth state after API 401s.
- Frontend API access goes through `frontend/src/services/api.ts`.
  - Axios base URL comes from `import.meta.env.VITE_API_URL`, with a localhost fallback.
  - The request interceptor adds the bearer token from `localStorage`.
- Vite dev server proxies `/api` to `http://localhost:5000`.

## Conventions

- Reuse the service-layer API wrappers and exported interfaces in `frontend/src/services/*` instead of redefining payload shapes inside pages/components.
- Prefer the typed Redux hooks from `frontend/src/hooks/redux.ts` over raw `useDispatch`/`useSelector`.
- Keep new backend routes consistent with the existing REST pattern:
  - plural resources,
  - `GET` for reads,
  - `POST` for create/actions,
  - `PUT` for updates,
  - `DELETE` for removals.
- Keep frontend/backend model names and filter params aligned with the service layer and controller query params.
- Section and scheduling features are central: section pages, calendars, room availability, and assignment validation all work together and should be updated in sync.
- Use JSON responses and explicit HTTP status codes for backend errors; the frontend expects structured API failures.
