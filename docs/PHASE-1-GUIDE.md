# Phase 1 - LDAP Authentication & RBAC Implementation Guide

**Estimated Duration**: 2-4 weeks (Weeks 2-4)
**Team**: 1-2 developers
**Priority**: 🔴 CRITICAL - Blocks all protected endpoints

---

## 📋 Overview

Phase 1 implements the **authentication layer** using LDAP/Active Directory integration with JWT tokens, session management, and role-based access control (RBAC).

### Success Criteria

- [ ] User can login with LDAP credentials
- [ ] JWT tokens issued and validated
- [ ] RBAC permissions enforced on endpoints
- [ ] Session management with Redis
- [ ] Login UI component working
- [ ] Protected endpoints require valid token
- [ ] Token refresh mechanism working

---

## 🔧 Implementation Tasks

### Task 1.1: LDAP Service (Backend)

**File**: `backend/api-gateway/src/lib/ldap-service.js`

```javascript
// Responsibilities:
// - Connect to hospital LDAP/AD server
// - Authenticate user credentials
// - Fetch user attributes (email, name, departments)
// - Fallback to local database if LDAP unavailable
// - Sync user roles from LDAP groups to DB

// Key Functions:
// - authenticateUser(username, password)
// - searchUser(username)
// - getUserGroups(username)
// - syncUserRoles(userId, ldapGroups)
```

**Dependencies**:

```json
{
  "ldapjs": "^3.0.5",
  "retry": "^0.13.1"
}
```

**Configuration** (`.env`):

```
LDAP_URL=ldap://hospital-ad.hospital.ma:389
LDAP_BASE_DN=ou=users,dc=hospital,dc=ma
LDAP_ADMIN_DN=cn=admin,ou=admins,dc=hospital,dc=ma
LDAP_ADMIN_PASSWORD=secret_password
LDAP_CONNECTION_TIMEOUT=5000
LDAP_SYNC_INTERVAL=3600000  # 1 hour
```

### Task 1.2: Update Auth Routes (Backend)

**File**: `backend/api-gateway/src/routes/auth.js`

Implement:

- `POST /auth/login` - Authenticate with LDAP + issue JWT
- `POST /auth/refresh-token` - Refresh expired JWT
- `POST /auth/logout` - Invalidate token
- `POST /auth/me` - Get current user info

**Flow**:

```
Login Request
  ↓
Validate input (email/password)
  ↓
Try LDAP authentication
  ↓ (if fails)
Try local DB authentication (fallback)
  ↓ (if both fail)
Return 401 Unauthorized
  ↓ (if success)
Fetch user roles & permissions from DB
  ↓
Generate JWT access token
  ↓
Generate refresh token (store in Redis)
  ↓
Return tokens to client
```

**Example Implementation**:

```javascript
router.post('/login', async (req, res) => {
  const { email, password, hospitalId } = req.body;

  // 1. Validate input
  // 2. Try LDAP
  const ldapUser = await ldapService.authenticate(email, password);
  // 3. Fetch from DB
  const user = await getUserFromDB(email, hospitalId);
  // 4. Generate tokens
  const accessToken = generateToken(user.id, hospitalId);
  const refreshToken = generateRefreshToken(user.id, hospitalId);

  // 5. Store refresh token in Redis
  await redis.set(`refresh_token:${user.id}`, refreshToken, 'EX', 7*24*3600);

  // 6. Log access
  await publishEvent('user.login', user.id, {...});

  res.json({ accessToken, refreshToken, user });
});
```

### Task 1.3: Session Management (Redis)

**File**: `backend/api-gateway/src/lib/session-service.js`

Implement:

- Store refresh tokens in Redis
- Validate refresh token on token refresh
- Invalidate sessions on logout
- TTL management (7 days for refresh tokens)

### Task 1.4: Permission Enforcement

**File**: `backend/api-gateway/src/middleware/permission-checker.js`

Enhance existing RBAC middleware:

```javascript
// Check granular permissions
function hasPermission(requiredPermission) {
  return (req, res, next) => {
    if (!req.user?.permissions?.includes(requiredPermission)) {
      return res.status(403).json({
        error: `Permission denied: ${requiredPermission}`,
      });
    }
    next();
  };
}

// Usage in routes:
router.post(
  "/prescriptions",
  authenticateToken,
  hasPermission("prescribe_medication"),
  createPrescriptionHandler,
);
```

### Task 1.5: Login UI Component (Frontend)

**File**: `frontend/pages/auth/login.js`

