# compostlink-api

REST API for CompostLink: comers request or hand over organic waste at facilities, points are tracked in an append-only ledger, and comers redeem points for rewards using signed QR codes.

Part of the [CompostLink](../docs/README.md) project. Full API contract: [FEATURE_CONTRACT.md](../docs/FEATURE_CONTRACT.md). Audit and open items: [PROJECT_AUDIT.md](../docs/PROJECT_AUDIT.md).

|            |                                                                                                                               |
| :--------- | :---------------------------------------------------------------------------------------------------------------------------- |
| Framework  | NestJS 11                                                                                                                     |
| Database   | PostgreSQL 14+ via TypeORM 0.3 (migrations own the schema)                                                                    |
| Auth       | Passport JWT, bcrypt, role guard (`User`, `Facility`, `Admin`)                                                          |
| Validation | class-validator decorators per DTO; `ValidationPipe` has no `transform`/`whitelist`, so services pick fields explicitly |
| API Docs   | Swagger / OpenAPI 3.0 (`@nestjs/swagger` + CLI plugin) at `/api/docs` and `/api/docs-json`                                    |
| Port       | 3000                                                                                                                          |

## Quick start

```bash
npm install
cp .env.example .env        # set POSTGRES_* and JWT_SECRET (16+ chars)

npm run migration:run       # create the schema
npm run db:seed             # demo users, rewards, donations, tickets
npm run start:dev           # http://localhost:3000
```

Demo logins (created by the seed, passwords from `SEED_*` in `.env`):

| Role     | Email                         | Password     | Notes                                          |
| :------- | :---------------------------- | :----------- | :--------------------------------------------- |
| User     | `sokha@compostlink.dev`       | `Compost1!`  | Active 5-day streak, badges `[1, 5, 10]`       |
| User     | `dara@compostlink.dev`        | `Compost1!`  | Completed & canceled donations, redemptions    |
| User     | `malis@compostlink.dev`       | `Compost1!`  | Growing donor, active redemption ticket        |
| User     | `vanna@compostlink.dev`       | `Compost1!`  | High-tier donor (26.5 kg), badges `[1..25]`    |
| User     | `bopha@compostlink.dev`       | `Compost1!`  | New user onboarding state (`0` pts, `0` rows)  |
| Facility | `greenloop@compostlink.dev`   | `Facility1!` | 3 drop-off locations (2 active, 1 inactive)    |
| Facility | `riverside@compostlink.dev`   | `Facility1!` | 1 active drop-off location                     |
| Facility | `ecohub@compostlink.dev`      | `Facility1!` | 2 active drop-off locations                    |
| Admin    | `admin@compostlink.dev`       | `Admin123!`  | Full catalog & ledger visibility               |

## Swagger & Features

Interactive OpenAPI 3.0 documentation is served at `http://localhost:3000/api/docs` (raw JSON at `/api/docs-json`), with bearer JWT auth persistence enabled.

![CompostLink Swagger API Docs](../docs/screenshots/swagger-api.png)

Core API features:
- **Auth & RBAC**: JWT authentication (`POST /auth/signup`, `POST /auth/signin`, `GET /auth/profile`) with `User`, `Facility`, and `Admin` role guards.
- **Signed QR Handshake**: `GET /qr/donor`, `GET /qr/redemption/:id`, and `POST /qr/resolve` generate and verify HMAC-SHA256 tokens.
- **Waste Donations**: Request, schedule, record via QR, complete with server-calculated points, or cancel (`Pending` → `Completed` / `Canceled`).
- **Append-Only Points Ledger**: Transactional `PointTransaction` history (`EARN_DONATION`, `REDEEM_REWARD`, `ADJUSTMENT`) with row locking.
- **Rewards & Redemptions**: Reward catalog management, atomic stock/point deduction, and facility QR ticket confirmation.
- **Drop-Off Locations**: Facility-managed drop-off points with Haversine distance calculation (`?lat=&lng=`).

## Scripts

| Script                                                | Purpose                                     |
| :---------------------------------------------------- | :------------------------------------------ |
| `npm run start:dev`                                 | Watch-mode server                           |
| `npm run build` / `npm run start:prod`            | Production build and run                    |
| `npm run test`                                      | Unit tests, no database needed (16 suites)  |
| `npm run test:e2e`                                  | E2E suite (needs a database)                |
| `npm run migration:run`                             | Apply pending migrations (also run on boot) |
| `npm run migration:generate`                        | Diff entities into a new migration          |
| `npm run migration:revert`                          | Revert the last migration                   |
| `npm run db:seed`                                   | Insert demo data, skips if users exist      |
| `SEED_RESET=true npm run db:seed`                   | Truncate demo tables and reseed             |
| `SEED_RESET=true npx ts-node src/database/reset.ts` | Drop the whole schema                       |
| `npm run lint` / `npm run format`                 | ESLint and Prettier                         |

## Layout

```text
src/
├── auth/                  # signin/signup/signout/profile, JwtAuthGuard, RolesGuard, @Role
├── common/                # @AuthUser decorator, pagination, numeric column transformer
├── config/                # TypeORM CLI DataSource (typeorm.config.ts)
├── database/
│   ├── migrations/        # baseline migration, source of truth for the schema
│   ├── seed.ts            # demo data
│   └── reset.ts           # drop schema (requires SEED_RESET=true)
├── drop_off_locations/    # facility pickup points, haversine distance
├── point_historys/        # /point-historys endpoints (backed by the ledger)
├── points/                # PointsLedgerService, calculator, waste types, PointTransaction
├── qr/                    # QrTokenService (HMAC tokens) and /qr endpoints
├── redemptions/           # redeem + confirm reward tickets
├── rewards/               # reward catalog
├── users/                 # User entity, Roles enum, user CRUD
├── waste_donations/       # donation flow: request, record, complete, cancel
├── database.module.ts     # TypeORM config, migrations run on boot
└── main.ts                # ValidationPipe, CORS, port
```

