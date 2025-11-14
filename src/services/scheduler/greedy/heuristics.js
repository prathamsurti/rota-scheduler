const { MAX_DAY_MINUTES, DEFAULT_MIN_SHIFT_MINUTES, MAX_SHIFTS_PER_DAY, BREAK_THRESHOLD_MINUTES, BREAK_DURATION_MINUTES } = require('../../../config/defaults');

function isAvailable(candidate, timeslot) {
  // Check availability[s,t] === 1 (assume availability is object with timeslots)
  return candidate.availability[timeslot] === 1;
}

function satisfiesDailyMinutes(candidate, proposedShiftMinutes) {
  return candidate.dailyMinutes + proposedShiftMinutes <= MAX_DAY_MINUTES;
}

function canInsertBreak(candidate, shiftStart, shiftEnd) {
  // If span > BREAK_THRESHOLD, check if break can be inserted
  const span = (new Date(`1970-01-01T${shiftEnd}:00`) - new Date(`1970-01-01T${shiftStart}:00`)) / 60000; //Date na hisaabe null
  if (span > BREAK_THRESHOLD_MINUTES) {
    // Assume break in middle
    return span - BREAK_DURATION_MINUTES >= DEFAULT_MIN_SHIFT_MINUTES;
  }
  return true;
}

function wouldViolateNoDouble(candidate, proposedShift) {
  if (candidate.noDoubleShift) {
    return candidate.assignedShifts.length >= 1;
  }
  return false;
}

function checkDoubleShiftGap(candidate, proposedShift) {
  // If two shifts, gap >=60 min
  const shifts = candidate.assignedShifts.concat(proposedShift);
  if (shifts.length < 2) return true;
  shifts.sort((a,b) => a.startTime.localeCompare(b.startTime));
  for (let i = 1; i < shifts.length; i++) {
    const gap = (new Date(`1970-01-01T${shifts[i].startTime}:00`) - new Date(`1970-01-01T${shifts[i-1].endTime}:00`)) / 60000;
    if (gap < 60) return false;
  }
  return true;
}

function checkMaxShiftsPerDay(candidate) {
  return candidate.assignedShifts.length < MAX_SHIFTS_PER_DAY;
}

function checkSingleRolePerTimeslot(candidate, role, timeslot) {
  // Check if candidate already assigned another role at this timeslot
  return !candidate.assignedShifts.some(s => s.startTime <= timeslot && s.endTime > timeslot && s.role !== role);
}

module.exports = {
  isAvailable,
  satisfiesDailyMinutes,
  canInsertBreak,
  wouldViolateNoDouble,
  checkDoubleShiftGap,
  checkMaxShiftsPerDay,
  checkSingleRolePerTimeslot
};