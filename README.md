# SplitEasy — CodGen Virtual Internship (MERN Full Stack Track)

Week 1 frontend implementation built with **React + Vite** inside [`frontend/`](./frontend).

## Project Structure

- `frontend/` — Week 1 React (Vite) frontend application

## Running Locally

```bash
cd frontend
npm install
npm run dev
```

*(On Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

## Running Tests & Production Build

```bash
cd frontend
node --test src/utils/splitLogic.test.js
npm run build
```

## Deploying (Vercel / Netlify)

1. Push this repository to GitHub (make sure visibility is **Public**).
2. Import the repository in **Vercel** or **Netlify**.
3. Set the **Root Directory** to `frontend`.
4. Build command: `npm run build` | Output directory: `dist`.
