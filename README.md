<div align="center">

# SwiggyGo Backend

**A lightweight Node.js backend that bridges a mobile app to Swiggy's MCP API — handling OAuth, session management, and Instamart operations.**

[![Node.js](https://img.shields.io/badge/Node.js-ESM-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)

</div>

---

## Overview

SwiggyGo Backend orchestrates the Swiggy OAuth 2.1 + PKCE flow, manages user session tokens, and exposes a clean REST API for the SwiggyGo mobile app. It acts as a trusted intermediary — the mobile app never holds Swiggy credentials directly.

```
Mobile App  ──►  SwiggyGo Backend  ──►  Swiggy MCP API
                   (this repo)
```

**Key responsibilities:**
- Run the OAuth 2.1 + PKCE handshake with Swiggy
- Issue and verify backend JWTs for the mobile session
- Proxy Instamart operations (search, cart) using stored Swiggy tokens

---

## Features

- **Swiggy OAuth 2.1 + PKCE** — Secure auth flow with CSRF state validation and code challenge
- **Polling-based auth** — Mobile app polls for session status; no webhooks required
- **JWT session management** — 30-day backend tokens, decoupled from Swiggy token lifecycle
- **Instamart API** — Addresses, product search, and full cart management (add, update, clear)
- **Pluggable storage** — In-memory by default; swap to Redis or DynamoDB via `STORAGE_TYPE` env var
- **Extensible module system** — MCP client supports any Swiggy module (`im`, `dineout`, etc.)

---

## Prerequisites

- **Node.js** v18 or higher
- A registered Swiggy OAuth application (client ID + redirect URI)

---

## Installation

```bash
# Clone the repository
git clone https://github.com/your-username/SwiggyGoBackend.git
cd SwiggyGoBackend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your Swiggy credentials
```

---

## Configuration

| Variable              | Required | Default                          | Description                                  |
|-----------------------|----------|----------------------------------|----------------------------------------------|
| `PORT`                | No       | `3000`                           | Port the server listens on                   |
| `BASE_URL`            | No       | `http://localhost:3000`          | Public base URL (used in logs)               |
| `SWIGGY_CLIENT_ID`    | **Yes**  | —                                | OAuth client ID from Swiggy                  |
| `SWIGGY_REDIRECT_URI` | **Yes**  | —                                | Must match your registered redirect URI      |
| `SWIGGY_SCOPES`       | No       | `mcp:tools mcp:resources mcp:prompts` | OAuth scopes to request               |
| `JWT_SECRET`          | **Yes**  | `dev-secret-key-change-me`       | Secret for signing backend JWTs — change in prod |
| `STORAGE_TYPE`        | No       | `memory`                         | Storage backend (`memory` \| `redis` \| `dynamo`) |

---

## Running the Server

```bash
# Development (auto-restart on file change)
npm run dev

# Production
npm start
```

---

## API Reference

### Authentication

#### `POST /auth/start-auth`

Initiates the Swiggy OAuth flow. Returns a session ID and the URL to open in a browser.

```bash
curl -X POST http://localhost:3000/auth/start-auth
```

```json
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "authorizeUrl": "https://mcp.swiggy.com/auth/authorize?..."
}
```

**Flow:** Open `authorizeUrl` in a browser/WebView. The user logs into Swiggy. The backend handles the callback automatically.

---

#### `GET /auth/status/:sessionId`

Polls for auth completion. Call every 1–2 seconds until `status` is `AUTHENTICATED` or `FAILED`.

```bash
curl http://localhost:3000/auth/status/550e8400-e29b-41d4-a716-446655440000
```

```json
{
  "sessionId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "AUTHENTICATED",
  "userId": "swiggy_109182395",
  "backendToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

> Store `backendToken` in secure storage (e.g., Expo SecureStore). It is the credential for all subsequent requests.

---

#### `GET /auth/me`

Verifies the backend JWT and returns the authenticated user identity.

```bash
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer <backendToken>"
```

```json
{
  "userId": "swiggy_109182395",
  "authenticated": true
}
```

---

### Instamart

All Instamart endpoints require `Authorization: Bearer <backendToken>`.

#### `GET /instamart/addresses`

Fetches the user's saved delivery addresses.

```json
{
  "addresses": [
    {
      "id": "330111319",
      "line": "Near Ice Factory, Udaipur...",
      "tag": "Home",
      "category": "Home",
      "phone": "****2847"
    }
  ]
}
```

---

#### `GET /instamart/search?query=&addressId=`

Searches for products available at a delivery address.

```bash
curl "http://localhost:3000/instamart/search?query=bread&addressId=330111319" \
  -H "Authorization: Bearer <backendToken>"
```

```json
{
  "products": [
    {
      "id": "FHE2WYCCT3",
      "name": "Amool Atta Brown Bread",
      "brand": "Amool",
      "variations": [
        {
          "spinId": "9FVDL893A9",
          "quantity": "400 g",
          "price": 40,
          "mrp": 40,
          "isAvailable": true,
          "imageUrl": "https://..."
        }
      ]
    }
  ],
  "message": "Found 41 products matching \"bread\"."
}
```

---

#### `GET /instamart/cart?addressId=`

Returns the current cart with a full bill breakdown.

```json
{
  "total": "₹528",
  "items": [
    { "spinId": "A7SWFU7BSD", "name": "Paper Boat Zero Sugar Peach", "quantity": 1, "price": 60, "mrp": 60 }
  ],
  "billBreakdown": [
    { "label": "Item Total", "value": "₹520.00" },
    { "label": "Handling Fee", "value": "₹8.00" },
    { "label": "Delivery Partner Fee", "value": "FREE" }
  ],
  "toPay": "₹528",
  "address": { "id": "330111319", "line": "Near Ice Factory...", "area": "Ganga Gali" }
}
```

---

#### `POST /instamart/cart/add`

Appends an item to the cart. The backend fetches the current cart, merges the item, and writes back atomically — the frontend does not need to manage cart state.

```bash
curl -X POST http://localhost:3000/instamart/cart/add \
  -H "Authorization: Bearer <backendToken>" \
  -H "Content-Type: application/json" \
  -d '{ "spinId": "9FVDL893A9", "quantity": 1, "addressId": "330111319" }'
```

Returns the updated cart (same shape as `GET /instamart/cart`).

---

#### `POST /instamart/cart/update`

Replaces the entire cart. Send an empty `items` array to clear the cart.

```bash
curl -X POST http://localhost:3000/instamart/cart/update \
  -H "Authorization: Bearer <backendToken>" \
  -H "Content-Type: application/json" \
  -d '{ "items": [{ "spinId": "9FVDL893A9", "quantity": 2 }], "addressId": "330111319" }'
```

---

### Error Handling

| Status | Code                   | Meaning                                               | Action                              |
|--------|------------------------|-------------------------------------------------------|-------------------------------------|
| `401`  | `SWIGGY_AUTH_REQUIRED` | Backend has no Swiggy token for this user             | Restart OAuth flow (`/auth/start-auth`) |
| `401`  | —                      | Backend JWT is invalid or expired                     | Clear stored token, redirect to login |
| `404`  | —                      | Session not found or expired                          | Restart OAuth flow                  |
| `400`  | —                      | Missing required query params or body fields          | Check request shape                 |

---

## Project Structure

```
src/
├── index.js                        # Express app entry point
├── config/
│   └── env.js                      # Validated config from environment
├── routes/
│   ├── auth.routes.js              # OAuth + session endpoints
│   └── instamart.routes.js         # Instamart endpoints
├── middleware/
│   └── auth.middleware.js          # JWT verification + Swiggy token injection
├── services/
│   ├── auth/
│   │   ├── auth.service.js         # OAuth flow orchestration
│   │   ├── jwt.service.js          # JWT sign + verify (jose)
│   │   ├── session.service.js      # Session state machine
│   │   └── swiggy-token.service.js # Token exchange with Swiggy
│   └── instamart/
│       └── instamart.service.js    # Cart + search business logic
├── lib/
│   ├── mcp.client.js               # JSON-RPC client for Swiggy MCP API
│   └── pkce.js                     # PKCE challenge generation (S256)
└── storage/
    ├── index.js                    # Domain-aware storage factory
    ├── interfaces/
    │   └── IStorageProvider.js     # Provider interface
    └── providers/
        └── MemoryProvider.js       # In-memory implementation with TTL
```

---

## Auth Flow Sequence

```
Mobile App          SwiggyGo Backend       Swiggy OAuth
     │                     │                     │
     │── POST /start-auth ──►                    │
     │◄── { sessionId, authorizeUrl } ───────────│
     │                     │                     │
     │   [open authorizeUrl in browser]           │
     │                                ──────────►│
     │                                ◄──────────│ user logs in
     │                     │◄── GET /auth/callback?code&state
     │                     │──── exchange code ──►│
     │                     │◄─── access_token ────│
     │── GET /status/:id ──►                     │
     │◄── { status: AUTHENTICATED, backendToken } │
     │                     │                     │
     │── GET /instamart/* ──►                    │
     │  (Authorization: Bearer backendToken)      │
```

---

## License

ISC — see [LICENSE](LICENSE) for details.
