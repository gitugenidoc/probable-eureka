# Phase 3: Appointment Scheduling & Doctor Availability

## Implementation Guide

**Status**: ✅ API Routes Complete | ⏳ Frontend & Testing In Progress

---

## Overview

Phase 3 implements a complete appointment scheduling system with:

- Patient appointment booking with conflict detection
- Doctor availability management and time slot generation
- Status transitions (scheduled → confirmed → completed/cancelled)
- Multi-day working schedules with breaks
- Doctor unavailability/leave periods
- Doctor specialization filtering

---

## Architecture

### Services

#### 1. Appointment Service (`src/lib/appointment-service.js`)

**Exported Functions**:

```javascript
initialize(database, redisClient); // Service initialization
createAppointment(data, hospitalId, userId); // Create new appointment
getAppointmentById(id, hospitalId); // Get single appointment
getPatientAppointments(patientId, hospitalId, limit, offset);
getDoctorAppointments(doctorId, hospitalId, limit, offset);
getHospitalAppointments(hospitalId, limit, offset, filters);
updateAppointment(id, data, hospitalId, userId);
confirmAppointment(id, hospitalId); // Move to confirmed status
cancelAppointment(id, hospitalId, reason); // Move to cancelled status
deleteAppointment(id, hospitalId); // Soft delete
getAppointmentsByDateRange(hospitalId, startDate, endDate);
checkAppointmentConflict(doctorId, date, time, duration);
getAppointmentCount(hospitalId, status);
```

**Key Features**:

- Conflict detection: Prevents overlapping appointments
- Status management: Tracks scheduled → confirmed → completed/cancelled
- Redis cache invalidation on updates
- Doctor schedule cache invalidation
- Soft deletion with `deleted_at` timestamp
- Complete audit trail: created_by, created_at, updated_by, updated_at

**Performance**:

- Create: <100ms
- Get single: <50ms
- List: <200ms (50 records)
- Conflict check: <50ms

#### 2. Doctor Schedule Service (`src/lib/doctor-schedule-service.js`)

**Exported Functions**:

```javascript
initialize(database, redisClient); // Service initialization
setDoctorSchedule(doctorId, scheduleData); // Set working hours
getDoctorSchedule(doctorId); // Get all schedules
getAvailableSlots(doctorId, date, slotDuration); // Get free time slots
setDoctorUnavailable(doctorId, startDate, endDate, reason); // Set leave period
getDoctorUnavailability(doctorId, fromDate, toDate); // Get leave periods
isDoctorAvailable(doctorId, date); // Check if available
getDoctorAppointmentCountForDate(doctorId, date); // Count appointments
getDoctorsBySpecialization(specialization, hospitalId); // Filter by specialty
getHospitalDoctors(hospitalId); // List all doctors
getDoctorAvailabilityCalendar(doctorId, daysAhead); // 30-day calendar
```

**Key Features**:

- Working hours per day (0-6 = Monday-Sunday)
- Break periods: break_start, break_end
- Max appointments per day: max_appointments
- 30-minute time slot generation
- Automatic conflict resolution
- 24-hour Redis caching
- Unavailability periods for leaves
- Availability calendar for UI display

**Time Slot Algorithm**:

1. Load doctor schedule for requested day
2. Check unavailability periods (full day blocks)
3. Get existing appointments for that day
4. Generate 30-minute slots from start_time to end_time
5. Skip break time (break_start to break_end)
6. Mark slots as available if no appointment overlap

---

## API Endpoints

### Appointment Management

#### Create Appointment

```http
POST /api/appointments
Authorization: Bearer <token>
Content-Type: application/json

{
  "patientId": "uuid",
  "doctorId": "uuid",
  "appointmentDate": "2024-03-15",
  "appointmentTime": "10:30",
  "durationMinutes": 30,
  "reason": "General checkup",
  "location": "Room 101",
  "notes": "Patient has diabetic history"
}

Response 201:
{
  "message": "Appointment created successfully",
  "appointment": {
    "id": "uuid",
    "patient_id": "uuid",
    "doctor_id": "uuid",
    "appointment_date": "2024-03-15",
    "appointment_time": "10:30:00",
    "duration_minutes": 30,
    "reason": "General checkup",
    "status": "scheduled",
    "hospital_id": "uuid",
    "created_at": "2024-03-10T10:00:00Z"
  }
}
```

