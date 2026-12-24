# SplitLedger

Group expense splitter: add shared expenses, see who owes whom, and settle up with the fewest payments.

**Live demo:** https://split-ledger-six.vercel.app  
**API health check:** https://splitledger-lbl4.onrender.com/health  
*The API runs on a free plan, so the first request after a quiet period can take up to a minute.*

| | | |
|---|---|---|
| ![Add expense](docs/expenses_demo.png) | ![Settle up](docs/balances_demo.png) | ![Peope](docs/people_demo.png) |
| Expenses and balances |  Settle up and WhatsApp share | People and invite codes |

## Features

- Signup and login (bcrypt + JWT); groups joined with an invite code
- **Guest members:** the creator can add people by name and record expenses for them, with no accounts or invites needed
- Four split types: equal, exact amounts, percentages, shares
- Balances and a simplified settle-up list; one-tap "Mark as paid" (kept as history); share the summary on WhatsApp
- Delete expenses (payer or group creator only) and delete groups (creator only)
- Mobile-first, responsive UI

## How it works

```
React (Vercel)  ->  Express API (Render)  ->  MongoDB Atlas
```
Each API request passes through: auth middleware, Zod validation, a group-membership check, then pure service functions, then MongoDB.

## Design decisions

- **Money is stored as integer paise.** Floating point corrupts amounts (`0.1 + 0.2`).
- **The server computes every split.** The client sends the intent (type, total, who shares), never the owed amounts.
- **Largest-remainder rounding** guarantees shares add up exactly to the total (for example, 100 split three ways gives 34, 33, 33).
- **Balances are never stored.** They are recomputed from expenses, so they cannot drift out of sync.
- **Greedy settlement** needs at most n-1 payments. It is not always the true minimum, which is NP-hard.
- **Settling up is just an expense** (the debtor pays, the creditor is the only participant), so there is no extra model.
- **Access control:** every group query filters on membership, and outsiders get 404, so group ids cannot be probed.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query |
| Backend | Node.js, Express, Mongoose, Zod, JWT, bcryptjs, helmet, CORS, express-rate-limit |
| Database | MongoDB Atlas |
| Hosting | Vercel (frontend), Render (API) |
| Tests | node:test |

## API

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/signup`, `/api/auth/login` | Returns a JWT |
| GET | `/api/auth/me` | Current user |
| POST / GET | `/api/groups` | Create / list my groups |
| POST | `/api/groups/join` | Join with an invite code |
| GET / DELETE | `/api/groups/:id` | Details / delete (creator only) |
| POST | `/api/groups/:id/guests` | Add a guest member (creator only) |
| POST / GET | `/api/groups/:id/expenses` | Add / list |
| DELETE | `/api/groups/:id/expenses/:eid` | Payer or creator only |
| GET | `/api/groups/:id/balances` | Net balances and simplified settlements |

All routes except signup and login need `Authorization: Bearer <token>`.

## Tests

75 tests: unit tests for the money, ledger, split and auth logic, plus end-to-end API tests that run against a separate `splitledger_test` database on the same cluster, so real data is never touched.
```bash
cd server && npm test
```

## Run locally

**Backend**
```bash
cd server
npm install
cp .env.example .env     # fill in MONGO_URI and JWT_SECRET
npm run dev              # http://localhost:3000
```
**Frontend**
```bash
cd client
npm install
npm run dev              # http://localhost:5173
```
| Variable | Meaning |
|---|---|
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long random string used to sign tokens |
| `CLIENT_ORIGIN` | Allowed frontend origins, comma-separated |

## Known limitations and roadmap

- No edit-expense yet (delete and re-add)
- The login token is stored in `localStorage`; HttpOnly cookies would be safer
- Rate limiting is in memory (a Redis store is the next step)
- Planned: audit log, refresh tokens, idempotency keys, TypeScript backend, UPI settle links

## Author

Shilpa Kumari: [GitHub](https://github.com/shilpagit178) · [LinkedIn](https://www.linkedin.com/in/shilpa-kumari-093865321/)