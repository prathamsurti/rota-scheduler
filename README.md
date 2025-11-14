# Rota Scheduler

A restaurant Rota Scheduler service implemented in JavaScript (Node.js). This system provides automated staff scheduling with constraint enforcement, scoring-based optimization, and multiple data ingestion methods.

## Features

- **Greedy Scheduler** with hard constraint enforcement
- **Scoring System** with configurable weights
- **Multiple Ingestion Adapters** (CSV, API, Scraper)
- **RESTful API** for schedule management
- **Admin Override** capabilities with audit logging
- **CSV Export** functionality
- **Automated Daily Job** for rota generation

## Installation

```bash
npm install
```

## Environment Variables

Create a `.env` file (optional):

```env
PORT=3000
NODE_ENV=development
```

## Running the Application

### Development Mode
```bash
npm start
```

### Run Tests
```bash
npm test
```

### Generate Demo Data
```bash
node scripts/seedDemoData.js
```

## Configuration

### Global Constants (`src/config/defaults.js`)

```javascript
SLOT_MINUTES: 30              // Timeslot duration
BREAK_THRESHOLD_MINUTES: 360  // 6 hours - break required if shift > this
BREAK_DURATION_MINUTES: 45    // Break length
MAX_DAY_MINUTES: 660          // 11 hours max per day
DEFAULT_MIN_SHIFT_MINUTES: 240 // 4 hours minimum shift
MAX_SHIFTS_PER_DAY: 2         // Maximum shifts per staff per day
```

### Scoring Weights (`src/config/weights.js`)

```javascript
W_FIXED: 1000           // Priority for fixed roles (e.g., manager@open)
W_UNFILLED: 12          // Urgency to fill unfilled slots
W_GAP: 8                // Gap/urgency for role at timeslot
W_SINGLE_ROLE: 10       // Bonus for single-role staff
W_MULTI_PENALTY: 10     // Penalty for multi-role staff
W_QUAL: 50              // Qualification match
W_SKILL: 5              // Skill level
W_PREF: 3               // Staff preference
W_CONTINUITY: 2         // Shift continuity
W_BALANCE: 2            // Workload balance
W_COST: 1               // Cost consideration (negative)
W_OVERTIME: 6           // Overtime penalty (negative)
W_CONSEC: 3             // Consecutive long days penalty
W_NO_DOUBLE: 1000       // No double-shift flag (hard constraint)
W_BREAK: -2             // Break requirement penalty
```

**To adjust weights or break duration:** Simply edit the values in these config files and restart the server.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Generate schedules for the current week
node scripts/generateThisWeek.js

# 4. View schedules
# Open public/schedule-view.html in your browser
```

**Note:** Schedules are stored in-memory only. They will be lost when the server restarts. Run `generateThisWeek.js` again after restarting the server.

## API Endpoints

### Health Check
```
GET /health
```

### Schedule Management

#### Generate Schedule
```
POST /api/schedules/generate
```
Body:
```json
{
  "date": "2023-11-15",
  "restaurant": "Restaurant Name",
  "bookings": [
    { "time": "12:00", "partySize": 4, "covers": 4 }
  ],
  "options": {
    "openTime": "11:00",
    "closeTime": "22:00"
  }
}
```

#### Get Schedule
```
GET /api/schedules/:date
```

#### Preview Schedule (without saving)
```
POST /api/preview
```

#### Override Schedule
```
POST /api/schedules/:date/override
```
Body:
```json
{
  "shifts": [...],
  "reason": "Staff requested change",
  "adminId": "admin123"
}
```

#### Export Schedule as CSV
```
GET /api/schedules/:date/export.csv
```

### Staff Management

#### Create Staff
```
POST /api/staff
```
Body:
```json
{
  "id": "s10",
  "name": "John Doe",
  "roles": ["Waiter"],
  "availability": { "12:00": 1, "13:00": 1 },
  "preferences": { "Waiter": 0.9 },
  "cost": 16,
  "noDoubleShift": false
}
```

#### Update Staff
```
PUT /api/staff/:id
```

#### Get All Staff
```
GET /api/staff
```

#### Get Staff by ID
```
GET /api/staff/:id
```

### Debug Endpoints

#### Get Last Assignment Decisions
```
GET /api/debug/lastDecision
```

#### Clear Decision Log
```
DELETE /api/debug/lastDecision
```

## Hard Constraints

The scheduler enforces the following hard constraints:

1. **Availability**: Staff only scheduled when available
2. **Single role per timeslot**: No overlapping roles
3. **Max daily minutes**: ≤ 660 minutes (11 hours) including breaks
4. **Minimum shift length**: ≥ 240 minutes (4 hours) of working time
5. **Break requirement**: 45-minute break if shift > 6 hours
6. **Double-shift gap**: ≥ 60 minutes between shifts on same day
7. **Max shifts per day**: ≤ 2 shifts
8. **Role qualification**: Staff must be qualified for assigned role
9. **No double-shift flag**: Respected when set

## Scoring Schema

The scheduler uses a weighted scoring function to optimize assignments:

```javascript
Score = Σ (Weight × Component)
```

Components include:
- Gap urgency (how desperately role/time needs filling)
- Single-role priority (prefer specialists)
- Qualification and skill match
- Staff preferences
- Cost optimization
- Overtime avoidance
- Workload balance

## Data Ingestion

### CSV Adapter
```javascript
const { readBookingsFromCSV } = require('./src/services/ingestion/csvAdapter');
const bookings = readBookingsFromCSV('bookings.csv');
```

CSV Format:
```csv
time,partySize,covers
12:00,4,4
18:00,6,6
```

### API Adapter
```javascript
const { fetchBookingsFromAPI } = require('./src/services/ingestion/apiAdapter');
const bookings = await fetchBookingsFromAPI('restaurant-id', '2023-11-15');
```

### Demand Mapping

Bookings are converted to required staff using heuristics:
- **Waiters**: ceil(covers / 4)
- **Manager**: 1 (always during service)
- **Chef**: ceil(covers / 8)

## Daily Automated Job

```javascript
const { runDailyRotaJob } = require('./src/jobs/dailyRotaJob');

