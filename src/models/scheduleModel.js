function createSchedule(date, restaurant) {
  return {
    date,
    restaurant,
    shifts: [], // array of shifts
    addShift(shift) {
      this.shifts.push(shift);
    }
  };
}

function createShift(staffId, role, startTime, endTime, breakInfo = null) {
  const start = new Date(`1970-01-01T${startTime}:00`);
  const end = new Date(`1970-01-01T${endTime}:00`);
  const workingMinutes = (end - start) / 60000 - (breakInfo ? breakInfo.duration : 0);
  return {
    staffId,
    role,
    startTime,
    endTime,
    break: breakInfo, // {start: 'HH:MM', end: 'HH:MM', duration: 45}
    workingMinutes
  };
}

module.exports = { createSchedule, createShift };