## Domain rules

- **Weight** is grams, decimal, 1 to 1,000,000.
- **Points** = `floor(grams / 10)`, computed only on the server (`src/points/points.calculator.ts`). Clients never send `pointsAwarded`, `status` or the donor id.
- **Ledger**: `PointsLedgerService.apply()` is the only code that changes `User.totalPoint`. It locks the user row, rejects negative balances, and writes a `point_transaction` row with `balanceAfter`, always inside a transaction.
- **Donation states**: `Pending` (created by a comper or a facility scan) → `Completed` (credits points once) or `Canceled` (no points). All state changes are transactional and lock the donation row first.
- **Redemption**: one transaction locks the reward, checks `Active` and stock, spends points, creates the ticket, and decrements stock. Stock reaching 0 flips the reward to `Out of Stock`.
- **Signed QR**: `base64url(payload)~base64url(HMAC-SHA256)` with `{ v, t, sub, exp, jti }`, 10 min for donors and 15 min for tickets. No dots, so the web middleware does not skip the route.

## Endpoints

| Method                | Path                                                                               | Role                              |
| :-------------------- | :--------------------------------------------------------------------------------- | :-------------------------------- |
| POST                  | `/auth/signup`, `/auth/signin`, `/auth/signout`                              | public                            |
| GET                   | `/auth/profile`                                                                  | any                               |
| GET                   | `/qr/donor`                                                                      | User                              |
| GET                   | `/qr/redemption/:id`                                                             | User (owner)                      |
| POST                  | `/qr/resolve`                                                                    | Facility                          |
| POST                  | `/waste-donations`                                                               | User                              |
| POST                  | `/waste-donations/record`                                                        | Facility                          |
| GET                   | `/waste-donations/mine`                                                          | User                              |
| GET                   | `/waste-donations/incoming`                                                      | Facility                          |
| GET                   | `/waste-donations/user/:userId`, `/waste-donations/facility/:facilityId`       | self, Admin                       |
| GET                   | `/waste-donations`                                                               | Admin                             |
| GET                   | `/waste-donations/:id`                                                           | donor, receiving facility, Admin  |
| PATCH                 | `/waste-donations/:id`                                                           | User (owner, Pending)             |
| PATCH                 | `/waste-donations/:id/complete`, `/:id/cancel`                                 | Facility, donor or facility       |
| DELETE                | `/waste-donations/:id`                                                           | Admin                             |
| GET                   | `/point-historys/me`, `/point-historys/user`                                   | any                               |
| GET                   | `/point-historys`                                                                | Admin                             |
| GET                   | `/rewards`, `/rewards/:id`                                                     | any                               |
| POST/PATCH/DELETE     | `/rewards`, `/rewards/:id`                                                     | Admin                             |
| POST                  | `/redemptions`                                                                   | User                              |
| GET                   | `/redemptions`, `/redemptions/:id`                                             | owner, facility, Admin            |
| PATCH                 | `/redemptions/confirm`                                                           | Facility                          |
| GET                   | `/drop-off-locations`, `/drop-off-locations/:id`, `/drop-off-locations/mine` | any / Facility                    |
| POST                  | `/drop-off-locations`                                                            | Facility                          |
| PATCH/DELETE          | `/drop-off-locations/:id`                                                        | owner facility, Admin             |
| GET/POST/PATCH/DELETE | `/users...`                                                                      | see audit: still mostly unguarded |

## Environment

| Variable                                                                                          | Required | Notes                                           |
| :------------------------------------------------------------------------------------------------ | :------: | :---------------------------------------------- |
| `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`   |   yes   | Used by both the app and the TypeORM CLI        |
| `JWT_SECRET`                                                                                    |   yes   | 16+ characters, also signs QR tokens by default |
| `JWT_EXPIRES_IN`                                                                                |    no    | Defaults to `7d`                              |
| `QR_TOKEN_SECRET`                                                                               |    no    | Separate QR signing key                         |
| `PORT`, `FRONTEND_URL`                                                                        |    no    | 3000, `http://localhost:4000`                 |
| `DB_SYNCHRONIZE`                                                                                |    no    | `true` lets TypeORM alter tables (dev only)   |
| `DB_RUN_MIGRATIONS`                                                                             |    no    | Set `false` to skip migrations on boot        |
| `TYPEORM_LOGGING`                                                                               |    no    | Log SQL                                         |
| `SEED_USER_PASSWORD`, `SEED_FACILITY_PASSWORD`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` |    no    | Demo seed credentials                           |

## Testing

`npm run test` runs unit tests with mocked repositories and transaction managers; no database is required. A DI smoke test (`src/app.wiring.spec.ts`) wires the real feature modules against a stub `DataSource`.

Not covered yet: query behavior against a real database in CI, rate limiting, and the unguarded `/users` routes (see the audit).

## Known gaps

`role` is accepted at signup (anyone can register as Admin), `GET/PATCH/DELETE /users/:id` and `POST /users` have no guard, and auth has no rate limiting. Do not expose this API publicly until those are fixed.
