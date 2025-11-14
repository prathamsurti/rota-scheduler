function createStaff(id, name, roles, availability, preferences = {}, cost = 0, noDoubleShift = false) {
  return {
    id,
    name,
    roles, // array of roles qualified for
    availability, // object {date: {start: 'HH:MM', end: 'HH:MM'} or timeslot availability}
    preferences, // {role: score}
    cost,
    noDoubleShift,
    assignedShifts: [],
    dailyMinutes: 0,
    addShift(shift) {
      this.assignedShifts.push(shift);
      this.dailyMinutes += shift.workingMinutes + (shift.break ? shift.break.duration : 0);
    }
  };
}

module.exports = { createStaff };