# Phase 1 - Testing Guide

## Overview

Phase 1 introduces LDAP authentication, session management, and role-based dashboards.

## Setup Instructions

### 1. Configure Environment Variables

```bash
cp .env-example .env
```

Edit `.env` and configure:

- LDAP servers for each hospital
- JWT secrets
- Redis connection

### 2. Install Backend Dependencies

```bash
cd backend/api-gateway
npm install

# Install LDAP client
npm install ldapjs

# Install Joi for validation
npm install joi
```

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Start Backend

```bash
cd backend/api-gateway
npm run dev
```

Server should start on port 3000.

### 5. Start Frontend

```bash
cd frontend
npm run dev
```

Frontend should start on port 3001.

## Testing Authentication

### Option 1: Using Postman

1. Import `docs/Postman-Phase1.json` into Postman
2. Set base URL to `http://localhost:3000`
3. Run authentication tests

### Option 2: Using Login UI

1. Open http://localhost:3001/auth/login
2. Select hospital (HCK or HM6)
3. Enter credentials (test with demo account)
4. Verify redirect to appropriate dashboard

### Option 3: Using cURL

```bash
# Get hospitals
curl http://localhost:3000/api/auth/hospitals

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "demo",
    "password": "demo123",
    "hospital": "HCK",
    "rememberMe": false
  }'

# Get current user
curl http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

## Test Scenarios

### Scenario 1: Successful Login

1. Visit http://localhost:3001/auth/login
2. Select "HCK" hospital
3. Enter username and password
4. Should redirect to doctor dashboard (if doctor role)

**Expected Result**:

- Session created in Redis
- JWT access token generated
- Refresh token stored securely
- User redirected to appropriate dashboard

### Scenario 2: Invalid Credentials

1. Enter wrong password
2. Click Login

**Expected Result**:

- Error message: "Invalid credentials"
- No session created
- User stays on login page

### Scenario 3: Multi-Session Support

1. Log in from Browser 1 (get token1)
2. Log in from Browser 2 (get token2)
3. Call GET /auth/sessions with token1

**Expected Result**:

- Both sessions listed
- Each with different sessionId

### Scenario 4: Token Refresh

1. Login (get tokens)
2. Wait or use token until near expiry
3. Call POST /auth/refresh with refreshToken

**Expected Result**:

- New access token generated
- Refresh token still valid
- Old access token can be invalidated

### Scenario 5: Role-Based Access

1. Login as doctor (doctor role)
2. Check dashboard at /dashboard/doctor
3. Login as patient (patient role)
4. Check dashboard at /dashboard/patient

**Expected Result**:

- Each role sees appropriate dashboard
- Navigation restricted to authorized routes

### Scenario 6: Permission Enforcement

1. Login as patient
2. Try accessing doctor endpoints manually
3. Example: GET /api/patients (admin permission)

**Expected Result**:

- 403 Forbidden response
- Error: "Permission denied: patients:list"

## Debugging

### Check Database Connection

```bash
# In PgAdmin (http://localhost:5050)
# Check: hospitals, users, roles, permissions tables
```

### Check Redis

```bash
# Connect to Redis
redis-cli

# Check session keys
KEYS session:*
GET session:YOUR_SESSION_ID
```

### Check Logs

```bash
# Backend should show:
# ✓ LDAP authentication attempt
# ✓ Session created
# ✓ Login successful
```

## Files Changed in Phase 1

### Backend

- `src/lib/ldap-service.js` - LDAP authentication
- `src/lib/session-service.js` - Session management
- `src/middleware/permission-checker.js` - Advanced RBAC
- `src/routes/auth.js` - Authentication endpoints
- `src/index.js` - Session initialization

### Frontend

- `pages/auth/login.js` - Login page
- `pages/dashboard/doctor.js` - Doctor dashboard
- `pages/dashboard/patient.js` - Patient dashboard
- `pages/dashboard/pharmacist.js` - Pharmacist dashboard
- `pages/dashboard/admin.js` - Admin dashboard
- `lib/protected-route.js` - Protected route wrapper

### Configuration

- `.env-example` - Environment variables template
- `docs/Postman-Phase1.json` - API testing collection

## Endpoints Implemented

### Public Endpoints

- `GET /health` - Health check
- `GET /api/auth/hospitals` - Get supported hospitals
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/validate` - Validate token/session

### Protected Endpoints (Require Authentication)

- `GET /api/auth/me` - Get current user
- `GET /api/auth/sessions` - Get user's active sessions
- `POST /api/auth/logout` - Logout (single session)
- `POST /api/auth/logout-all` - Logout from all devices

## Next Steps (Phase 2)

Phase 2 will introduce:

- Patient management (create, read, update, delete)
- Medical records (DPI/DMP)
- Syncing medical records across hospitals
- Patient search functionality

## Troubleshooting

### LDAP Connection Failed

- Check LDAP server is accessible
- Verify LDAP URL and credentials in .env
- Test with ldapjs directly

### Session Not Created

- Verify Redis is running
- Check Redis connection in logs
- Verify sessionService.initialize() called

### Token Validation Failed

- Check JWT_SECRET in .env
- Verify token not expired
- Check token format (Bearer + token)

### Redirect Issues

- Check user roles set correctly in LDAP
- Verify role extraction in ldap-service.js
- Check dashboard route exists

## Support

For issues:

1. Check logs in terminal
2. Use Postman to test endpoints directly
3. Verify .env configuration
4. Check Redis and database connections
