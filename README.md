# Perfume Price Tracker — Full Stack JWT Application

**Web Application Development — continuation of HW3**

A three-service full-stack application built on the original **My Perfume Collection**: Flask REST API + PostgreSQL 17 + React/Vite, launched with Docker Compose. Users can sign up, log in, edit their profile, and perform full CRUD on perfumes. The earlier retailers, price offers, relational endpoints and cheapest-offer functionality are retained.

> **Scope:** Prices added to the database are maintained manually. Automated web scraping/Playwright and decant pricing are future enhancements, **not** part of this submission. All entries labelled *Demo* are synthetic test data, not real retail prices.

## Assignment checklist

| Requirement | Implementation |
|---|---|
| ≥ 3 entities | 5 tables: `users`, `user_profiles`, `postgres_sabog_table`, `retailers`, `price_offers` |
| One-to-one | `users.id` ↔ `user_profiles.user_id` (PK + FK, cascade delete) |
| One-to-many | Perfume → price offers; retailer → price offers |
| Many-to-many | Perfumes ↔ retailers through `price_offers` junction table |
| ≥ 10 records **in every table** | Idempotent `seed.py` creates 10 demo users, 10 profiles, 10 perfumes, 10 retailers and 20 offers on backend startup (plus preserved existing rows) |
| Full CRUD | Existing Perfumes / Retailers / Offers; auth user create/read/update/delete; profile POST/GET/PUT/PATCH/DELETE |
| Public GET | `/api/health`, `/api/retailers` and other retailer/offer GET endpoints; perfume list/details require JWT |
| Protected writes | All data-changing legacy endpoints use `@jwt_required()`. Signup/login are the necessary public POST exceptions. |
| JWT auth | `POST /api/auth/signup`, `POST /api/auth/login`, bearer access token, 4-hour expiry, token version revocation on password change/deletion |
| Frontend | `/login`, `/signup`, **protected `/profile`** and **protected `/perfumes`** |
| Profile features | Current username, display name, favorite fragrance family; change username and password |
| Frontend REST feature | Full Perfumes CRUD: add, list, edit, delete (with confirmation) |
| Async/error states | Loading, disabled buttons, server-side validation display, 401 logout and redirect |
| Docker Compose | Separate `frontend`, `backend`, `sabog_docker_db` services |
| Submission | This README, `API_DOCUMENTATION.md`, Postman collection in `postman/` |

## Entity relationship diagram

```mermaid
erDiagram
    USERS ||--o| USER_PROFILES : "has one profile"
    POSTGRES_SABOG_TABLE ||--o{ PRICE_OFFERS : "has offers"
    RETAILERS ||--o{ PRICE_OFFERS : "lists offers"
    USERS {
      int id PK
      varchar username UK
      text password_hash
      int token_version
    }
    USER_PROFILES {
      int user_id "PK, FK to users.id"
      varchar display_name
      varchar favorite_fragrance_family
    }
    POSTGRES_SABOG_TABLE {
      int id PK
      varchar brand
      varchar name
      varchar status
      int volume_ml
    }
    RETAILERS {
      int id PK
      varchar name UK
      text website_url
    }
    PRICE_OFFERS {
      int id PK
      int perfume_id FK
      int retailer_id FK
      int volume_ml
      numeric price_kzt
      boolean is_available
    }
```

- **1:1:** each profile belongs to exactly one user, with `user_id PRIMARY KEY`. Signup creates both in one transaction. Profiles can be deleted/recreated via authenticated CRUD.
- **1:N:** one perfume can have many offers; one retailer can list many offers.
- **M:N:** each retailer may sell many perfumes, and each perfume may be listed by many retailers, with `price_offers` as the associative entity. The composite unique constraint `(perfume_id, retailer_id, volume_ml)` prevents duplicate current offers.

## Folder structure

```text
my-perfume-collection/
├── app.py                    # Existing Flask API + JWT decorators
├── auth_routes.py            # JWT, signup/login, user and profile endpoints
├── db.py                     # All 5 table schemas; additive migration
├── seed.py                   # Idempotent sample data (10+ each table)
├── requirements.txt
├── Dockerfile
├── compose.yaml
├── .env.example              # Safe configuration example
├── .gitignore
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.js        # /api proxy to backend Docker service
│   ├── index.html
│   └── src/                  # React pages, JWT client, route protection
├── postman/
│   └── Perfume_Price_Tracker_JWT.postman_collection.json
├── API_DOCUMENTATION.md
└── README.md
```

## Run with Docker Compose

**Prerequisites:** Docker Desktop with Docker Compose. Node.js and Python do **not** need to be installed on your host.

1. From the project root, create `.env`:

   ```bash
   cp .env.example .env
   ```

