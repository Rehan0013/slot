# Slot Tracker REST API (`v1`)

Base URL: `/api/v1`

All API responses use a consistent JSON envelope. Protected routes require an `Authorization: Bearer <accessToken>` header obtained from `POST /api/v1/auth/login` or `POST /api/v1/auth/refresh`.

---

## Response Format

### Success
```json
{
  "success": true,
  "data": {},
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 42,
      "totalPages": 3
    }
  }
}
```
(`meta` is included on paginated list endpoints.)

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Return date must be after investment date.",
    "details": [
      {
        "path": "returnDate",
        "message": "Return date must be after investment date."
      }
    ]
  }
}
```

### Standard Status Codes
- `200 OK` — Successful read, update, or action
- `201 Created` — Resource created (`POST /slots`, `POST /slots/:id/payments`)
- `400 Bad Request` — Validation failure (`VALIDATION_ERROR`), invalid JSON (`INVALID_JSON`), or invalid ID
- `401 Unauthorized` — Missing/invalid/expired/revoked Bearer token or invalid credentials
- `403 Forbidden` — Insufficient permissions or ownership check failure
- `404 Not Found` — Resource does not exist
- `409 Conflict` — Duplicate unique key
- `429 Too Many Requests` — Rate limit exceeded (includes `Retry-After` and `X-RateLimit-*` headers)
- `500 Internal Server Error` — Unexpected server error

---

## CORS

All `/api/v1/*` routes support Cross-Origin Resource Sharing (CORS) and `OPTIONS` preflight requests (`204 No Content`):
- Allowed methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`
- Allowed headers: `Content-Type, Authorization, X-Requested-With`
- Exposed headers: `X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After`
- `Access-Control-Allow-Origin`: `*` by default, or set `CORS_ALLOWED_ORIGINS` (comma-separated origins) in `.env` to restrict allowed origins.

---

## Rate Limiting

Auth endpoints are rate-limited per client IP:
- `POST /api/v1/auth/login`: 10 requests / 60s
- `POST /api/v1/auth/refresh`: 20 requests / 60s
- `POST /api/v1/auth/logout`: 20 requests / 60s

Responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` headers.

---

## Endpoints

### 1. Health Check
`GET /api/v1/health` *(Public)*

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-12-28T12:40:00.000Z"
  }
}
```

---

### 2. Authentication

#### Login
`POST /api/v1/auth/login` *(Public, Rate-limited)*

**Request**
```json
{
  "username": "admin",
  "password": "your-password"
}
```

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "664f1c2e8f1b2c0012a4b5c6",
      "name": "Admin User",
      "username": "admin",
      "role": "admin",
      "createdAt": "2026-05-20T10:00:00.000Z"
    },
    "accessToken": "<jwt-access-token>",
    "refreshToken": "<jwt-refresh-token>",
    "tokenType": "Bearer",
    "expiresIn": 3600
  }
}
```

#### Refresh Access Token
`POST /api/v1/auth/refresh` *(Public with valid refresh token, Rate-limited; rotates refresh token)*

**Request**
```json
{
  "refreshToken": "<jwt-refresh-token>"
}
```

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "664f1c2e8f1b2c0012a4b5c6",
      "name": "Admin User",
      "username": "admin",
      "role": "admin",
      "createdAt": "2026-05-20T10:00:00.000Z"
    },
    "accessToken": "<new-jwt-access-token>",
    "refreshToken": "<new-jwt-refresh-token>",
    "tokenType": "Bearer",
    "expiresIn": 3600
  }
}
```

#### Logout
`POST /api/v1/auth/logout` *(Protected: `Bearer <accessToken>`, Rate-limited)*

Revokes the current access token and optionally the supplied refresh token.

**Request** *(optional body)*
```json
{
  "refreshToken": "<jwt-refresh-token>"
}
```

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "loggedOut": true
  }
}
```

#### Get Current User
`GET /api/v1/auth/me` *(Protected: `Bearer <accessToken>`)*

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "664f1c2e8f1b2c0012a4b5c6",
      "name": "Admin User",
      "username": "admin",
      "role": "admin",
      "createdAt": "2026-05-20T10:00:00.000Z"
    }
  }
}
```

---

### 3. Slots

#### List Slots
`GET /api/v1/slots` *(Protected)*

**Query Parameters**
- `page` (integer >= 1, default `1`)
- `limit` (integer 1–100, default `20`)
- `status` (`ACTIVE` | `COMPLETED` | `OVERDUE`, optional)
- `type` (`FIX` | `NON_FIX`, optional)
- `search` (matches `investorName` or `mobileNo`, optional)
- `syncStatus` (`true` | `false`, default `true`)

**Example Request**
`GET /api/v1/slots?page=1&limit=10&type=FIX&status=ACTIVE`

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "6650a1b2c3d4e5f60718293a",
        "type": "FIX",
        "quantity": 2,
        "investorName": "Aarav Sharma",
        "mobileNo": "9876543210",
        "investmentDate": "2026-10-01T00:00:00.000Z",
        "returnDate": "2026-12-30T00:00:00.000Z",
        "amount": 20000,
        "returnAmount": 26000,
        "tdsPaid": 340,
        "netReturnAmount": 25660,
        "status": "ACTIVE",
        "createdAt": "2026-10-01T08:30:00.000Z",
        "updatedAt": "2026-10-01T08:30:00.000Z"
      }
    ]
  },
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

#### Create Slot
`POST /api/v1/slots` *(Protected)*

**Request**
```json
{
  "type": "FIX",
  "quantity": 2,
  "investorName": "Aarav Sharma",
  "mobileNo": "9876543210",
  "investmentDate": "2026-11-01",
  "returnDate": "2027-01-30",
  "amount": 20000,
  "returnAmount": 26000
}
```

**Response (`201 Created`)**
```json
{
  "success": true,
  "data": {
    "slot": {
      "id": "6650a1b2c3d4e5f60718293b",
      "type": "FIX",
      "quantity": 2,
      "investorName": "Aarav Sharma",
      "mobileNo": "9876543210",
      "investmentDate": "2026-11-01T00:00:00.000Z",
      "returnDate": "2027-01-30T00:00:00.000Z",
      "amount": 20000,
      "returnAmount": 26000,
      "tdsPaid": 0,
      "netReturnAmount": 26000,
      "status": "ACTIVE",
      "createdAt": "2026-12-28T12:45:00.000Z",
      "updatedAt": "2026-12-28T12:45:00.000Z"
    }
  }
}
```

#### Get Slot Details
`GET /api/v1/slots/:id` *(Protected)*

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "slot": {
      "id": "6650a1b2c3d4e5f60718293b",
      "type": "FIX",
      "quantity": 2,
      "investorName": "Aarav Sharma",
      "mobileNo": "9876543210",
      "investmentDate": "2026-11-01T00:00:00.000Z",
      "returnDate": "2027-01-30T00:00:00.000Z",
      "amount": 20000,
      "returnAmount": 26000,
      "tdsPaid": 0,
      "netReturnAmount": 26000,
      "status": "ACTIVE",
      "createdAt": "2026-12-28T12:45:00.000Z",
      "updatedAt": "2026-12-28T12:45:00.000Z"
    },
    "payments": []
  }
}
```

#### Update Slot
`PATCH /api/v1/slots/:id` *(Protected)*

Accepts any subset of `type`, `quantity`, `investorName`, `mobileNo`, `investmentDate`, `returnDate`, `amount`, `returnAmount`, `status`.

**Request**
```json
{
  "returnAmount": 27000,
  "status": "COMPLETED"
}
```

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "slot": {
      "id": "6650a1b2c3d4e5f60718293b",
      "type": "FIX",
      "quantity": 2,
      "investorName": "Aarav Sharma",
      "mobileNo": "9876543210",
      "investmentDate": "2026-11-01T00:00:00.000Z",
      "returnDate": "2027-01-30T00:00:00.000Z",
      "amount": 20000,
      "returnAmount": 27000,
      "tdsPaid": 0,
      "netReturnAmount": 27000,
      "status": "COMPLETED",
      "createdAt": "2026-12-28T12:45:00.000Z",
      "updatedAt": "2026-12-28T12:46:00.000Z"
    }
  }
}
```

#### Toggle Slot Completion
`POST /api/v1/slots/:id/toggle` *(Protected)*

Toggles `COMPLETED` ↔ `ACTIVE` (or `OVERDUE` if `returnDate` has passed).

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "slot": {
      "id": "6650a1b2c3d4e5f60718293b",
      "type": "FIX",
      "quantity": 2,
      "investorName": "Aarav Sharma",
      "mobileNo": "9876543210",
      "investmentDate": "2026-11-01T00:00:00.000Z",
      "returnDate": "2027-01-30T00:00:00.000Z",
      "amount": 20000,
      "returnAmount": 27000,
      "tdsPaid": 0,
      "netReturnAmount": 27000,
      "status": "ACTIVE",
      "createdAt": "2026-12-28T12:45:00.000Z",
      "updatedAt": "2026-12-28T12:47:00.000Z"
    }
  }
}
```

#### Delete Slot
`DELETE /api/v1/slots/:id` *(Protected)*

Deletes the slot and all associated payments.

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "deletedId": "6650a1b2c3d4e5f60718293b",
    "deletedPaymentsCount": 1
  }
}
```

---

### 4. Payments

#### List All Payments
`GET /api/v1/payments` *(Protected)*

**Query Parameters**
- `page` (integer >= 1, default `1`)
- `limit` (integer 1–100, default `20`)
- `slotId` (24-char ObjectId, optional)
- `type` (`TDS` | `BOOKING`, optional)

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "6650a2c4d5e6f708192a3b4c",
        "slotId": "6650a1b2c3d4e5f60718293a",
        "type": "TDS",
        "amount": 340,
        "paidAt": "2026-12-28T12:00:00.000Z",
        "note": "Marked Paid",
        "createdAt": "2026-12-28T12:00:00.000Z"
      }
    ]
  },
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

#### List Payments for a Slot
`GET /api/v1/slots/:id/payments` *(Protected)*

**Query Parameters**: `page`, `limit`, `type` (`TDS` | `BOOKING`)

**Response (`200 OK`)**: Same paginated envelope as `GET /api/v1/payments`.

#### Record Payment for a Slot
`POST /api/v1/slots/:id/payments` *(Protected)*

**Request**
```json
{
  "type": "TDS",
  "amount": 340,
  "paidAt": "2026-12-28T12:00:00.000Z",
  "note": "Marked Paid"
}
```

**Response (`201 Created`)**
```json
{
  "success": true,
  "data": {
    "payment": {
      "id": "6650a2c4d5e6f708192a3b4c",
      "slotId": "6650a1b2c3d4e5f60718293a",
      "type": "TDS",
      "amount": 340,
      "paidAt": "2026-12-28T12:00:00.000Z",
      "note": "Marked Paid",
      "createdAt": "2026-12-28T12:00:00.000Z"
    }
  }
}
```

#### Delete Payment
`DELETE /api/v1/payments/:paymentId` *(Protected)*

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "deletedId": "6650a2c4d5e6f708192a3b4c",
    "slotId": "6650a1b2c3d4e5f60718293a"
  }
}
```

---

### 5. Analytics

#### Portfolio Analytics Overview
`GET /api/v1/analytics` *(Protected)*

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "summary": {
      "totalSlots": 1,
      "activeCount": 1,
      "completedCount": 0,
      "overdueCount": 0,
      "fixCount": 1,
      "nonFixCount": 0,
      "totalInvested": 20000,
      "totalReturn": 25660,
      "totalProfit": 5660,
      "roiMarginPercent": 28.3,
      "totalTdsCollected": 340,
      "totalBookingCollected": 0
    },
    "slots": [],
    "configs": {}
  }
}
```

---

### 6. Monthly Configurations

#### List Monthly Configurations
`GET /api/v1/monthly-configs` *(Protected)*

**Query Parameters**: `page` (default `1`), `limit` (default `20`, max `100`)

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "6650a3d5e6f708192a3b4d5e",
        "monthKey": "2026-11",
        "perSlotAmount": 10000,
        "investmentDate": "2026-11-01T00:00:00.000Z",
        "monthLabel": "November",
        "yearLabel": "2026"
      }
    ]
  },
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

#### Upsert Monthly Configuration
`PUT /api/v1/monthly-configs/:monthKey` *(Protected)*

`:monthKey` must be in `YYYY-MM` format (e.g., `2026-11`).

**Request**
```json
{
  "perSlotAmount": 10000,
  "investmentDate": "2026-11-01",
  "monthLabel": "November",
  "yearLabel": "2026"
}
```

**Response (`200 OK`)**
```json
{
  "success": true,
  "data": {
    "config": {
      "id": "6650a3d5e6f708192a3b4d5e",
      "monthKey": "2026-11",
      "perSlotAmount": 10000,
      "investmentDate": "2026-11-01T00:00:00.000Z",
      "monthLabel": "November",
      "yearLabel": "2026"
    }
  }
}
```