**Permissions Required**: `appointments:create`
**Validation**:

- patientId: UUID (required)
- doctorId: UUID (required)
- appointmentDate: Date (required)
- appointmentTime: HH:MM format (required)
- durationMinutes: 15-240 min (optional, default 30)
- reason: String (required)

**Conflict Checks**:

1. Doctor has no overlapping appointments
2. Doctor is available on that date (not on leave)
3. Time slot within doctor's working hours

---

#### List Appointments

```http
GET /api/appointments?limit=50&offset=0&status=scheduled&date=2024-03-15&doctorId=uuid
Authorization: Bearer <token>

Response 200:
{
  "appointments": [...],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 125
  }
}
```

**Permissions Required**: `appointments:read`
**Query Parameters**:

- `limit`: Max records per page (default 50)
- `offset`: Pagination offset (default 0)
- `status`: Filter by status (scheduled/confirmed/completed/cancelled)
- `date`: Filter by appointment date (YYYY-MM-DD)
- `doctorId`: Filter by doctor

---

#### Get Appointment Details

```http
GET /api/appointments/:id
Authorization: Bearer <token>

Response 200:
{
  "appointment": {
    "id": "uuid",
    "patient_id": "uuid",
    "patient_name": "John Doe",
    "doctor_id": "uuid",
    "doctor_name": "Dr. Smith",
    "specialization": "Cardiology",
    "appointment_date": "2024-03-15",
    "appointment_time": "10:30:00",
    "duration_minutes": 30,
    "reason": "General checkup",
    "status": "scheduled",
    "location": "Room 101",
    "notes": "Patient has diabetic history",
    "created_at": "2024-03-10T10:00:00Z",
    "updated_at": "2024-03-10T10:00:00Z"
  }
}
```

**Permissions Required**: `appointments:read`

---

#### Update Appointment

```http
PUT /api/appointments/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "appointmentTime": "14:30",
  "reason": "Extended consultation",
  "location": "Room 202",
  "notes": "Additional test results needed"
}

Response 200:
{
  "message": "Appointment updated successfully",
  "appointment": { ... }
}
```

**Permissions Required**: `appointments:update`
**Updateable Fields**:

- appointmentDate
- appointmentTime
- durationMinutes
- reason
- location
- notes
- status

---

#### Confirm Appointment

```http
POST /api/appointments/:id/confirm
Authorization: Bearer <token>

Response 200:
{
  "message": "Appointment confirmed",
  "appointment": {
    "status": "confirmed",
    ...
  }
}
```

**Permissions Required**: `appointments:update`
**Status Transition**: scheduled → confirmed

---

#### Cancel Appointment

```http
POST /api/appointments/:id/cancel
Authorization: Bearer <token>
Content-Type: application/json

{
  "reason": "Patient requested cancellation"
}

Response 200:
{
  "message": "Appointment cancelled",
  "appointment": {
    "status": "cancelled",
    ...
  }
}
```

**Permissions Required**: `appointments:update`
**Status Transition**: scheduled/confirmed → cancelled

---

#### Delete Appointment

```http
DELETE /api/appointments/:id
Authorization: Bearer <token>

Response 200:
{
  "message": "Appointment deleted successfully"
}
```

**Permissions Required**: `appointments:delete`
**Note**: Soft delete (sets deleted_at timestamp)

---

### Patient Appointments

#### Get Patient's Appointments

```http
GET /api/appointments/patient/:patientId?limit=20&offset=0
Authorization: Bearer <token>

Response 200:
{
  "appointments": [
    {
      "id": "uuid",
      "appointment_date": "2024-03-15",
      "appointment_time": "10:30:00",
      "doctor_name": "Dr. Smith",
      "specialization": "Cardiology",
      "reason": "General checkup",
      "status": "scheduled"
    }
  ],
  "count": 5
}
```

**Permissions Required**: `appointments:read`

---

### Doctor Appointments

#### Get Doctor's Appointments

```http
GET /api/appointments/doctor/:doctorId?limit=20&offset=0
Authorization: Bearer <token>

Response 200:
{
  "appointments": [
    {
      "id": "uuid",
      "appointment_date": "2024-03-15",
      "appointment_time": "10:30:00",
      "patient_name": "John Doe",
      "date_of_birth": "1990-05-15",
      "gender": "M",
      "reason": "General checkup",
      "status": "scheduled"
    }
  ],
  "count": 8
}
```

