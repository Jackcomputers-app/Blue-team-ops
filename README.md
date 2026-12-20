# Blue Team Ops API

A REST API that helps a defensive ("blue") team track its work during cyber defense competitions like the Palmetto Cyber Defense Competition. It keeps **assets** (the machines you defend), **vulnerabilities** (what's wrong with them), and **incidents** (attacks you've seen) in one place, with clear ownership of each task.

**Live API:** https://blue-team-ops-api.onrender.com (health check: `/api/health`)


**Postman docs:** https://www.postman.com/jackcomputers-app-4301447/blue-team-ops/documentation/c2hn078/blue-team-ops-api

**Readme Documation** Please read below for information on how the app works. 

## Features

- **JWT authentication**: register, log in, see the current user, and log out (logout invalidates the token on the server).
- **Role-based access control** with two roles, `member` and `captain`, plus ownership checks (members edit only their own vulnerabilities and incidents).
- **Full CRUD** for assets, vulnerabilities, and incidents, each in its own table with relationships between them.
- **Pagination, filtering, and search** on every list endpoint.
- **Relationship endpoints**: open vulnerabilities and incident history per asset, a user's assigned vulnerabilities, and a team stats summary.
- **Consistent errors**: every error is JSON `{ "error": "..." }` with the right status code, and no stack traces are leaked.
- **Security**: bcrypt password hashing, mass-assignment protection, `helmet` headers, body size limits.
- **Tests**: 44 Jest and Supertest tests covering auth, logout, RBAC, ownership, validation, pagination, and search.

**Stack:** Node.js, Express 5, Sequelize ORM, PostgreSQL in production (SQLite locally and in tests), jsonwebtoken, bcryptjs, Jest, Supertest.

**Database** You can test the database using Postgres Localy 

## Data model

```
User 1───* Vulnerability *───1 Asset 1───* Incident *───1 User
     (assignedTo)                              (reportedBy)
```

| Table | Fields |
|---|---|
| Users | id, name, email (unique), password (bcrypt hash), role (`member`/`captain`), tokenVersion |
| Assets | id, hostname, ipAddress (unique, valid IP), operatingSystem, services, priority (`critical`/`high`/`low`) |
| Vulnerabilities | id, assetId, assignedTo, title, description, severity (`low`/`medium`/`high`/`critical`), status (`open`/`patched`/`accepted`) |
| Incidents | id, assetId, reportedBy, type, description, detectedAt, status (`open`/`contained`/`resolved`) |

Deleting an asset also deletes its vulnerabilities and incidents.

## Getting started (local)

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env      # then set JWT_SECRET to a long random string
npm run seed              # resets the DB and loads sample users, assets, vulns, incidents
npm run dev               # or: npm start  -> http://localhost:3000
npm test                  # runs the test suite (uses an in-memory DB)
```

If you want to test Localy with Postgres instead of SQL lite you will need to uncommont. 

Locally the app stores data in a SQLite file (`database.sqlite`). If you have a database file from an older version, run `npm run seed` again so the new `tokenVersion` column is created.

Sample logins after seeding (password `Password123!`):

| Email | Role |
|---|---|
| `captain@blueteam.local` | captain |
| `alex@blueteam.local` | member |
| `sam@blueteam.local` | member |

### Running locally with PostgreSQL

SQLite is fine for day-to-day work, but production on Render uses PostgreSQL. Test against Postgres before you deploy.

**1. Install and start PostgreSQL** (pick one):

- **Postgres.app (macOS, easiest):** download it from https://postgresapp.com, open it, and click **Initialize** (or **Start**). To get the command-line tools, run:
  ```bash
  sudo mkdir -p /etc/paths.d && echo /Applications/Postgres.app/Contents/Versions/latest/bin | sudo tee /etc/paths.d/postgresapp
  ```
  then open a new terminal.
- **Homebrew:** `brew install postgresql@17 && brew services start postgresql@17`
- **Docker:** `docker run --name blue-team-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:17`

**2. Create the databases**: one for the app and one for tests. The tests wipe their database, so keep them separate.

```bash
createdb blue_team_ops
createdb blue_team_ops_test
```

With Docker, run them inside the container instead: `docker exec blue-team-pg createdb -U postgres blue_team_ops` (and the same for `blue_team_ops_test`).

**3. Point the app at Postgres.** Add this line to `.env`:

```bash
# Postgres.app / Homebrew (connects as your macOS user, no password):
DATABASE_URL=postgres://localhost:5432/blue_team_ops
# Docker:
# DATABASE_URL=postgres://postgres:postgres@localhost:5432/blue_team_ops
```

When `DATABASE_URL` is set, the app uses Postgres instead of SQLite. Leave `DB_SSL` unset for a local database.

**4. Seed and run:**

```bash
npm run seed     # creates the tables in Postgres and loads the sample data
npm run dev      # http://localhost:3000
```

Check that it works: `curl localhost:3000/api/health`, or run the Postman collection with `baseUrl` set to `http://localhost:3000`. To look at the data directly: `psql blue_team_ops -c 'SELECT id, email, role FROM "Users";'`

