# SplitEasy — CodGen Virtual Internship (MERN Full Stack Track)

Full-stack **SplitEasy** expense splitter with a **React (Vite)** frontend in [`client/`](./client) and an **Express + Mongoose + MongoDB Atlas** backend in [`server/`](./server).

## Project Structure

- `client/` — React (Vite) frontend connected to the Express API
- `server/` — Node.js + Express + Mongoose REST API connected to MongoDB Atlas

## Environment Setup

1. **Server environment (`server/.env`)** — copy `server/.env.example` to `server/.env` and set your MongoDB Atlas URI:
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/spliteasy?retryWrites=true&w=majority
   MONGO_DB_NAME=spliteasy
   CLIENT_ORIGIN=http://localhost:5173,https://spliteasy-zeta.vercel.app
   ```
   *(Never commit `.env` files — they are gitignored.)*

2. **Client environment (`client/.env`)** — copy `client/.env.example` to `client/.env` (optional for local dev; defaults to `http://localhost:5000`):
   ```env
   VITE_API_URL=http://localhost:5000
   ```

## Running Locally

Start the backend in one terminal:
```bash
cd server
npm install
npm run dev
```

Start the frontend in a second terminal:
```bash
cd client
npm install
npm run dev
```

*(On Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

## API Routes

| Method & Path | Description | Success |
| :--- | :--- | :--- |
| `GET /api/health` | Check API & MongoDB connection | `200` |
| `GET /api/people` | List all people | `200` |
| `POST /api/people` | Add a person (`{ "name": "Aman" }`). Rejects duplicates. | `201` |
| `DELETE /api/people/:id` | Remove a person and their expenses | `200` |
| `GET /api/expenses` | List all expenses, newest first | `200` |
| `POST /api/expenses` | Add an expense (`{ "description": "Dinner", "amount": 900, "paidBy": "Aman" }`) | `201` |
| `PUT /api/expenses/:id` | Edit an expense | `200` |
| `DELETE /api/expenses/:id` | Delete an expense | `200` |

Returns `400` for invalid input / bad ID format and `404` when an ID does not exist.

## Running Tests & Production Build

```bash
cd server && npm test
cd client && node --test src/utils/splitLogic.test.js && npm run lint && npm run build
```

## Live Deployment (Vercel)

- **Client (`client/`)**: Deployed on Vercel project `spliteasy` (`Root Directory: client`, env var `VITE_API_URL`).
- **Server (`server/`)**: Deployed on Vercel project `spliteasy-api` (`Root Directory: server`, env vars `MONGO_URI`, `MONGO_DB_NAME`, `CLIENT_ORIGIN`).
