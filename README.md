# Blue Team Ops API

A REST API that helps a defensive ("blue") team track its work during cyber defense competitions like the Palmetto Cyber Defense Competition. It keeps **assets**, **vulnerabilities**, and **incidents** in one place, with clear ownership of each task.

Built with Node.js, Express, Sequelize (SQLite), JWT authentication, and bcrypt. Tested with Jest and Supertest.

## Getting started

```bash
npm install
cp .env.example .env      # then set JWT_SECRET to a long random string
npm run seed              # optional: loads sample users, assets, vulns, incidents
npm run dev               # or: npm start
npm test                  # runs the test suite
```

Sample logins after seeding (password `Password123!`):
`captain@blueteam.local` (captain), `alex@blueteam.local` and `sam@blueteam.local` (members).

By default the app will run on `localhost:3000`

## API Documentation

You can find the API Documantion on Postman:

https://www.postman.com/jackcomputers-app-4301447/blue-team-ops?sideView=agentMode

## Roles

| Action 
|---
| View assets, vulnerabilities, incidents | 
| Create / edit / delete assets | 
| Log vulnerabilities and incidents | 
| Update a vulnerability | Only if assigned to them |
| Reassign a vulnerability 
| Update an incident | Only if they reported it | Any |
| Delete vulnerabilities / incidents |
| Change a user's role |

New accounts are always members. A captain promotes users with `PATCH /api/users/:id/role`.

## Endpoints

All routes except register, login, and health require `Authorization: Bearer <token>`.

| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/auth/me | Logged in |
| GET | /api/users | Logged in |
| PATCH | /api/users/:id/role | Captain |
| GET | /api/assets, /api/assets/:id | Logged in |
| GET | /api/assets/:id/vulnerabilities | Logged in (open vulns on one machine) |
| POST, PUT, DELETE | /api/assets, /api/assets/:id | Captain |
| GET | /api/vulnerabilities, /api/vulnerabilities/:id | Logged in |
| POST | /api/vulnerabilities | Logged in |
| PUT | /api/vulnerabilities/:id | Assignee or captain |
| DELETE | /api/vulnerabilities/:id | Captain |
| GET | /api/incidents, /api/incidents/:id | Logged in |
| POST | /api/incidents | Logged in |
| PUT | /api/incidents/:id | Reporter or captain |
| DELETE | /api/incidents/:id | Captain |

Filters: `GET /api/vulnerabilities?severity=critical&status=open&assetId=1&assignedTo=me` (results are sorted most severe first) and `GET /api/incidents?status=open&assetId=1`.

## Error responses

All errors are JSON: `{ "error": "message" }`.

| Code | When |
|---|---|
| 400 | Missing or invalid fields (unknown severity, bad IP address, bad JSON, unknown assetId) |
| 401 | Missing, invalid, or expired token; wrong login |
| 403 | Logged in but not allowed (wrong role or not the owner) |
| 404 | Record or route not found |
| 409 | Duplicate email or IP address |
| 500 | Unexpected server error (no details are leaked) |

## Security notes

- Passwords are hashed with bcrypt and never returned by the API.
- Login gives the same error for a wrong email or wrong password.
- Request bodies are filtered to allowed fields, so users can't set their own role, `reportedBy`, or `assignedTo`.
- `helmet` sets secure HTTP headers, and request bodies are size-limited.

## Example

```bash
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alex@blueteam.local","password":"Password123!"}' | jq -r .token)

curl "localhost:3000/api/vulnerabilities?severity=critical&status=open" \
  -H "Authorization: Bearer $TOKEN"
```
