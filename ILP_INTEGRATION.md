# ILP Integration Guide

## Overview

This document explains how to integrate a real Integer Linear Programming (ILP) solver with the Rota Scheduler.

## Current State: ILP Stub

The current implementation (`src/services/scheduler/ilp/`) is a **stub** that:
- Accepts the same input as the greedy scheduler
- Simulates optimization delay (420ms)
- Returns a simple valid schedule (not optimal)

**Purpose:** Allows testing ILP integration without requiring external dependencies.

## Integration Path: Python OR-Tools

### Architecture

```
┌─────────────────┐      HTTP      ┌──────────────────┐
│   Node.js API   │ ──────────────> │  Python Service  │
│  (Port 3000)    │                 │   (Port 5000)    │
│                 │ <────────────── │                  │
│  - API Routes   │    JSON         │  - OR-Tools      │
│  - Model Builder│                 │  - ILP Solver    │
└─────────────────┘                 └──────────────────┘
```

### Step-by-Step Integration

#### 1. Set Up Python Environment

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install ortools flask flask-cors
```

#### 2. Create Python ILP Service

Create `python_solver/ilp_service.py`:

```python
from ortools.linear_solver import pywraplp
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'solver': 'OR-Tools'})

@app.route('/solve', methods=['POST'])
def solve_ilp():
    """
    Solve ILP scheduling problem
    Input: ILP model from Node.js
    Output: Optimal schedule
    """
    model_data = request.json
    
    # Create SCIP solver (or GLOP, CBC, etc.)
    solver = pywraplp.Solver.CreateSolver('SCIP')
    if not solver:
        return jsonify({'error': 'Solver not available'}), 500
    
    # Extract model components
    variables_def = model_data['variables']
    constraints_def = model_data['constraints']
    objective_def = model_data['objective']
    
    # Create decision variables
    variables = {}
    for var_def in variables_def:
        var_name = var_def['name']
        if var_def['type'] == 'binary':
            variables[var_name] = solver.BoolVar(var_name)
        else:
            variables[var_name] = solver.IntVar(0, 1, var_name)
    
    # Add constraints
    for constraint in constraints_def:
        ct_type = constraint['type']
        
        if ct_type == 'coverage':
            # Sum of assignments >= required
            role = constraint['role']
            slot = constraint['timeslot']
            required_count = constraint['rhs']
            
            # Find all variables for this role/slot
            relevant_vars = [
                variables[v['name']] 
                for v in variables_def 
                if v['role'] == role and v['timeslot'] == slot
            ]
            
            if relevant_vars:
                solver.Add(sum(relevant_vars) >= required_count)
        
        elif ct_type == 'availability':
            # Staff not available at this slot
            var_name = f"x_{constraint['staff']}_{constraint['timeslot']}"
            if var_name in variables:
                solver.Add(variables[var_name] == 0)
        
        elif ct_type == 'single_role_per_slot':
            # Staff can have at most 1 role at a timeslot
            staff = constraint['staff']
            slot = constraint['timeslot']
            relevant_vars = [
                variables[v['name']]
                for v in variables_def
                if v['staff'] == staff and v['timeslot'] == slot
            ]
            if relevant_vars:
                solver.Add(sum(relevant_vars) <= 1)
        
        # Add more constraint types as needed...
    
    # Set objective
    objective = solver.Objective()
    for coeff_def in objective_def['coefficients']:
        var_name = coeff_def['variable']
        if var_name in variables:
            objective.SetCoefficient(variables[var_name], coeff_def['coefficient'])
    
    if objective_def['type'] == 'minimize':
        objective.SetMinimization()
    else:
        objective.SetMaximization()
    
    # Solve
    status = solver.Solve()
    
    # Extract solution
    if status == pywraplp.Solver.OPTIMAL:
        solution_vars = {
            var_name: var.solution_value() 
            for var_name, var in variables.items()
        }
        
        # Build schedule from solution
        shifts = []
        for var_def in variables_def:
            var_name = var_def['name']
            if solution_vars.get(var_name, 0) > 0.5:  # Assigned
                shifts.append({
                    'staffId': var_def['staff'],
                    'role': var_def['role'],
                    'timeslot': var_def['timeslot']
                })
        
        return jsonify({
            'schedule': {'shifts': shifts},
            'metadata': {
                'solver': 'OR-Tools-SCIP',
                'isOptimal': True,
                'status': 'OPTIMAL',
                'objectiveValue': solver.Objective().Value(),
                'wallTime': solver.wall_time()
            }
        })
    
    elif status == pywraplp.Solver.FEASIBLE:
        return jsonify({
            'error': 'Only feasible solution found (not optimal)',
            'status': 'FEASIBLE'
        }), 200
    
    else:
        return jsonify({
            'error': 'No solution found',
            'status': 'INFEASIBLE'
        }), 400

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
```

#### 3. Update Node.js ILP Module

Modify `src/services/scheduler/ilp/index.js`:

```javascript
const axios = require('axios');
const { buildILPModel } = require('./model-builder');
const { createSchedule, createShift } = require('../../../models/scheduleModel');

