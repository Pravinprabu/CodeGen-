# SplitEasy — CodGen Virtual Internship (MERN Full Stack Track)

Full-stack multi-user **SplitEasy** expense splitter with a **React (Vite)** client in [`client/`](./client) and a **Node.js + Express + Mongoose + MongoDB Atlas** backend in [`server/`](./server).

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
│       ├── api/             # Fetch wrapper (Bearer token + auto-logout on 401)
│       ├── components/      # AuthScreen, GroupsDashboard, GroupSetup, ExpenseForm, ExpenseList, TotalsSummary, BalanceView
│       └── utils/           # Pure split math & unit tests
├── server/                  # Express 5 + Mongoose backend
│   ├── .env.example         # Sample MONGO_URI / JWT_SECRET / PORT / CLIENT_ORIGIN config
│   ├── src/
│   │   ├── config/db.js     # Cached MongoDB Atlas connection helper
│   │   ├── middleware/      # JWT Bearer auth middleware (requireAuth)
│   │   ├── models/          # User, Group, and Expense Mongoose schemas
│   │   ├── routes/          # /api/auth, /api/groups, and nested /api/groups/:id/expenses
│   │   ├── utils/           # bcrypt/JWT helpers + input & ObjectId validators
│   │   ├── app.js           # Express app, CORS (Authorization allowed), error handler
│   │   └── index.js         # Local HTTP listener + Vercel default export
│   └── tests/api.test.js    # Unit + HTTP tests (auth, 2-account isolation, CRUD, cascade delete)
├── .gitignore               # Excludes .env, node_modules, and dist
└── .vercelignore            # Excludes .env, node_modules, dist, and server/tests from CLI deploys
```

## Features Implemented

- **Week 1 Core + Stretch Goal**:
  - Group setup (`2` to `6` members including yourself), themes (*Trip*, *Hostel*, *Flat Rent*, *Party*)
  - Derived totals (**Total Spent**, **Equal Share / Person**, or **Avg Share / Person** for custom splits)
  - Live **Balance View** (`Paid`, `Share`, `Is owed` / `Owes` / `Settled up`) and **Suggested Settlements**
  - Optional per-expense **"Shared by"** checkboxes (`splitAmong`)
  - Responsive layout for laptop and phone screens
- **Week 2 Persistence + Stretch Goals**:
  - Express + Mongoose API connected to MongoDB Atlas (`dbName: spliteasy`)
  - Edit Expense (`PUT`) and Date display + newest-first sorting
- **Week 3 Multi-User Auth & Groups + Stretch Goals**:
  - `User` model with `bcryptjs` hashed passwords (never stored or returned in plain text)
  - Register & Login returning a 7-day JWT (`JWT_SECRET` stored in `.env`)
  - `Authorization: Bearer <token>` middleware returning `401` when missing, invalid, or expired
  - `Group` model (`name`, `owner`, `members` 2–6, `theme`) replacing the old `Person` model
  - Strict owner isolation on every group & expense route (returns **`404`** when accessing another user's group)
  - React Login & Register screens, Group List & Create Group dashboard, Group Expense view, Logout button, and automatic logout on `401`
  - **Stretch goals**: friendly error messages for wrong email/password & already-registered email, plus **rename group / switch theme / add member** (`PUT /api/groups/:id`)

## Environment Setup

1. **Server (`server/.env`)** — copy `server/.env.example` to `server/.env` and fill in your values:
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/spliteasy?retryWrites=true&w=majority
   MONGO_DB_NAME=spliteasy
   JWT_SECRET=change_me
   JWT_EXPIRES_IN=7d
   CLIENT_ORIGIN=http://localhost:5173,https://spliteasy-zeta.vercel.app
   ```
   *(Never commit real `.env` files — they are gitignored and excluded by `.vercelignore`.)*

2. **Client (`client/.env`)** — copy `client/.env.example` to `client/.env` (optional locally; defaults to `http://localhost:5000`):
   ```env
   VITE_API_URL=http://localhost:5000
   ```

## Running Locally

Start the backend:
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

*(On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

## API Routes & Auth Header

For protected routes, send:
```text
Authorization: Bearer <your_jwt_token>
```

| Method & Path | What it does | Auth | Success | Errors |
| :--- | :--- | :---: | :---: | :--- |
| `GET /api/health` | Check API and MongoDB status | No | `200` | `503` |
| `POST /api/auth/register` | Create account (`{ name, email, password }`) | No | `201` | `400` |
| `POST /api/auth/login` | Log in (`{ email, password }`) | No | `200` | `400`, `401` |
| `GET /api/auth/me` | Return the logged-in user | Yes | `200` | `401` |
| `GET /api/groups` | List only your groups | Yes | `200` | `401` |
| `POST /api/groups` | Create a group (`{ name, members, theme? }`) | Yes | `201` | `400`, `401` |
| `PUT /api/groups/:id` | Rename group, change theme, or add member *(stretch)* | Yes | `200` | `400`, `401`, `404` |
| `DELETE /api/groups/:id` | Delete a group and its expenses | Yes | `200` | `400`, `401`, `404` |
| `GET /api/groups/:id/expenses` | List a group's expenses, newest first | Yes | `200` | `400`, `401`, `404` |
| `POST /api/groups/:id/expenses` | Add expense (`paidBy` must be a member) | Yes | `201` | `400`, `401`, `404` |
| `PUT /api/groups/:id/expenses/:expenseId` | Edit an expense | Yes | `200` | `400`, `401`, `404` |
| `DELETE /api/groups/:id/expenses/:expenseId` | Delete an expense | Yes | `200` | `400`, `401`, `404` |

*(Returning `404` for another user's group ensures users cannot even tell that group exists.)*

## Running Tests & Production Build

```bash
cd server && npm test
cd client && node --test src/utils/splitLogic.test.js && npm run lint && npm run build
```

## Vercel Deployment Settings

| Project | Root Directory | Framework | Environment Variables |
| :--- | :--- | :--- | :--- |
| `spliteasy` | `client` | Vite | `VITE_API_URL` (`https://spliteasy-api-one.vercel.app`) |
| `spliteasy-api` | `server` | Express | `MONGO_URI` (Secret), `JWT_SECRET` (Secret), `JWT_EXPIRES_IN` (`7d`), `MONGO_DB_NAME` (`spliteasy`), `CLIENT_ORIGIN` |
