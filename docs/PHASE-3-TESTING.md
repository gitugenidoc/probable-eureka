# Phase 3: Appointment Scheduling - Testing Guide

This document outlines the testing procedures and scenarios to validate the Appointment Scheduling and Doctor Availability systems in Phase 3.

## Prerequisites

1. API Gateway running (`npm run dev` in `backend/api-gateway`)
2. Frontend running (`npm run dev` in `frontend`)
3. Postgres running with initialized schema
4. Redis running
5. Postman installed (optional, use provided collection)

## Testing Scenarios

### Scenario 1: Doctor Schedule Management

**Goal:** Verify admins can set and view a doctor's working schedule.

1. **Login as admin** and get your token.
2. **Find a doctor ID** by searching users or calling `GET /api/appointments/doctors/all`.
3. **Set Schedule** for Monday (dayOfWeek = 1):
   - POST `/api/appointments/schedule/set`
   - Body: `{"doctorId": "uuid", "dayOfWeek": 1, "startTime": "09:00", "endTime": "17:00", "breakStart": "13:00", "breakEnd": "14:00"}`
4. **Verify**: Call `GET /api/appointments/schedule/:doctorId`. Ensure the schedule appears for day 1.

### Scenario 2: Doctor Availability Calendar & Slots

**Goal:** Verify the system calculates available slots correctly based on schedule.

1. Pick a date that falls on a Monday (e.g., May 11, 2026).
2. **Get Availability Slots**:
   - GET `/api/appointments/doctor/:doctorId/availability/2026-05-11?slotDuration=30`
3. **Verify**: The slots should start at 09:00 and end at 17:00. The slots `13:00` and `13:30` MUST NOT be in the list, as that falls within the break.

### Scenario 3: Book Appointment (Frontend & Backend)

**Goal:** Book an appointment and verify it appears on the dashboard.

1. Go to `http://localhost:3001/appointments/book`.
2. **Step 1:** Select a patient (type name).
3. **Step 2:** Select the doctor you configured in Scenario 1.
4. **Step 3:** Select the Monday date and pick a time slot (e.g., `10:00`).
5. **Step 4:** Provide a reason ("Routine checkup") and confirm.
6. **Verify Backend**:
   - Try to query the same slots again. The `10:00` slot should now be missing or marked `available: false`!

### Scenario 4: Conflict Detection

**Goal:** Ensure the system blocks overlapping appointments.

1. Attempt to book an appointment with the **same** doctor, **same** date, and **same** time (`10:00`).
2. **Verify**: The backend should return `409 Conflict - Time slot not available`.

### Scenario 5: Status Updates

**Goal:** Mark an appointment as confirmed, then cancelled.

1. From the appointments dashboard `http://localhost:3001/appointments`.
2. Locate the "checkup" appointment. Click **Confirm**. (Status changes to Confirmed).
3. Click **Cancel**. Provides a reason.
4. **Verify**: The slot (`10:00`) should now be available again if you check `GET /api/appointments/doctor/:doctorId/availability/2026-05-11`.

### Scenario 6: Doctor Unavailability (Leave)

**Goal:** Block out a full date range for a doctor.

1. POST `/api/appointments/unavailable/set`
   - Body: `{"doctorId": "uuid", "startDate": "2026-05-10", "endDate": "2026-05-20", "reason": "Vacation"}`
2. **Get Calendar**: GET `/api/appointments/doctor/:doctorId/calendar`
3. **Verify**: The dates between May 10 and May 20 should show `available: false`.

## Postman Testing

Import the provided `Postman-Phase3.json` collection to automate API testing. Be sure to update the environment variables `adminToken`, `doctorId`, and `patientId`.