Create:

- Login form (email/password)
- LDAP fallback indicator
- Error messages
- Redirect after successful login
- Remember me option (optional)

**Component Structure**:

```jsx
// frontend/pages/auth/login.js
export default function LoginPage() {
  // Form state
  // Submit handler (call API)
  // Store tokens in localStorage
  // Redirect to dashboard

  return (
    <form onSubmit={handleLogin}>
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      <button type="submit">Se connecter</button>
    </form>
  );
}
```

**Dependencies for UI**:

```json
{
  "react-hook-form": "^7.48.0",
  "react-router-dom": "^6.20.0"
}
```

### Task 1.6: Protected Route Wrapper (Frontend)

**File**: `frontend/components/PrivateRoute.js`

```jsx
function PrivateRoute({ children }) {
  const auth = useAuthStore();

  if (!auth.isAuthenticated) {
    return <Navigate to="/auth/login" />;
  }

  return children;
}
```

### Task 1.7: Role-Based UI Components (Frontend)

**Files**:

- `frontend/components/RoleGate.js` - Show/hide based on role
- `frontend/pages/doctor/dashboard.js` - Doctor dashboard
- `frontend/pages/patient/dashboard.js` - Patient dashboard
- `frontend/pages/pharmacist/dashboard.js` - Pharmacist dashboard
- `frontend/pages/admin/dashboard.js` - Admin dashboard

---

## 🧪 Testing Checklist

### Unit Tests

- [ ] LDAP authentication succeeds/fails
- [ ] JWT token generation works
- [ ] Token validation works
- [ ] Permission checking works
- [ ] Session invalidation on logout

### Integration Tests

- [ ] Login flow (LDAP → JWT → API access)
- [ ] Token refresh flow
- [ ] Logout flow (session invalidated)
- [ ] Fallback to local auth works

### E2E Tests

- [ ] User opens app → redirected to login
- [ ] User enters credentials → gets tokens
- [ ] User accesses protected endpoint → succeeds
- [ ] Token expires → refresh token used
- [ ] User logs out → session cleared

### Manual Testing

```bash
# 1. Test Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@hospital.ma","password":"password"}'
# Expected: { accessToken: "jwt...", refreshToken: "jwt...", user: {...} }

# 2. Test Protected Endpoint
curl -H "Authorization: Bearer <accessToken>" \
  http://localhost:3000/api/patients
# Expected: List of patients (or 200 OK)

# 3. Test Refresh
curl -X POST http://localhost:3000/api/auth/refresh-token \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"jwt..."}'
# Expected: { accessToken: "new_jwt...", refreshToken: "new_jwt..." }

# 4. Test Logout
curl -X POST http://localhost:3000/api/auth/logout \
  -H "Authorization: Bearer <accessToken>"
# Expected: { success: true }
```

---

## 📊 Database Setup (Auth Users)

Insert test users into database:

```sql
-- Create test roles
INSERT INTO roles (hospital_id, code, name, permissions) VALUES
  ((SELECT id FROM hospitals LIMIT 1), 'doctor', 'Médecin',
   '["read_patient_dpi","create_patient","update_patient","prescribe_medication","create_consultation","create_appointment"]'::jsonb),
  ((SELECT id FROM hospitals LIMIT 1), 'patient', 'Patient',
   '["read_patient_dpi"]'::jsonb),
  ((SELECT id FROM hospitals LIMIT 1), 'pharmacist', 'Pharmacien',
   '["read_patient_dpi","dispense_medication","validate_prescription"]'::jsonb),
  ((SELECT id FROM hospitals LIMIT 1), 'admin', 'Administrateur',
   '["manage_users","manage_hospital","view_analytics","access_billing"]'::jsonb);

-- Create test users
INSERT INTO users (hospital_id, email, password_hash, first_name, last_name, role_id, ldap_username) VALUES
  ((SELECT id FROM hospitals LIMIT 1), 'doctor@hospital.ma', '$2a$10$...', 'Ahmed', 'Medecin',
   (SELECT id FROM roles WHERE code = 'doctor' LIMIT 1), 'amedecin'),
  ((SELECT id FROM hospitals LIMIT 1), 'patient@hospital.ma', '$2a$10$...', 'Fatima', 'Patient',
   (SELECT id FROM roles WHERE code = 'patient' LIMIT 1), 'fpatient');
```

---

## 🔗 Integration Points

### With Hospital LDAP/AD

**Contact**: IT department of each hospital (HCK, HM6, Fondation M6)