const PYTHON_SOLVER_URL = process.env.PYTHON_SOLVER_URL || 'http://localhost:5000';

async function solveILP({ date, restaurant, staffList, bookings, options = {} }) {
  console.log('[ILP] Building model...');
  
  // Build ILP model
  const model = buildILPModel({
    date,
    restaurant,
    staffList,
    bookings,
    required: options.required,
    slots: options.slots || []
  });
  
  try {
    console.log('[ILP] Sending to Python solver...');
    const response = await axios.post(`${PYTHON_SOLVER_URL}/solve`, model, {
      timeout: 30000 // 30 second timeout
    });
    
    const { schedule: solutionData, metadata } = response.data;
    
    // Convert solution to our schedule format
    const schedule = createSchedule(date, restaurant);
    
    // Group consecutive timeslots into shifts
    const shiftsByStaff = groupTimeslotsIntoShifts(solutionData.shifts);
    
    shiftsByStaff.forEach(shift => {
      schedule.addShift(createShift(
        shift.staffId,
        shift.role,
        shift.startTime,
        shift.endTime,
        shift.break
      ));
    });
    
    console.log(`[ILP] Optimal solution found with ${schedule.shifts.length} shifts`);
    
    return {
      schedule,
      metadata: {
        ...metadata,
        solver: 'OR-Tools (Python)'
      }
    };
    
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      throw new Error('Python ILP solver not running. Start it with: python python_solver/ilp_service.py');
    }
    throw error;
  }
}

function groupTimeslotsIntoShifts(timeslotAssignments) {
  // Convert individual timeslot assignments into contiguous shifts
  // Implementation details...
  return [];
}

module.exports = { solveILP, validateModel };
```

#### 4. Environment Configuration

Add to `.env`:
```env
PYTHON_SOLVER_URL=http://localhost:5000
USE_ILP_SOLVER=false  # Set to true when Python service is ready
```

#### 5. Running Both Services

**Terminal 1 - Python Solver:**
```bash
cd python_solver
python ilp_service.py
# Server running on http://localhost:5000
```

**Terminal 2 - Node.js API:**
```bash
npm start
# Server running on http://localhost:3000
```

### Testing the Integration

```bash
# Test Python solver health
curl http://localhost:5000/health

# Generate schedule using ILP
curl -X POST http://localhost:3000/api/schedules/generate/ilp \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2025-11-15",
    "bookings": [{"time": "12:00", "partySize": 4, "covers": 4}]
  }'
```

### Deployment Considerations

#### Docker Deployment

Create `docker-compose.yml`:
```yaml
version: '3.8'
services:
  nodejs:
    build: .
    ports:
      - "3000:3000"
    environment:
      - PYTHON_SOLVER_URL=http://python-solver:5000
    depends_on:
      - python-solver
  
  python-solver:
    build: ./python_solver
    ports:
      - "5000:5000"
```

#### Performance Tuning

- **Solver Selection**: SCIP (open-source) vs Gurobi (commercial, faster)
- **Time Limits**: Set `solver.SetTimeLimit(5000)` for 5-second max
- **Warm Start**: Provide greedy solution as starting point
- **Parallel Solving**: Use `solver.SetNumThreads(4)`

### Fallback Strategy

```javascript
async function generateSchedule(input, preferILP = false) {
  if (preferILP && process.env.USE_ILP_SOLVER === 'true') {
    try {
      return await solveILP(input);
    } catch (error) {
      console.warn('ILP solver failed, falling back to greedy:', error.message);
      return generateRota(input);
    }
  }
  return generateRota(input);
}
```

## Model Extensions

### Adding New Constraints

To add new constraints (e.g., "staff X must work with staff Y"):

1. Update `model-builder.js` to include new constraint type
2. Add constraint handling in Python solver
3. Test with unit tests

Example:
```javascript
// model-builder.js
constraints.push({
  type: 'paired_staff',
  staff1: 's1',
  staff2: 's2',
  description: 'Staff s1 and s2 must work together'
});
```

```python
# Python solver
elif ct_type == 'paired_staff':
    # Ensure both assigned or both unassigned
    solver.Add(sum_assignments[staff1] == sum_assignments[staff2])
```

## Resources

- [OR-Tools Documentation](https://developers.google.com/optimization)
- [SCIP Solver](https://scipopt.org/)
- [Linear Programming Guide](https://en.wikipedia.org/wiki/Linear_programming)
