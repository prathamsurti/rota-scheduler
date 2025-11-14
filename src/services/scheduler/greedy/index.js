const { createSchedule, createShift } = require('../../../models/scheduleModel');
const { SLOT_MINUTES, BREAK_THRESHOLD_MINUTES, BREAK_DURATION_MINUTES, MAX_DAY_MINUTES, DEFAULT_MIN_SHIFT_MINUTES, MAX_SHIFTS_PER_DAY } = require('../../../config/defaults');
const { isAvailable, satisfiesDailyMinutes, canInsertBreak, wouldViolateNoDouble } = require('./heuristics');
const { computeScore } = require('./score');
const { addMinutes, format } = require('date-fns');

// Store last decisions for debugging
const lastDecisions = [];

function generateRota({ date, restaurant, staffList, bookings, options = {} }) {
  const schedule = createSchedule(date, restaurant);

  // Build timeslots: 30-min slots between open/close
  const openTime = options.openTime || '09:00';
  const closeTime = options.closeTime || '23:00';
  const slots = buildTimeslots(openTime, closeTime);

  // Compute required[role][t] from bookings
  const required = computeRequired(bookings, slots);

  // Sort staff by availability_count ascending
  staffList.sort((a, b) => countAvailability(a, slots) - countAvailability(b, slots));

  // Iterate role × timeslots and assign
  for (const role of Object.keys(required)) {
    for (const slot of slots) {
      const needed = required[role][slot];
      if (needed <= 0) continue;

      // Find best candidate
      let bestCandidate = null;
      let bestScore = -Infinity;
      for (const candidate of staffList) {
        if (!candidate.roles.includes(role)) continue;
        if (!isAvailable(candidate, slot)) continue;

        const score = computeScore(candidate, role, slot, { required, schedule });
        if (score > bestScore) {
          bestScore = score;
          bestCandidate = candidate;
        }
      }

      if (bestCandidate) {
        // Log decision
        const decision = {
          candidateId: bestCandidate.id,
          candidateName: bestCandidate.name,
          role,
          slot,
          score: bestScore,
          timestamp: new Date().toISOString()
        };
        lastDecisions.push(decision);
        console.log('[Assignment]', JSON.stringify(decision, null, 2));

        // Assign shift (merge contiguous if possible)
        assignShift(schedule, bestCandidate, role, slot);
      }
    }
  }

  // Post-process: merge contiguous runs, mark breaks
  postProcess(schedule);

  return schedule;
}

function buildTimeslots(open, close) {
  const slots = [];
  let current = new Date(`1970-01-01T${open}:00`);
  const end = new Date(`1970-01-01T${close}:00`);
  while (current < end) {
    slots.push(format(current, 'HH:mm'));
    current = addMinutes(current, SLOT_MINUTES);
  }
  return slots;
}

function computeRequired(bookings, slots) {
  // Simple: covers -> waiters = ceil(covers/4), etc.
  const required = { Waiter: {}, Manager: {} };
  // Placeholder: assume some mapping
  for (const slot of slots) {
    required.Waiter[slot] = 2; // example
    required.Manager[slot] = 1;
  }
  return required;
}

function countAvailability(staff, slots) {
  return slots.filter(slot => isAvailable(staff, slot)).length;
}

function assignShift(schedule, candidate, role, slot) {
  // Placeholder: create a 2-hour shift starting at slot
  const start = slot;
  const end = format(addMinutes(new Date(`1970-01-01T${start}:00`), 120), 'HH:mm');
  const shift = createShift(candidate.id, role, start, end);
  schedule.addShift(shift);
  candidate.addShift(shift);
}

function postProcess(schedule) {
  // Merge contiguous, add breaks if >6h
  // Placeholder
}

function getLastDecisions() {
  return lastDecisions.slice(-50); // Return last 50 decisions
}

function clearLastDecisions() {
  lastDecisions.length = 0;
}

module.exports = { generateRota, getLastDecisions, clearLastDecisions };