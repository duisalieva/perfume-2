# Perfume Price Tracker — REST API Documentation

**Base URL:** `http://localhost:5051/api` (Docker Compose backend). Frontend at `http://localhost:5173` proxies `/api` to the backend.

## Authentication

All legacy `POST`, `PUT`, and `DELETE` data mutations require an access token, as do new protected `PATCH` operations. **Exceptions:** `POST /auth/signup` and `POST /auth/login` are public so users can register and sign in. Public GET: `/health`, `/retailers` and price-offer catalog endpoints. **The main Perfumes GET routes require JWT**, as does the frontend feature. User and profile GET endpoints require JWT.

Login response contains `access_token`. Send it on protected requests as:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

| Status | Meaning |
|---|---|
| 200 | Read/updated/deleted successfully |
| 201 | Created successfully |
| 400 | Bad request/validation failure; some foreign-key failures |
| 401 | No token, invalid/expired/revoked token, or invalid login |
| 404 | Item not found |
| 409 | Duplicate username/name/offer or restricted retailer deletion |

JWT lifetime: 4 hours. Password updates invalidate earlier JWTs using user `token_version`. Passwords are stored as Werkzeug password hashes, never returned by API.

### Auth + user endpoints

| Method | Path | Auth | Details |
|---|---|---|---|
| POST | `/auth/signup` | No | Create `users` row and one-to-one `user_profiles` row together |
| POST | `/auth/login` | No | Check credentials, return `access_token` + user |
| GET | `/auth/me` | Yes | Return current user + profile display fields |
| PUT | `/auth/me` | Yes | Replace editable username |
| PATCH | `/auth/username` | Yes | Update username |
| PATCH | `/auth/password` | Yes | Verify old password; hash new password; revoke all old tokens |
| DELETE | `/auth/me` | Yes | Delete account and profile using database cascade |

**Signup**:

```http
POST /api/auth/signup
```
```json
{"username": "example_user", "password": "long_private_password"}
```

201 response contains `message` and `user`; no password or hash. Username: 3–50 ASCII letters/digits/underscores, case-insensitive uniqueness (normalized to lowercase). Password: 8–128 characters. Duplicate username: 409.

**Login**:

```http
POST /api/auth/login
```
```json
{"username": "example_user", "password": "long_private_password"}
```

200 response:

```json
{"access_token": "<JWT>", "user": {"id": 11, "username": "example_user", "display_name": "example_user", "favorite_fragrance_family": "", "created_at": "..."}}
```

The actual `id` depends on existing/seeded database rows. Wrong credentials: 401.

**Update username**:

```http
PATCH /api/auth/username
Authorization: Bearer <JWT>
```
```json
{"username": "example_renamed"}
```

**Change password**:

```http
PATCH /api/auth/password
Authorization: Bearer <JWT>
```
```json
{"current_password": "long_private_password", "new_password": "new_private_password"}
```

200: `{"message":"Password updated. Please log in again."}`. The previous JWT is revoked (next authenticated request returns 401). Wrong old password/new password same as old: 400.

### Profile CRUD (1:1 with user)

| Method | Path | Auth | Details |
|---|---|---|---|
| GET | `/profile` | Yes | Get own profile |
| POST | `/profile` | Yes | Create profile if none exists (after signup it already exists; 409 until deleted) |
| PUT | `/profile` | Yes | Update both profile fields |
| PATCH | `/profile` | Yes | Partially update one or both profile fields |
| DELETE | `/profile` | Yes | Delete own profile only (not user) |

Example for `PUT /api/profile`:

```json
{"display_name": "Fragrance Lover", "favorite_fragrance_family": "Woody"}
```

Profile fields are text up to 100 characters. After `DELETE /profile`, `POST /profile` recreates it. `user_profiles.user_id` is both PRIMARY KEY and FOREIGN KEY, ensuring each user has **at most one** profile.

## Existing catalog REST API (preserved)

### Perfumes (`postgres_sabog_table`)

| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/health` | No | Service health |
| GET | `/perfumes` | Yes | List all perfumes, optional legacy `status`, `low_stock` filters |
| GET | `/perfumes/<id>` | Yes | Get perfume by ID |
| POST | `/perfumes` | Yes | Create perfume, 201 |
| PUT | `/perfumes/<id>` | Yes | Replace perfume editable fields |
| DELETE | `/perfumes/<id>` | Yes | Delete perfume; its offers cascade |

POST or PUT full body example:

```json
{
  "brand": "Sample Brand",
  "name": "Sample Eau de Parfum",
  "concentration": "EDP",
  "volume_ml": 100,
  "remaining_ml": 80,
  "top_notes": "Bergamot",
  "heart_notes": "Rose",
  "base_notes": "Amber",
  "fragrance_family": "Floral",
  "status": "owned"
}
```

Required: non-empty `brand`, `name`, and a `status` in `owned`, `wishlist`, `want_to_test`. `volume_ml` must be positive integer if specified; `remaining_ml` must be nonnegative integer ≤ `volume_ml` and is only permitted for `owned`. Optional text notes must be strings if provided.

Existing optional filters supported for backward compatibility (not required by new assignment): `GET /perfumes?status=owned` and `GET /perfumes?low_stock=true` (current local source uses **≤ 30 ml** remaining). Perfume GET requests and all write operations require JWT; health/retailer GET endpoints remain public.

### Retailers

| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/retailers` | No | List retailers |
| GET | `/retailers/<id>` | No | Get one retailer |
| POST | `/retailers` | Yes | Create retailer |
| PUT | `/retailers/<id>` | Yes | Update retailer |
| DELETE | `/retailers/<id>` | Yes | Delete if no offers reference it; otherwise 409 |

Request for POST/PUT:

```json
{"name": "Example Retailer", "website_url": "https://example.com"}
```

`name` required, ≤150 characters and unique. `website_url` required, valid `http://` or `https://` URL. Duplicate name: 409.

### Price offers

| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/price-offers` | No | List all price offers |
| GET | `/price-offers/<id>` | No | Get one offer |
| POST | `/price-offers` | Yes | Create offer |
| PUT | `/price-offers/<id>` | Yes | Update full offer; updates `checked_at` |
| DELETE | `/price-offers/<id>` | Yes | Delete an offer |

Request for POST/PUT:

```json
{
  "perfume_id": 1,
  "retailer_id": 1,
  "volume_ml": 100,
  "price_kzt": 168000,
  "product_url": "https://goldapple.kz/82401500003-musc-ravageur",
  "is_available": true
}
```

The IDs above are examples; use actual values returned by GET endpoints. Numeric price must be >0 and fit `NUMERIC(12,2)`; bottle size and IDs must be positive integers; `product_url` must be HTTP(S); availability is boolean (defaults to `true`). Duplicate `(perfume_id, retailer_id, volume_ml)`: 409. Invalid foreign keys: 400. Price values may be serialized as decimal strings.

### Related endpoints (SQL JOIN)

| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/perfumes/<id>/offers` | No | Offers for perfume joined with retailer name and URL |
| GET | `/retailers/<id>/offers` | No | Offers for retailer joined with perfume brand and name |
| GET | `/perfumes/<id>/cheapest` | No | Cheapest **available** price offer for same volume as perfume |

The original `GET /perfumes/<id>/cheapest?volume_ml=100` query parameter remains supported for backward compatibility. Without `volume_ml`, the perfume's `volume_ml` is used. The endpoint compares matching volumes and `is_available=TRUE`, sorted by `price_kzt ASC`, returning the cheapest or 404 when no available offer exists. This optional legacy query parameter is **not** required by HW5.

## Data model & constraints

Five tables: `users` ↔ `user_profiles` (1:1); `postgres_sabog_table` → `price_offers` (1:N); `retailers` → `price_offers` (1:N); perfumes ↔ retailers through the offers junction (M:N). `price_offers` has `ON DELETE CASCADE` for perfume and `ON DELETE RESTRICT` for retailer. Removing a user cascades their profile. `seed.py` is additive/idempotent and provides at least 10 samples per table on startup.

## Postman collection

Import `postman/Perfume_Price_Tracker_JWT.postman_collection.json`. Set `baseUrl = http://localhost:5051`. Run all **42** requests in order via Collection Runner; the collection dynamically creates an account and disposable perfume/retailer/offer, stores IDs/JWT, verifies JWT authorization, updates/deletes records, changes password and verifies token revocation. The last requests clean up the temporary account and data.

**Do not publish tokens, passwords or `.env`**. Seeded accounts are not intentionally accessible with a universal password; register a fresh user for UI testing.
