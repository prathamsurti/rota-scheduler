const { BREAK_THRESHOLD_MINUTES, BREAK_DURATION_MINUTES, MAX_DAY_MINUTES, DEFAULT_MIN_SHIFT_MINUTES, MAX_SHIFTS_PER_DAY } = require('../../../config/defaults');

/**
 * ILP Model Builder
 * 
 * Converts our scheduling problem into a format suitable for ILP solvers.
 * This prepares data for external optimization tools like Python OR-Tools.
 * 
 * The model includes:
 * - Decision variables (staff × role × timeslot assignments)
 * - Hard constraints (availability, daily limits, breaks, etc.)
 * - Objective function (minimize cost while maximizing coverage)
 */

/**
 * Build ILP model from scheduling inputs
 * @returns {Object} ILP model ready for solver
 */
function buildILPModel({ date, restaurant, staffList, bookings, required, slots }) {
  const model = {
    metadata: {
      date,
      restaurant,
      generatedAt: new Date().toISOString(),
      solver: 'OR-Tools (Python)',
      modelType: 'Integer Linear Programming'
    },
    
    // Decision variables: x[s][r][t] = 1 if staff s is assigned role r at time t
    variables: buildVariables(staffList, slots),
    
    // Constraints
    constraints: buildConstraints(staffList, required, slots),
    
    // Objective function coefficients
    objective: buildObjective(staffList, required, slots),
    
    // Input data for reference
    input: {
      staff: serializeStaff(staffList),
      required: required,
      slots: slots,
      bookings: bookings.map(b => ({ time: b.time, covers: b.covers }))
    },
    
    // Configuration parameters
    parameters: {
      BREAK_THRESHOLD_MINUTES,
      BREAK_DURATION_MINUTES,
      MAX_DAY_MINUTES,
      MIN_SHIFT_MINUTES: DEFAULT_MIN_SHIFT_MINUTES,
      MAX_SHIFTS_PER_DAY
    }
  };
  
  return model;
}

/**
 * Define decision variables for ILP
 */
function buildVariables(staffList, slots) {
  const variables = [];
  
  staffList.forEach(staff => {
    staff.roles.forEach(role => {
      slots.forEach(slot => {
        variables.push({
          name: `x_${staff.id}_${role}_${slot.replace(':', '')}`,
          type: 'binary', // 0 or 1
          staff: staff.id,
          role: role,
          timeslot: slot
        });
      });
    });
  });
  
  return variables;
}

/**
 * Build constraint set for ILP
 */
function buildConstraints(staffList, required, slots) {
  const constraints = [];
  
  // 1. Coverage constraints: sum of assignments >= required
  Object.keys(required).forEach(role => {
    slots.forEach(slot => {
      if (required[role][slot] > 0) {
        constraints.push({
          type: 'coverage',
          name: `coverage_${role}_${slot.replace(':', '')}`,
          role,
          timeslot: slot,
          operator: '>=',
          rhs: required[role][slot],
          description: `At least ${required[role][slot]} ${role}(s) needed at ${slot}`
        });
      }
    });
  });
  
  // 2. Availability constraints: can only assign if available
  staffList.forEach(staff => {
    slots.forEach(slot => {
      if (!staff.availability[slot]) {
        constraints.push({
          type: 'availability',
          name: `avail_${staff.id}_${slot.replace(':', '')}`,
          staff: staff.id,
          timeslot: slot,
          operator: '=',
          rhs: 0,
          description: `${staff.name} not available at ${slot}`
        });
      }
    });
  });
  
  // 3. Max daily minutes constraint
  staffList.forEach(staff => {
    constraints.push({
      type: 'max_daily_minutes',
      name: `maxhours_${staff.id}`,
      staff: staff.id,
      operator: '<=',
      rhs: MAX_DAY_MINUTES,
      description: `${staff.name} max ${MAX_DAY_MINUTES} minutes per day`
    });
  });
  
  // 4. Max shifts per day
  staffList.forEach(staff => {
    constraints.push({
      type: 'max_shifts',
      name: `maxshifts_${staff.id}`,
      staff: staff.id,
      operator: '<=',
      rhs: MAX_SHIFTS_PER_DAY,
      description: `${staff.name} max ${MAX_SHIFTS_PER_DAY} shifts per day`
    });
  });
  
  // 5. Single role per timeslot
  staffList.forEach(staff => {
    slots.forEach(slot => {
      constraints.push({
        type: 'single_role_per_slot',
        name: `singlerole_${staff.id}_${slot.replace(':', '')}`,
        staff: staff.id,
        timeslot: slot,
        operator: '<=',
        rhs: 1,
        description: `${staff.name} can have at most 1 role at ${slot}`
      });
    });
  });
  
  return constraints;
}

/**
 * Build objective function for minimization
 */
function buildObjective(staffList, required, slots) {
  const coefficients = [];
  
  staffList.forEach(staff => {
    staff.roles.forEach(role => {
      slots.forEach(slot => {
        // Cost coefficient = staff cost - coverage priority
        const cost = staff.cost || 0;
        const urgency = required[role] && required[role][slot] ? required[role][slot] * 10 : 0;
        
        coefficients.push({
          variable: `x_${staff.id}_${role}_${slot.replace(':', '')}`,
          coefficient: cost - urgency, // Minimize cost, maximize coverage
          staff: staff.id,
          role,
          timeslot: slot
        });
      });
    });
  });
  
  return {
    type: 'minimize',
    coefficients
  };
}

/**
 * Serialize staff data for ILP input
 */
function serializeStaff(staffList) {
  return staffList.map(s => ({
    id: s.id,
    name: s.name,
    roles: s.roles,
    cost: s.cost,
    noDoubleShift: s.noDoubleShift,
    availableSlots: Object.keys(s.availability).filter(slot => s.availability[slot] === 1)
  }));
}

/**
 * Export model to JSON string (for sending to external solver)
 */
function exportModelToJSON(model) {
  return JSON.stringify(model, null, 2);
}

module.exports = {
  buildILPModel,
  exportModelToJSON
};