**5. Run the test suite against Postgres:**

```bash
npm run test:pg
```

This uses `postgres://localhost:5432/blue_team_ops_test` by default. For a different URL (e.g. Docker with a password), set it yourself:

```bash
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/blue_team_ops_test npm run test:pg
```

To go back to SQLite, delete or comment out `DATABASE_URL` in `.env`. Plain `npm test` always uses in-memory SQLite.

### Environment variables

| Name | Required | Description |
|---|---|---|
| `JWT_SECRET` | yes | Secret used to sign tokens. Use a long random string. |
| `JWT_EXPIRES_IN` | no | Token lifetime, default `12h`. |
| `PORT` | no | Default `3000`. Render sets this automatically. |
| `DATABASE_URL` | production | PostgreSQL connection string. When set, it is used instead of SQLite. |
| `DB_SSL` | no | `true` when connecting with an external Postgres URL (e.g. seeding Render's DB from your laptop). |
| `DB_STORAGE` | no | SQLite file path for local development, default `database.sqlite`. |
| `TEST_DATABASE_URL` | no | Runs the test suite against this PostgreSQL database instead of in-memory SQLite. Its data is wiped. |

## Deploying to Render

The repo includes a [`render.yaml`](render.yaml) Blueprint that creates the web service and a PostgreSQL database and connects them.

1. Push the repo to GitHub.
2. In Render, choose **New → Blueprint** and select the repo. Render creates `blue-team-ops-api` and `blue-team-ops-db`, sets `DATABASE_URL`, and generates a random `JWT_SECRET`.
3. Build command: `npm ci`. Start command: `npm start`. Health check: `/api/health`.
4. On first start the tables are created automatically.
5. **Optional, to load sample data:** copy the database's **External Database URL** from Render, then run this on your machine:
   ```bash
   DATABASE_URL='<external url>' DB_SSL=true npm run seed
   ```
   Warning if you run `npm run seed` this wipes the database first.

**Setting it up by hand instead of using the Blueprint:**

1. **New → Postgres**: create a database in the same region you'll use for the web service. When it's ready, copy its **Internal Database URL**.
2. **New → Web Service**: pick the repo. Build command `npm ci`, start command `npm start`.
3. Under **Environment**, add:
   - `DATABASE_URL`: the Internal Database URL from step 1
   - `JWT_SECRET`: a long random string (e.g. from `openssl rand -hex 32`)
   - `NODE_ENV`: `production`
4. Deploy. The logs should end with `Blue Team Ops API running...`.

If `DATABASE_URL` is missing, the app refuses to start in production and says so in the logs. Without it, the app would fall back to SQLite, which loses its data on every deploy and whose native module doesn't load on Render. Data in Postgres is kept across deploys and restarts.

## Authentication guide

1. **Register**: `POST /api/auth/register` with `{ "name", "email", "password" }` (password at least 8 characters). New accounts are always `member`; a `role` in the body is ignored.
2. **Log in**: `POST /api/auth/login` with `{ "email", "password" }`. Both register and login return:
   ```json
   { "user": { "id": 2, "name": "Alex Member", "email": "alex@blueteam.local", "role": "member", "createdAt": "...", "updatedAt": "..." },
     "token": "eyJhbGciOi..." }
   ```
3. **Use the token**: send `Authorization: Bearer <token>` on every request except register, login, and health.
4. **Log out**: `POST /api/auth/logout`. This invalidates every token the user holds, on every device. Using an old token afterwards returns `401`.
5. Tokens also expire after `JWT_EXPIRES_IN` (default 12 hours). Role changes take effect right away, because the user is reloaded from the database on every request.

```bash
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alex@blueteam.local","password":"Password123!"}' | jq -r .token)

curl "localhost:3000/api/vulnerabilities?severity=critical&status=open" \
  -H "Authorization: Bearer $TOKEN"
```

## Roles and permissions

| Action | Member | Captain |
|---|---|---|
| View assets, vulnerabilities, incidents, users, stats | 
| Create / update / delete assets | 
| Log a vulnerability | (always assigned to themselves) |  (can assign to anyone) |
| Update a vulnerability | Only if assigned to them | Any |
| Reassign a vulnerability or move it to another asset | 
| Delete a vulnerability | 
| Report an incident | (`reportedBy` is always themselves) | 
| Update an incident | Only if they reported it | Any (can also change its asset) |
| Delete an incident | 
| Change a user's role |

New accounts are always members. A captain promotes users with `PATCH /api/users/:id/role`.

## Endpoints

All routes except register, login, and health require `Authorization: Bearer <token>`.

### Auth

| Method | Path | Access | Body | Success |
|---|---|---|---|---|
| POST | `/api/auth/register` | Public | `name`, `email`, `password` | `201` `{ user, token }` |
| POST | `/api/auth/login` | Public | `email`, `password` | `200` `{ user, token }` |
| GET | `/api/auth/me` | Logged in | none | `200` `{ user }` |
| POST | `/api/auth/logout` | Logged in | none | `200` `{ message: "Logged out" }` |
| GET | `/api/health` | Public | none | `200` `{ status: "ok" }` |

### Users

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/users` | Logged in | Array of users (no passwords) |
| GET | `/api/users/:id` | Logged in | One user plus `assignedVulnerabilities` |
| PATCH | `/api/users/:id/role` | Captain | Body `{ "role": "member" \| "captain" }` |

### Assets

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/assets` | Logged in | Paginated. Query: `priority`, `search`, `page`, `limit` |
| GET | `/api/assets/:id` | Logged in | |
| GET | `/api/assets/:id/vulnerabilities` | Logged in | Open vulnerabilities on that machine (array) |
| GET | `/api/assets/:id/incidents` | Logged in | Incident history for that machine, newest first (array) |
| POST | `/api/assets` | Captain | Required `hostname`, `ipAddress`. Optional `operatingSystem`, `services`, `priority` |
| PUT | `/api/assets/:id` | Captain | Any of the fields above |
| DELETE | `/api/assets/:id` | Captain | `204`; also deletes its vulns and incidents |

### Vulnerabilities

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/vulnerabilities` | Logged in | Paginated, most severe first. Query: `severity`, `status`, `assetId`, `assignedTo` (id or `me`), `search`, `page`, `limit` |
| GET | `/api/vulnerabilities/:id` | Logged in | Includes `Asset` and `assignee` |
| POST | `/api/vulnerabilities` | Logged in | Required `assetId`, `title`, `severity`. Optional `description`, `status`; captains may set `assignedTo` |
| PUT | `/api/vulnerabilities/:id` | Assignee or captain | Members: `title`, `description`, `severity`, `status`. Captains can also set `assetId`, `assignedTo` |
| DELETE | `/api/vulnerabilities/:id` | Captain | `204` |

### Incidents

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/incidents` | Logged in | Paginated, newest first. Query: `status`, `assetId`, `reportedBy` (id or `me`), `search`, `page`, `limit` |
| GET | `/api/incidents/:id` | Logged in | Includes `Asset` and `reporter` |
| POST | `/api/incidents` | Logged in | Required `assetId`, `type`. Optional `description`, `status`, `detectedAt` |
| PUT | `/api/incidents/:id` | Reporter or captain | `type`, `description`, `status`, `detectedAt`; captains can also set `assetId` |
| DELETE | `/api/incidents/:id` | Captain | `204` |

### Stats

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/stats` | Logged in | Counts of assets by priority, vulnerabilities by status and open ones by severity, incidents by status, and the caller's own open work |

### Pagination and search

List endpoints for assets, vulnerabilities, and incidents return:

```json
{
  "data": [ ... ],
  "pagination": { "page": 1, "limit": 20, "total": 25, "totalPages": 2 }
}
```

- `page` defaults to 1. `limit` defaults to 20, maximum 100. Invalid values return `400`.
- `search` is a case-insensitive "contains" match. It checks hostname, IP, OS, and services for assets; title and description for vulnerabilities; type and description for incidents.
- Example: `GET /api/vulnerabilities?assignedTo=me&status=open&search=ssh&page=1&limit=10`

## Error responses

All errors are JSON: `{ "error": "message" }` (validation errors also include `details`).

| Code | When |
|---|---|
| 400 | Missing or invalid fields (unknown severity, bad IP address, bad JSON, unknown or non-numeric `assetId`, bad `page`/`limit`) |
| 401 | Missing, invalid, or expired token; token used after logout; wrong login |
| 403 | Logged in but not allowed (wrong role or not the owner) |
| 404 | Record or route not found |
| 409 | Duplicate email or IP address |
| 500 | Unexpected server error (no details are leaked) |

## Testing

```bash
npm test
```

| File | Covers |
|---|---|
| `tests/auth.test.js` | Register, login, password hashing, duplicate email, 401s |
| `tests/logout.test.js` | `/me`, logout invalidation, forged and expired tokens |
| `tests/authorization.test.js` | Captain vs member permissions, ownership of vulns and incidents, role changes |
| `tests/features.test.js` | Pagination, search, filters, relationship endpoints, stats, edge cases |
| `tests/validation.test.js` | Validation errors, 404s, bad JSON, severity sorting |

## Security notes

- Passwords are hashed with bcrypt and never returned by the API.
- Login gives the same error for a wrong email or a wrong password.
- Logout bumps a per-user `tokenVersion` stored in the database, so revoked tokens stay revoked after a server restart.
- Request bodies are filtered to allowed fields, so users can't set their own role, `reportedBy`, or `assignedTo`.
- Ids are validated before any query, so bad input returns `400` or `404`, never `500`.
- `helmet` sets secure HTTP headers, and request bodies are size-limited.