// Run for tomorrow
await runDailyRotaJob();

// Run for specific date
await runDailyRotaJob({ date: '2023-11-20' });
```

To schedule with cron (install `node-cron`):
```javascript
const cron = require('node-cron');
const { runDailyRotaJob } = require('./src/jobs/dailyRotaJob');

// Run daily at 6 AM
cron.schedule('0 6 * * *', () => runDailyRotaJob());
```

## Testing

Run all tests:
```bash
npm test
```

Tests cover:
- Model factory functions
- Constraint enforcement (double-shift gap, breaks, max hours)
- Scoring function behavior
- Single-role priority

## Project Structure

```
rota-scheduler/
├── src/
│   ├── api/
│   │   └── routes/
│   │       ├── schedules.js    # Schedule endpoints
│   │       └── staff.js        # Staff endpoints
│   ├── config/
│   │   ├── defaults.js         # Global constants
│   │   └── weights.js          # Scoring weights
│   ├── models/
│   │   ├── staffModel.js       # Staff factory
│   │   ├── bookingModel.js     # Booking factory
│   │   └── scheduleModel.js    # Schedule/shift factories
│   ├── services/
│   │   ├── scheduler/
│   │   │   └── greedy/
│   │   │       ├── index.js    # Main scheduler
│   │   │       ├── heuristics.js # Constraint checks
│   │   │       └── score.js    # Scoring function
│   │   ├── ingestion/
│   │   │   ├── csvAdapter.js   # CSV reader
│   │   │   ├── apiAdapter.js   # API stub
│   │   │   ├── scraperAdapter.js # Scraper stub
│   │   │   └── mapper.js       # Demand mapping
│   │   └── datastore/
│   │       └── memoryDb.js     # In-memory storage
│   ├── jobs/
│   │   └── dailyRotaJob.js     # Automated job
│   ├── tests/
│   │   ├── scheduler.greedy.test.js
│   │   └── scoring.test.js
│   └── server.js               # Express app
├── scripts/
│   └── seedDemoData.js         # Demo data generator
└── package.json
```

## Logging

The scheduler logs each assignment decision with:
- Candidate ID and name
- Role and timeslot
- Score
- Timestamp

View logs in console or via `/api/debug/lastDecision` endpoint.

## Future Enhancements

### ILP Optimization (Phase 5 - Implemented as Stub)

The project includes an **ILP (Integer Linear Programming) stub** that prepares for future integration with optimization solvers like Google OR-Tools.

#### Current Implementation (Stub)

The ILP stub (`src/services/scheduler/ilp/`) provides:
- **Model Builder** - Converts scheduling problem into ILP format
- **Stub Solver** - Simulates optimization with 420ms delay
- **API Endpoint** - `POST /api/schedules/generate/ilp`

**Using the ILP Stub:**
```bash
POST /api/schedules/generate/ilp
```
Body: Same as `/schedules/generate`

Response includes:
```json
{
  "success": true,
  "schedule": {...},
  "metadata": {
    "solver": "ILP-STUB",
    "optimizationTimeMs": 420,
    "isOptimal": false,
    "modelVariables": 150,
    "modelConstraints": 75
  }
}
```

#### Future Integration with Python OR-Tools

To replace the stub with a real ILP solver:

**1. Install Python Dependencies:**
```bash
pip install ortools flask
```

**2. Create Python OR-Tools Service** (`python_solver/ilp_service.py`):
```python
from ortools.linear_solver import pywraplp
from flask import Flask, request, jsonify

