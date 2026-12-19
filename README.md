# SplitLedger

Group expense splitter: add shared expenses, see who owes whom, settle up with the fewest payments.
**Status:** backend complete, React frontend in progress.

## Features
- Signup/login (bcrypt + JWT), groups with invite codes
- Four split types: equal, exact, percentage, shares, computed on the server
- Net balances and simplified settlements, recomputed from expenses
- Zod validation, rate limiting, helmet, CORS

## Tech
Node.js, Express, MongoDB Atlas, Mongoose, JWT, bcryptjs, Zod, node:test

## How it works
Request -> auth middleware -> Zod validation -> membership check -> services (pure logic) -> MongoDB

## API
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | /api/auth/signup, /login | no | get a token |
| GET | /api/auth/me | yes | current user |
| POST/GET | /api/groups | yes | create / list my groups |
| POST | /api/groups/join | yes | join with invite code |
| GET | /api/groups/:id | member | group details |
| POST/GET | /api/groups/:id/expenses | member | add / list |
| DELETE | /api/groups/:id/expenses/:eid | payer or creator | delete |
| GET | /api/groups/:id/balances | member | balances and settlements |

## Run locally
cd server, npm install, copy .env.example to .env and fill it in, npm run dev

## Tests
npm test (runs unit tests and end-to-end API tests on a separate database)

## Design decisions
- Money is integer paise: floats corrupt amounts
- Largest-remainder rounding: shares always sum exactly to the total
- Balances are never stored, always recomputed
- Greedy settlement: at most n-1 transfers, not guaranteed minimal (the true minimum is NP-hard)

## Known limitations / roadmap
No audit log, refresh tokens or Redis idempotency yet; in-memory rate limiter.