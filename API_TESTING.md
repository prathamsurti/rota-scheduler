# Phase 3 API Testing Guide

## Available Endpoints

### 1. POST /api/schedules/generate
Generate and save a schedule

**Request:**
```json
{
  "date": "2023-11-15",
  "restaurant": "Test Restaurant",
  "bookings": [
    { "time": "12:00", "partySize": 4, "covers": 4 },
    { "time": "18:00", "partySize": 6, "covers": 6 }
  ],
  "options": {
    "openTime": "11:00",
    "closeTime": "22:00"
  }
}
```

### 2. GET /api/schedules/:date
Retrieve a saved schedule

**Request:**
```
GET http://localhost:3000/api/schedules/2023-11-15
```

### 3. POST /api/schedules/:date/override
Override a schedule with admin edits

**Request:**
```json
{
  "shifts": [
    {
      "staffId": "s1",
      "role": "Waiter",
      "startTime": "12:00",
      "endTime": "18:00"
    }
  ],
  "reason": "Staff requested change",
  "adminId": "admin123"
}
```

### 4. POST /api/staff
Create a new staff member

**Request:**
```json
{
  "id": "s10",
  "name": "David",
  "roles": ["Waiter"],
  "availability": {
    "12:00": 1,
    "13:00": 1
  },
  "preferences": {
    "Waiter": 0.9
  },
  "cost": 16,
  "noDoubleShift": false
}
```

### 5. PUT /api/staff/:id
Update staff availability/preferences

**Request:**
```json
{
  "availability": {
    "14:00": 0,
    "15:00": 1
  },
  "preferences": {
    "Waiter": 1.0
  },
  "cost": 17
}
```

### 6. GET /api/staff
Get all staff members

**Request:**
```
GET http://localhost:3000/api/staff
```

### 7. GET /api/staff/:id
Get specific staff member

**Request:**
```
GET http://localhost:3000/api/staff/s1
```