**Needed Information**:

- LDAP server URL
- Base DN (distinguished name)
- Admin credentials (for sync)
- User attributes mapping (email, name, department)
- Group mapping (doctor, pharmacist, patient, admin)

### With Existing Backend

- Uses existing `users`, `roles`, `permissions` tables
- Extend JWT token service from `lib/token-service.js`
- Integrate with existing error handler
- Use existing Redis client from `cache.js`

---

## 📁 Files to Create/Modify

### New Files

- `backend/api-gateway/src/lib/ldap-service.js`
- `backend/api-gateway/src/lib/session-service.js`
- `backend/api-gateway/src/middleware/permission-checker.js`
- `frontend/pages/auth/login.js`
- `frontend/pages/auth/logout.js`
- `frontend/pages/doctor/dashboard.js`
- `frontend/pages/patient/dashboard.js`
- `frontend/pages/pharmacist/dashboard.js`
- `frontend/pages/admin/dashboard.js`
- `frontend/components/PrivateRoute.js`
- `frontend/components/RoleGate.js`
- `frontend/components/LoginForm.js`

### Modified Files

- `backend/api-gateway/src/routes/auth.js` (implement handlers)
- `backend/api-gateway/src/middleware/auth.js` (enhance RBAC)
- `backend/api-gateway/package.json` (add ldapjs)
- `frontend/package.json` (add form/router libs)
- `frontend/pages/_app.js` (add PrivateRoute wrapper)

---

## 📋 Workflow Diagram

```
┌─────────────────────────────────────────┐
│  Patient/Doctor accesses app            │
└────────────────┬────────────────────────┘
                 │
                 ▼
        ┌────────────────┐
        │ No token?      │
        │ Redirect login │
        └────────────────┘
                 │
                 ▼
        ┌────────────────────────────┐
        │ LDAP Login Page            │
        │ Email + Password Form      │
        └────────────────┬───────────┘
                         │
                         ▼
        ┌────────────────────────────────┐
        │ POST /auth/login               │
        │ - Verify LDAP/DB               │
        │ - Generate JWT + Refresh token │
        │ - Store in localStorage        │
        └────────────────┬───────────────┘
                         │
                         ▼
        ┌────────────────────────────┐
        │ Token stored → Redirect    │
        │ to dashboard               │
        └────────────────┬───────────┘
                         │
                         ▼
        ┌────────────────────────────────┐
        │ API Request with Token         │
        │ GET /patients                  │
        │ Header: Authorization: Bearer… │
        └────────────────┬───────────────┘
                         │
                         ▼
        ┌────────────────────────────────┐
        │ Middleware validates token     │
        │ Checks RBAC permissions        │
        └────────────────┬───────────────┘
                         │
      ┌──────────────────┼──────────────────┐
      │                  │                  │
   Token OK      Token expired         No permission
      │                  │                  │
      ▼                  ▼                  ▼
  Proceed      Refresh token      Return 403
  Handler       → New token
```

---

## ✅ Phase 1 Definition of Done

- [ ] LDAP integration working (or fallback to local auth)
- [ ] Login endpoint functional
- [ ] JWT tokens issued and validated
- [ ] Token refresh working
- [ ] RBAC permissions enforced on all protected routes
- [ ] Session management in Redis
- [ ] Login UI component complete
- [ ] Role-based dashboards ready (stubs OK)
- [ ] E2E test login flow passes
- [ ] Documentation updated

---

## 🚀 Getting Started (Phase 1)

1. **Install dependencies**:

   ```bash
   cd backend/api-gateway
   npm install ldapjs retry
   ```

2. **Create LDAP service**:

   ```bash
   touch src/lib/ldap-service.js
   # Implement LDAP client
   ```

3. **Implement auth routes**:

   ```bash
   # Edit src/routes/auth.js
   # Implement POST /login handler
   ```

4. **Frontend login page**:

   ```bash
   mkdir -p frontend/pages/auth
   touch frontend/pages/auth/login.js
   # Create React login form
   ```

5. **Test**:
   ```bash
   npm run dev
   # Try login at http://localhost:3001/auth/login
   ```

---

## 📞 Support

- **Questions**: Check ARCHITECTURE.md for design details
- **LDAP Issues**: Contact hospital IT department
- **Code Issues**: Debug with `npm run dev` and check logs

---

**Next Phase After 1**: Phase 2 - Patient Management (DPI/DMP)

**When Ready**: Begin Phase 1 tasks after Phase 0 infrastructure is verified working