app = Flask(__name__)

@app.route('/solve', methods=['POST'])
def solve_ilp():
    model_data = request.json
    
    # Create solver
    solver = pywraplp.Solver.CreateSolver('SCIP')
    
    # Build variables from model_data['variables']
    variables = {}
    for var in model_data['variables']:
        variables[var['name']] = solver.BoolVar(var['name'])
    
    # Add constraints from model_data['constraints']
    for constraint in model_data['constraints']:
        # Convert constraint to OR-Tools format
        pass
    
    # Set objective from model_data['objective']
    objective = solver.Objective()
    for coeff in model_data['objective']['coefficients']:
        objective.SetCoefficient(variables[coeff['variable']], coeff['coefficient'])
    objective.SetMinimization()
    
    # Solve
    status = solver.Solve()
    
    if status == pywraplp.Solver.OPTIMAL:
        # Extract solution
        solution = {
            'schedule': build_schedule_from_solution(variables),
            'isOptimal': True,
            'objectiveValue': solver.Objective().Value()
        }
        return jsonify(solution)
    
    return jsonify({'error': 'No optimal solution found'}), 400

if __name__ == '__main__':
    app.run(port=5000)
```

**3. Update ILP Stub to Call Python Service:**

```javascript
// src/services/scheduler/ilp/index.js
const axios = require('axios');
const { buildILPModel, exportModelToJSON } = require('./model-builder');

async function solveILP(input) {
  const model = buildILPModel(input);
  
  try {
    // Call Python OR-Tools service
    const response = await axios.post('http://localhost:5000/solve', model);
    return response.data;
  } catch (error) {
    console.error('ILP solver error:', error);
    throw error;
  }
}
```

**4. Start Both Services:**
```bash
# Terminal 1: Python OR-Tools service
python python_solver/ilp_service.py

# Terminal 2: Node.js API
npm start
```

#### ILP Model Structure

The model builder creates a complete ILP formulation:

**Decision Variables:**
- `x[s][r][t]` = 1 if staff `s` assigned role `r` at time `t`

**Constraints:**
1. **Coverage**: `Σ x[s][r][t] >= required[r][t]` for all roles/times
2. **Availability**: `x[s][r][t] = 0` if staff unavailable
3. **Max Daily Hours**: `Σ x[s][r][t] * slot_duration <= 660 min`
4. **Max Shifts**: Count of distinct shift blocks <= 2 per day
5. **Single Role**: `Σ x[s][r][t] <= 1` for each staff/time
6. **Break Requirements**: Model 45-min breaks for shifts > 6h
7. **Shift Gaps**: 60-min minimum between shifts

**Objective Function:**
```
Minimize: Σ (cost[s] - urgency[r][t]) * x[s][r][t]
```

This balances cost minimization with coverage maximization.

#### Benefits of ILP vs Greedy

| Aspect | Greedy Scheduler | ILP Optimizer |
|--------|-----------------|---------------|
| Solution Quality | Good (heuristic) | Optimal (mathematically proven) |
| Speed | Fast (~100ms) | Slower (~1-5s) |
| Scalability | Handles 100+ staff | Best for < 50 staff |
| Flexibility | Easy to modify | Requires constraint reformulation |
| Use Case | Real-time scheduling | Overnight batch optimization |

**Recommendation:** Use greedy for real-time API calls, ILP for overnight batch generation.

### Other Future Enhancements

- **Database**: PostgreSQL/MongoDB instead of in-memory
- **Authentication**: JWT-based auth for admin endpoints
- **Real-time Updates**: WebSocket notifications
- **Advanced Constraints**: Staff preferences, skills matrix, certifications

## License

ISC
