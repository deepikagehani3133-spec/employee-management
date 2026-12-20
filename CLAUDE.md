# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture
This is a full-stack Employee Management application following a layered architecture:
- **Backend (`backend/`)**: Node.js + Express + Mongoose. Follows a **Route → Controller → Service → Repository** pattern. All business logic must reside in `services/`, with `repositories/` handling raw data access (Mongoose operations).
- **Frontend (`frontend/react_frontend/`)**: Vite + React 18 + React Router 6.

## Development Tasks

### Backend (`backend/`)
- **Run dev server**: `npm run dev` (starts `server.js` with `nodemon` on `:5000`).
- **Dependencies**: Uses `dotenv` for configuration and `envalid` for environment validation (required variables: `MONGO_URI`).

### Frontend (`frontend/react_frontend/`)
- **Run dev server**: `npm run start` (Vite dev server on `:3000`).
- **Build**: `npm run build` (outputs to `dist/`).
- **QA/Linting**:
    - `npm run lint` / `npm run lint:fix` (ESLint)
    - `npm run prettier` (Prettier)
    - `npm run knip` (unused export/file/dep detection)

## Conventions
- **Backend**: CommonJS, 2-space indent.
- **Frontend**: ES modules, JSX, 2-space indent.
- **Error Handling**: Standardized JSON format (`{ "error": { "code": "...", "message": "..." } }`) enforced via `backend/middleware/errorHandler.js`.
- **API**: All routes mounted under `/api/employees`.
