const { generateRota } = require('../services/scheduler/greedy/index');
const { fetchBookingsFromAPI } = require('../services/ingestion/apiAdapter');
const { mapBookingsToRequired } = require('../services/ingestion/mapper');
const { saveSchedule } = require('../services/datastore/memoryDb');
const { addDays, format } = require('date-fns');

/**
 * Daily Rota Job - Generates rota for the next day
 * Should be scheduled to run daily (e.g., at midnight or 6am)
 */
async function runDailyRotaJob(options = {}) {
  try {
    const restaurantId = options.restaurantId || 'default';
    const targetDate = options.date || format(addDays(new Date(), 1), 'yyyy-MM-dd');

    console.log(`[DailyRotaJob] Starting rota generation for ${targetDate}`);

    // Fetch bookings from API
    const bookings = await fetchBookingsFromAPI(restaurantId, targetDate);
    console.log(`[DailyRotaJob] Fetched ${bookings.length} bookings`);

    // Build timeslots
    const openTime = options.openTime || '09:00';
    const closeTime = options.closeTime || '23:00';
    const slots = buildTimeslots(openTime, closeTime);

    // Map bookings to required staff
    const required = mapBookingsToRequired(bookings, slots, options);

    // Get staff list (in production, this would come from database)
    const staffList = options.staffList || createDefaultStaff();

    // Generate rota
    const schedule = generateRota({
      date: targetDate,
      restaurant: options.restaurant || 'Default Restaurant',
      staffList,
      bookings,
      options: { ...options, openTime, closeTime, required }
    });

    // Save schedule
    saveSchedule(targetDate, schedule);

    console.log(`[DailyRotaJob] Successfully generated rota with ${schedule.shifts.length} shifts`);

    return {
      success: true,
      date: targetDate,
      shiftsGenerated: schedule.shifts.length,
      schedule
    };
  } catch (error) {
    console.error('[DailyRotaJob] Error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

function buildTimeslots(open, close) {
  const slots = [];
  const { addMinutes, format } = require('date-fns');
  let current = new Date(`1970-01-01T${open}:00`);
  const end = new Date(`1970-01-01T${close}:00`);
  while (current < end) {
    slots.push(format(current, 'HH:mm'));
    current = addMinutes(current, 30);
  }
  return slots;
}

function createDefaultStaff() {
  const { createStaff } = require('../models/staffModel');
  const availability = {};
  const slots = buildTimeslots('09:00', '23:00');
  slots.forEach(slot => availability[slot] = 1);

  return [
    createStaff('s1', 'John', ['Waiter'], availability, { Waiter: 1 }, 15, false),
    createStaff('s2', 'Jane', ['Waiter'], availability, { Waiter: 0.9 }, 14, false),
    createStaff('s3', 'Bob', ['Manager'], availability, { Manager: 1 }, 20, false),
    createStaff('s4', 'Alice', ['Waiter', 'Manager'], availability, { Waiter: 0.8, Manager: 0.7 }, 18, false),
    createStaff('s5', 'Charlie', ['Chef'], availability, { Chef: 1 }, 22, false)
  ];
}

/**
 * Schedule the job to run daily
 * In production, use node-cron or similar
 */
function scheduleDailyJob(cronTime = '0 6 * * *') {
  console.log(`[DailyRotaJob] Would schedule to run at: ${cronTime}`);
  // Example: const cron = require('node-cron');
  // cron.schedule(cronTime, () => runDailyRotaJob());
}

module.exports = { runDailyRotaJob, scheduleDailyJob };
