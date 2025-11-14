const { addMinutes, format, parse } = require('date-fns');

/**
 * Map bookings to required staff per role per timeslot
 * Heuristic: covers → required waiters = ceil(covers/4)
 * Manager: 1 required at all times during service
 * 
 * @param {Array} bookings - Array of booking objects
 * @param {Array} slots - Array of timeslot strings ['HH:mm', ...]
 * @param {Object} options - Configuration options
 * @returns {Object} required[role][timeslot] = count
 */
function mapBookingsToRequired(bookings, slots, options = {}) {
  const required = {
    Waiter: {},
    Manager: {},
    Chef: {}
  };

  // Initialize all slots to 0
  for (const slot of slots) {
    required.Waiter[slot] = 0;
    required.Manager[slot] = 0;
    required.Chef[slot] = 0;
  }

  // Map bookings to timeslots
  for (const booking of bookings) {
    const bookingTime = booking.time;
    const covers = booking.covers;

    // Find the slot for this booking
    const slotIndex = slots.indexOf(bookingTime);
    if (slotIndex === -1) continue;

    // Waiters needed: ceil(covers/4)
    const waitersNeeded = Math.ceil(covers / 4);

    // Spread demand over booking time + next 2 hours (4 x 30min slots)
    for (let i = 0; i < 4 && slotIndex + i < slots.length; i++) {
      const slot = slots[slotIndex + i];
      required.Waiter[slot] = Math.max(required.Waiter[slot], waitersNeeded);
      required.Manager[slot] = 1; // Always need at least 1 manager
      required.Chef[slot] = Math.max(required.Chef[slot], Math.ceil(covers / 8));
    }
  }

  return required;
}

module.exports = { mapBookingsToRequired };