**Permissions Required**: `appointments:read`

---

### Doctor Availability

#### Get Available Time Slots

```http
GET /api/appointments/doctor/:doctorId/availability/2024-03-15?slotDuration=30
Authorization: Bearer <token>

Response 200:
{
  "date": "2024-03-15",
  "doctorId": "uuid",
  "slotDuration": 30,
  "slots": [
    { "time": "09:00", "available": true },
    { "time": "09:30", "available": true },
    { "time": "10:00", "available": true },
    { "time": "10:30", "available": false },  // Conflict with existing appointment
    { "time": "11:00", "available": true },
    ...
  ]
}
```

**Note**: No authentication required (public availability check)
**Slot Duration**: Default 30 minutes, configurable via query parameter

---

#### Get 30-Day Availability Calendar

```http
GET /api/appointments/doctor/:doctorId/calendar?daysAhead=30
Authorization: Bearer <token>

Response 200:
{
  "doctorId": "uuid",
  "calendar": [
    {
      "date": "2024-03-10",
      "dayOfWeek": 0,  // 0=Monday, 6=Sunday
      "available": true,
      "appointmentCount": 3
    },
    {
      "date": "2024-03-11",
      "dayOfWeek": 1,
      "available": false,  // Doctor on leave
      "appointmentCount": 0
    },
    ...
  ]
}
```

**Note**: No authentication required (public availability check)

---

### Doctor Schedule Management

#### Set Doctor Working Hours

```http
POST /api/appointments/schedule/set
Authorization: Bearer <token>
Content-Type: application/json

{
  "doctorId": "uuid",
  "dayOfWeek": 0,        // 0=Monday, 6=Sunday
  "startTime": "09:00",
  "endTime": "17:00",
  "breakStart": "12:00",
  "breakEnd": "13:00",
  "maxAppointments": 10,
  "notes": "Monday schedule"
}

Response 201:
{
  "message": "Doctor schedule updated",
  "schedule": {
    "doctor_id": "uuid",
    "day_of_week": 0,
    "start_time": "09:00",
    "end_time": "17:00",
    "break_start": "12:00",
    "break_end": "13:00",
    "max_appointments": 10,
    "notes": "Monday schedule"
  }
}
```

**Permissions Required**: `appointments:manage_schedule`
**Set for Each Day**: Call once per day (Monday-Sunday)

---

#### Get Doctor Schedule

```http
GET /api/appointments/schedule/:doctorId
Authorization: Bearer <token>

Response 200:
{
  "doctorId": "uuid",
  "schedule": [
    {
      "day_of_week": 0,
      "start_time": "09:00",
      "end_time": "17:00",
      "break_start": "12:00",
      "break_end": "13:00",
      "max_appointments": 10
    },
    ...
  ]
}
```

**Note**: No authentication required (public schedule check)

---

#### Set Doctor Unavailable (Leave)

```http
POST /api/appointments/unavailable/set
Authorization: Bearer <token>
Content-Type: application/json

{
  "doctorId": "uuid",
  "startDate": "2024-03-20",
  "endDate": "2024-03-25",
  "reason": "Annual leave"
}

Response 201:
{
  "message": "Doctor set unavailable",
  "unavailability": {
    "doctor_id": "uuid",
    "start_date": "2024-03-20",
    "end_date": "2024-03-25",
    "reason": "Annual leave",
    "created_at": "2024-03-10T10:00:00Z"
  }
}
```

**Permissions Required**: `appointments:manage_schedule`

---

### Doctor Lookup

#### Get Doctors by Specialization

```http
GET /api/appointments/doctors/specialization/Cardiology
Authorization: Bearer <token>

Response 200:
{
  "specialization": "Cardiology",
  "doctors": [
    {
      "id": "uuid",
      "display_name": "Dr. Smith",
      "specialization": "Cardiology",
      "email": "smith@hospital.ma",
      "phone": "+212 5 XX XX XX XX"
    },
    ...
  ],
  "count": 3
}
```

**Note**: No authentication required (public doctor lookup)

---

#### Get All Doctors in Hospital

```http
GET /api/appointments/doctors/all
Authorization: Bearer <token>

Response 200:
{
  "hospitalId": "uuid",
  "doctors": [
    {
      "id": "uuid",
      "display_name": "Dr. Smith",
      "specialization": "Cardiology",
      "email": "smith@hospital.ma",
      "phone": "+212 5 XX XX XX XX"
    },
    ...
  ],
  "count": 25
}
```