2. Open `.env` and set a **private** PostgreSQL password and a random JWT signing key. Generate a key on your Mac:

   ```bash
   python3 -c "import secrets; print(secrets.token_hex(32))"
   ```

   Copy the output into `JWT_SECRET_KEY`. Keep `.env` private and **never upload it to GitHub**.

   **Upgrading an existing installation?** Preserve your original `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` values in `.env`. Changing them does **not** reconfigure an existing Postgres data volume and can break DB connections.

3. Start all three containers:

   ```bash
   docker compose up -d --build
   ```

4. Open **http://localhost:5173** for the React frontend; the API is at **http://localhost:5051**.

5. Go to **Sign up** and register a personal account. Log in, visit **My Perfumes** and **Profile**.

6. Inspect the containers and database:

   ```bash
   docker compose ps
   docker compose logs backend --tail 60
   docker compose exec sabog_docker_db psql -U perfume_user -d postgres_sabog_db -c "SELECT 'users' AS table_name, count(*) FROM users UNION ALL SELECT 'user_profiles', count(*) FROM user_profiles UNION ALL SELECT 'perfumes', count(*) FROM postgres_sabog_table UNION ALL SELECT 'retailers', count(*) FROM retailers UNION ALL SELECT 'price_offers', count(*) FROM price_offers;"
   ```

   If you configured a different database name or user, replace the corresponding `psql` flags.

The backend calls `init_db()` then `seed_db()` at startup. The process **creates missing tables and missing demo records** without deleting original data. A second launch does not duplicate the labelled demo entries.

**Data safety:** This archive deliberately **does not include** your original `.env`, `.git` directory or a database dump. The original PostgreSQL database exists in your local Docker volume, not inside the ZIP. **Never run `docker compose down -v`** if you want to keep that data. If you move the project to a different directory, Docker Compose may use a different project name and volume; restore/reuse the previous volume if you need the same real records.

## Frontend walkthrough

1. `/signup`: username (3–50 letters/digits/underscores) and password (8–128 characters).
2. `/login`: POST credentials, receive JWT, store token in browser `sessionStorage` for this educational application.
3. `/profile`: protected route, fetch logged-in user's details; update username, profile fields or password. A password change revokes the earlier JWT and requires new login.
4. `/perfumes`: protected route, list perfumes and create/edit/delete them through the existing Flask endpoints.
5. Logging out removes the token. On 401 / expired JWT the API client removes the token and protected pages redirect to `/login`.

The React route check is only a user interface convenience. **Flask independently validates JWT on every modifying API endpoint**, including requests sent via Postman. Username and password are never included in JWT payloads; passwords are stored as hashes.

## Testing with Postman

Import `postman/Perfume_Price_Tracker_JWT.postman_collection.json` into Postman. `baseUrl` defaults to `http://localhost:5051`.

Use **Run collection** (Collection Runner) **in the original request order**. There are **42 requests** covering:

- Public GET and rejection of a protected POST (and perfume GET) without a token;
- Signup, duplicate signup, invalid and valid login, JWT capture;
- User/profile read, full update, partial update, delete/recreate;
- All Perfume, Retailer, PriceOffer CRUD operations, plus SQL JOIN/cheapest;
- 404/409 handling, password change, revoked token, re-login and account cleanup.

Test data created by the collection uses unique `hw5_...` identifiers and is deleted near the end. It does not delete your actual saved perfumes or shops. **Do not run the cleanup requests on arbitrary real IDs**. All temporary IDs are captured from POST responses into collection variables.

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for all endpoints, JSON examples and HTTP status codes.

## Security notes and limitations

- Public signup/login are the **only unauthenticated POST endpoints**, because users need to create accounts and obtain a JWT.
- JWT access tokens expire after four hours. Password changes increment `token_version`, invalidating older tokens. Deleting an account also invalidates its tokens.
- Passwords use `werkzeug.security.generate_password_hash` and are never stored as plaintext.
- The ten seeded demo accounts have **random unknown passwords**. For actual login, create an account via Signup; there is no published shared demo credential.
- The token uses `sessionStorage` (tab-scoped and JavaScript-readable) for simplicity. A production application should add HTTPS, strong XSS defenses, rate-limiting, CSRF-safe HttpOnly cookies (if cookie-based auth), and admin/ownership authorization if multiple users will share the same database.
- Perfume data remains a **shared catalog**, consistent with the original application. All signed-in users can modify shared perfume records; account-specific perfume ownership is outside the homework scope.
- `PriceOffer` prices and availability are manually maintained; sample `Demo` offers are not verified market prices.
- JavaScript-based Vite dev server is used in the frontend service to keep the submission simple. Use a production build and web server in real deployment.

## Submission

Upload the source code to a GitHub repository (including `.env.example`, not `.env`) and submit its URL through Teams/assignment **Turn in** before the deadline.
