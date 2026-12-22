# SplitEasy — CodGen Virtual Internship (MERN Full Stack Track)

Full-stack **SplitEasy** expense splitter with a **React (Vite)** client in [`client/`](./client) and a **Node.js + Express + Mongoose + MongoDB Atlas** backend in [`server/`](./server).

## Live Deployments (24/7 on Vercel)

- **Web App (`client/`)**: https://spliteasy-zeta.vercel.app
- **REST API (`server/`)**: https://spliteasy-api-one.vercel.app
- **Health Check**: https://spliteasy-api-one.vercel.app/api/health

## Project Structure

```text
CodeGen-/
├── client/                  # React 19 + Vite frontend
│   ├── .env.example         # Sample VITE_API_URL config
│   └── src/
│       ├── api/             # Fetch wrapper for all backend routes
│       ├── components/      # GroupSetup, ExpenseForm (Add/Edit), ExpenseList, TotalsSummary, BalanceView
│       └── utils/           # Pure split math & unit tests
├── server/                  # Express 5 + Mongoose backend
│   ├── .env.example         # Sample MONGO_URI / PORT / CLIENT_ORIGIN config
│   ├── src/
│   │   ├── config/db.js     # Cached MongoDB Atlas connection helper
│   │   ├── models/          # Person & Expense Mongoose schemas
│   │   ├── routes/          # /api/people & /api/expenses routes
│   │   ├── utils/           # Input & ObjectId validators
│   │   ├── app.js           # Express app, CORS, JSON parser, error handler
│   │   └── index.js         # Local HTTP listener + Vercel default export
│   └── tests/api.test.js    # Unit + HTTP tests for all routes
├── .gitignore               # Excludes .env, node_modules, and dist
└── .vercelignore            # Excludes .env, node_modules, dist, and server/tests from CLI deploys
```

## Features Implemented

- **Week 1 Core + Stretch Goal**:
  - Group Setup (`2` to `6` people including yourself, e.g. `Me`), themes (*Trip*, *Hostel*, *Flat Rent*, *Party*), editable group name
  - Derived totals (**Total Spent**, **Equal Share / Person**, or **Avg Share / Person** when custom splits are active)
  - Live **Balance View** (`Paid`, `Share`, `Is owed` / `Owes` / `Settled up`) and **Suggested Settlements**
  - Optional per-expense **"Shared by"** participant checkboxes (`splitAmong`)
  - Responsive layout for laptop and phone screens
- **Week 2 Backend + Stretch Goals**:
  - Express + Mongoose API connected to MongoDB Atlas (`dbName: spliteasy`)
  - All 7 required CRUD routes with clear `400` validation and `404` not-found errors
  - Cascade delete: `DELETE /api/people/:id` removes the person **and their expenses** (and removes them from other expenses' `splitAmong` lists)
  - Startup loading state + error banner with **Retry** button when the server is unreachable
  - **Edit Expense** button wired to `PUT /api/expenses/:id`
  - **Date** picker and formatted date badge on each expense, sorted **newest first**
  - **Load Demo** (seeds Aman, Riya, Karan + Dinner `900` + Snacks `300`) and **Clear** controls

## Environment Setup

1. **Server (`server/.env`)** — copy `server/.env.example` to `server/.env` and fill in your MongoDB Atlas connection string:
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/spliteasy?retryWrites=true&w=majority
   MONGO_DB_NAME=spliteasy
   CLIENT_ORIGIN=http://localhost:5173,https://spliteasy-zeta.vercel.app
   ```
   *(Never commit real `.env` files — they are gitignored and excluded by `.vercelignore`.)*

2. **Client (`client/.env`)** — copy `client/.env.example` to `client/.env` (optional locally; defaults to `http://localhost:5000`):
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
You should see:
```text
Connected to MongoDB Atlas (db: spliteasy)
SplitEasy API listening on http://localhost:5000
```

Start the frontend in a second terminal:
```bash
cd client
npm install
npm run dev
```

*(On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

## API Routes & Postman Examples

| Method & Path | What it does | Success | Errors |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Check API and MongoDB status | `200` | `503` |
| `GET /api/people` | List all people | `200` | `500` |
| `POST /api/people` | Add a person (rejects duplicates) | `201` | `400` |
| `DELETE /api/people/:id` | Remove a person and their expenses | `200` | `400`, `404` |
| `GET /api/expenses` | List all expenses, newest first | `200` | `500` |
| `POST /api/expenses` | Add an expense | `201` | `400` |
| `PUT /api/expenses/:id` | Edit an expense | `200` | `400`, `404` |
| `DELETE /api/expenses/:id` | Delete an expense | `200` | `400`, `404` |

Sample `POST /api/people` body:
```json
{ "name": "Aman" }
```

Sample `POST /api/expenses` body (`date` and `splitAmong` are optional; omitting `splitAmong` splits equally among all current people):
```json
{ "description": "Dinner", "amount": 900, "paidBy": "Aman" }
```

Sample `PUT /api/expenses/:id` body:
```json
{ "description": "Team Dinner", "amount": 950 }
```

## Running Tests & Production Build

```bash
cd server && npm test
cd client && node --test src/utils/splitLogic.test.js && npm run lint && npm run build
```

## Vercel Deployment Settings

| Project | Root Directory | Framework | Environment Variables |
| :--- | :--- | :--- | :--- |
| `spliteasy` | `client` | Vite | `VITE_API_URL` (`https://spliteasy-api-one.vercel.app`) |
| `spliteasy-api` | `server` | Express | `MONGO_URI` (Secret), `MONGO_DB_NAME` (`spliteasy`), `CLIENT_ORIGIN` |