**Permissions Required**: `appointments:read`

---

## Database Schema

### appointments table

```sql
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hospital_id UUID NOT NULL REFERENCES hospitals(id),
  patient_id UUID NOT NULL REFERENCES users(id),
  doctor_id UUID NOT NULL REFERENCES users(id),
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  duration_minutes INTEGER DEFAULT 30 CHECK (duration_minutes >= 15 AND duration_minutes <= 240),
  reason TEXT NOT NULL,
  status VARCHAR(50) DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled')),
  location VARCHAR(255),
  notes TEXT,
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP,
  UNIQUE (doctor_id, appointment_date, appointment_time)
);
```

### doctor_schedules table

```sql
CREATE TABLE doctor_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  doctor_id UUID NOT NULL REFERENCES users(id),
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  break_start TIME,
  break_end TIME,
  max_appointments INTEGER DEFAULT 10,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (doctor_id, day_of_week)
);
```

### doctor_unavailability table

```sql
CREATE TABLE doctor_unavailability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  doctor_id UUID NOT NULL REFERENCES users(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

---

## RBAC Permissions

### New Permissions for Phase 3

```javascript
appointments:create       // Create new appointment
appointments:read         // View appointment details
appointments:list         // List appointments
appointments:update       // Update appointment
appointments:cancel       // Cancel appointment
appointments:delete       // Delete appointment
appointments:manage_schedule  // Manage doctor schedules
```

### Permission Matrix

| Role       | create | read | list | update | cancel | delete | manage_schedule |
| ---------- | ------ | ---- | ---- | ------ | ------ | ------ | --------------- |
| admin      | ✓      | ✓    | ✓    | ✓      | ✓      | ✓      | ✓               |
| doctor     | ✓      | ✓    | ✓    | ✓      | ✓      | ✗      | ✓               |
| patient    | ✓      | ✓    | ✓    | ✗      | ✓      | ✗      | ✗               |
| pharmacist | ✗      | ✓    | ✗    | ✗      | ✗      | ✗      | ✗               |
| staff      | ✓      | ✓    | ✓    | ✓      | ✓      | ✗      | ✓               |

---

## Error Handling

### Common Error Responses

#### 400 Bad Request - Validation Error

```json
{
  "error": "Validation error: \"patientId\" is required"
}
```

#### 409 Conflict - Time Slot Not Available

```json
{
  "error": "Time slot not available - conflict with existing appointment"
}
```

#### 409 Conflict - Doctor Not Available

```json
{
  "error": "Doctor is not available on this date"
}
```

#### 404 Not Found

```json
{
  "error": "Appointment not found"
}
```

#### 403 Forbidden - Permission Denied

```json
{
  "error": "Forbidden"
}
```

#### 500 Internal Server Error

```json
{
  "error": "Failed to create appointment"
}
```

---

## Caching Strategy

### Redis Keys

| Key                                        | TTL      | Purpose                          |
| ------------------------------------------ | -------- | -------------------------------- |
| `doctor:schedule:${doctorId}`              | 24 hours | Doctor's weekly schedule         |
| `appointment:conflict:${doctorId}:${date}` | 1 hour   | Appointment conflict check cache |

### Cache Invalidation

- **On Appointment Create**: Invalidate `doctor:schedule:${doctorId}`
- **On Appointment Update**: Invalidate `doctor:schedule:${doctorId}`
- **On Appointment Cancel**: Invalidate `doctor:schedule:${doctorId}`
- **On Schedule Update**: Invalidate `doctor:schedule:${doctorId}`
- **On Unavailability Set**: Invalidate `doctor:schedule:${doctorId}`

---

## Validation Rules

### Appointment Creation

- `patientId`: UUID format (required)
- `doctorId`: UUID format (required)
- `appointmentDate`: Valid future date (required)
- `appointmentTime`: HH:MM format, 00:00-23:59 (required)
- `durationMinutes`: 15-240 (optional, default 30)
- `reason`: Non-empty string (required)
- `location`: String (optional)
- `notes`: String (optional)

### Doctor Schedule

- `dayOfWeek`: 0-6 (required)
- `startTime`: HH:MM format (required)
- `endTime`: HH:MM format, must be after startTime (required)
- `breakStart`: HH:MM format (optional)
- `breakEnd`: HH:MM format, must be after breakStart (optional)
- `maxAppointments`: Positive integer (optional, default 10)

### Doctor Unavailability

- `doctorId`: UUID format (required)
- `startDate`: Valid date (required)
- `endDate`: Valid date, must be after startDate (required)
- `reason`: String (optional)

---

## Testing Scenarios

### Scenario 1: Successful Appointment Booking

```bash
1. Get available slots: GET /api/appointments/doctor/uuid/availability/2024-03-15
2. Create appointment: POST /api/appointments
3. Verify status: GET /api/appointments/:id (status = scheduled)
4. Confirm appointment: POST /api/appointments/:id/confirm
5. Verify status: GET /api/appointments/:id (status = confirmed)
```

### Scenario 2: Conflict Detection

```bash
1. Create appointment 1: Doctor A, 10:30-11:00
2. Try to create appointment 2: Doctor A, 10:45-11:15
3. Expect: 409 Conflict error
```

### Scenario 3: Doctor Unavailable

```bash
1. Set doctor unavailable: POST /api/appointments/unavailable/set (2024-03-15 to 2024-03-20)
2. Try to book appointment on 2024-03-17
3. Expect: 409 Conflict error - Doctor not available
```

### Scenario 4: Doctor Schedule

```bash
1. Set doctor schedule: Monday 09:00-17:00, break 12:00-13:00
2. Get available slots
3. Verify: No slots during break, all slots within 09:00-17:00
```

---

## Performance Considerations

### Scalability

- Indexes on: appointment_date, doctor_id, patient_id, status
- Partition strategy: By hospital_id for large tables
- Archive old appointments (> 1 year) to separate tables

### Query Optimization

- Index on (doctor_id, appointment_date, status) for conflict checking
- Index on (patient_id, appointment_date) for patient views
- Cache doctor schedules (24-hour TTL) - high hit rate

### Load Testing Recommendations

- Appointment creation: 100+ req/sec per hospital
- Conflict checks: <50ms response time
- Slot generation: <100ms for 30-day calendar

---

## Migration from Phase 2

All Phase 2 functionality remains unchanged:

- Patient management continues working
- Medical records (DPI/DMP) remains operational
- Permissions system extended for appointments
- No breaking changes to existing APIs

---

## Next Steps (Phase 3 Frontend)

1. **Appointment List Page** (`pages/appointments/index.js`)
   - Display patient/doctor appointments
   - Search and filter
   - Create appointment button
   - Quick actions: confirm, cancel

2. **Appointment Detail Page** (`pages/appointments/[id]/index.js`)
   - Full appointment details
   - Status transitions
   - Notes and history

3. **Doctor Availability** (`pages/doctor-availability/index.js`)
   - Doctor selector
   - Calendar view (30 days)
   - Time slot display

4. **Appointment Booking Wizard** (`pages/appointments/book.js`)
   - Patient selection
   - Doctor/specialization selection
   - Date/time picker
   - Confirmation flow

---

## Dependencies

### NPM Packages

- express: 4.18.x
- joi: 17.x
- pino: 8.x
- uuid: 9.x
- pg: 8.x

### Environment Variables

```
API_GATEWAY_PORT=3000
DATABASE_URL=postgresql://user:pass@localhost:5432/genido_chayat
REDIS_URL=redis://localhost:6379
```

---

## Troubleshooting

### Common Issues

**Issue**: Appointment created but shows up at wrong time

- **Cause**: Time zone mismatch between client and server
- **Solution**: Ensure all times are stored in UTC, convert on client side

**Issue**: Conflict detection not working

- **Cause**: Duration not considered in overlap calculation
- **Solution**: Verify duration_minutes is passed and included in conflict check

**Issue**: Doctor slots not appearing

- **Cause**: Doctor schedule not set for that day
- **Solution**: Set doctor schedule for each day of week (0-6)

**Issue**: Calendar showing all days as unavailable

- **Cause**: Doctor marked unavailable for date range
- **Solution**: Check doctor_unavailability table and remove overlapping periods

---

## Support

For questions or issues:

1. Check Phase 3 Testing guide
2. Review example cURL commands in Postman collection
3. Check database schema and permissions
4. Review error logs in Pino logger

---

**Document Version**: 1.0  
**Last Updated**: 2024-03-10  
**Phase Status**: API Routes Complete ✅ | Frontend Pending ⏳ | Testing Pending ⏳
