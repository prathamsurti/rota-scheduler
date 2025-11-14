const express = require('express');
const router = express.Router();
const { generateRota, getLastDecisions, clearLastDecisions } = require('../../services/scheduler/greedy/index');
const { solveILP, validateModel } = require('../../services/scheduler/ilp/index');
const { buildILPModel, exportModelToJSON } = require('../../services/scheduler/ilp/model-builder');
const { mapBookingsToRequired } = require('../../services/ingestion/mapper');
const { createStaff } = require('../../models/staffModel');
const { createBooking } = require('../../models/bookingModel');
const { addMinutes, format } = require('date-fns');
const { saveSchedule, getSchedule } = require('../../services/datastore/memoryDb');

/**
 * GET /api/debug/lastDecision
 * Show last assignment decisions for debugging
 */
router.get('/debug/lastDecision', (req, res) => {
  const decisions = getLastDecisions();
  res.json({
    success: true,
    count: decisions.length,
    decisions
  });
});

/**
 * DELETE /api/debug/lastDecision
 * Clear decision log
 */
router.delete('/debug/lastDecision', (req, res) => {
  clearLastDecisions();
  res.json({
    success: true,
    message: 'Decision log cleared'
  });
});

/**
 * GET /api/schedules/:date
 * Retrieve a saved schedule for a specific date
 */
router.get('/schedules/:date', async (req, res) => {
  try {
    const { date } = req.params;
    const schedule = getSchedule(date);

    if (!schedule) {
      return res.status(404).json({ error: `No schedule found for date ${date}` });
    }

    res.json({
      success: true,
      schedule
    });
  } catch (error) {
    console.error('Get schedule error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/schedules/generate/ilp
 * Generate schedule using ILP solver (stub)
 */
router.post('/schedules/generate/ilp', async (req, res) => {
  try {
    const { date, restaurant, bookings: bookingData, options } = req.body;

    if (!date || !bookingData) {
      return res.status(400).json({ error: 'Missing required fields: date, bookings' });
    }

    // Convert booking data to booking objects
    const bookings = bookingData.map(b => createBooking(b.time, b.partySize, b.covers));

    // Build timeslots
    const openTime = options?.openTime || '09:00';
    const closeTime = options?.closeTime || '23:00';
    const slots = buildTimeslots(openTime, closeTime);

    // Map bookings to required staff
    const required = mapBookingsToRequired(bookings, slots, options);

    // Create demo staff if not provided
    const staffList = createDemoStaff();

    // Build ILP model
    const ilpModel = buildILPModel({
      date,
      restaurant: restaurant || 'Demo Restaurant',
      staffList,
      bookings,
      required,
      slots
    });

    // Solve using ILP stub
    const result = await solveILP({
      date,
      restaurant: restaurant || 'Demo Restaurant',
      staffList,
      bookings,
      options: { ...options, openTime, closeTime, required }
    });

    // Save schedule
    saveSchedule(date, result.schedule);

    res.json({
      success: true,
      message: `Schedule generated using ILP solver (stub) for ${date}`,
      schedule: result.schedule,
      metadata: {
        ...result.metadata,
        totalShifts: result.schedule.shifts.length,
        totalStaff: staffList.length,
        modelVariables: ilpModel.variables.length,
        modelConstraints: ilpModel.constraints.length
      },
      ilpModel: options?.includeModel ? ilpModel : undefined
    });
  } catch (error) {
    console.error('ILP generate error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/schedules/generate
 * Generate and save a new schedule
 */
router.post('/schedules/generate', async (req, res) => {
  try {
    const { date, restaurant, bookings: bookingData, options } = req.body;

    if (!date || !bookingData) {
      return res.status(400).json({ error: 'Missing required fields: date, bookings' });
    }

    // Convert booking data to booking objects
    const bookings = bookingData.map(b => createBooking(b.time, b.partySize, b.covers));

    // Build timeslots
    const openTime = options?.openTime || '09:00';
    const closeTime = options?.closeTime || '23:00';
    const slots = buildTimeslots(openTime, closeTime);

    // Map bookings to required staff
    const required = mapBookingsToRequired(bookings, slots, options);

    // Create demo staff if not provided
    const staffList = createDemoStaff();

    // Generate rota
    const schedule = generateRota({
      date,
      restaurant: restaurant || 'Demo Restaurant',
      staffList,
      bookings,
      options: { ...options, openTime, closeTime, required }
    });

    // Save schedule to database
    saveSchedule(date, schedule);

    res.json({
      success: true,
      message: `Schedule generated and saved for ${date}`,
      schedule,
      metadata: {
        totalShifts: schedule.shifts.length,
        totalStaff: staffList.length
      }
    });
  } catch (error) {
    console.error('Generate schedule error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/preview
 * Generate a rota preview for given date and bookings
 */
router.post('/preview', async (req, res) => {
  try {
    console.log('Received request body:', JSON.stringify(req.body, null, 2));
    
    const { date, restaurant, bookings: bookingData, options } = req.body;

    if (!date || !bookingData) {
      return res.status(400).json({ 
        error: 'Missing required fields: date, bookings',
        received: { date, bookingData: bookingData ? 'present' : 'missing', body: req.body }
      });
    }

    // Convert booking data to booking objects
    const bookings = bookingData.map(b => createBooking(b.time, b.partySize, b.covers));

    // Build timeslots
    const openTime = options?.openTime || '09:00';
    const closeTime = options?.closeTime || '23:00';
    const slots = buildTimeslots(openTime, closeTime);

    // Map bookings to required staff
    const required = mapBookingsToRequired(bookings, slots, options);

    // Create demo staff if not provided
    const staffList = createDemoStaff();

    // Generate rota
    const schedule = generateRota({
      date,
      restaurant: restaurant || 'Demo Restaurant',
      staffList,
      bookings,
      options: { ...options, openTime, closeTime, required }
    });

    res.json({
      success: true,
      schedule,
      metadata: {
        totalShifts: schedule.shifts.length,
        totalStaff: staffList.length,
        required
      }
    });
  } catch (error) {
    console.error('Preview error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/schedules/:date/override
 * Override a schedule with admin edits
 */
router.post('/schedules/:date/override', async (req, res) => {
  try {
    const { date } = req.params;
    const { shifts, reason, adminId } = req.body;

    if (!shifts) {
      return res.status(400).json({ error: 'Missing required field: shifts' });
    }

    const existingSchedule = getSchedule(date);

    if (!existingSchedule) {
      return res.status(404).json({ error: `No schedule found for date ${date}` });
    }

    // Log the override
    const overrideLog = {
      timestamp: new Date().toISOString(),
      adminId: adminId || 'admin',
      date,
      reason: reason || 'Manual override',
      previousShiftCount: existingSchedule.shifts.length,
      newShiftCount: shifts.length
    };

    console.log('[Override]', JSON.stringify(overrideLog, null, 2));

    // Update schedule with new shifts
    existingSchedule.shifts = shifts;
    existingSchedule.overrideLog = existingSchedule.overrideLog || [];
    existingSchedule.overrideLog.push(overrideLog);

    saveSchedule(date, existingSchedule);

    res.json({
      success: true,
      message: `Schedule for ${date} has been overridden`,
      schedule: existingSchedule,
      overrideLog
    });
  } catch (error) {
    console.error('Override error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/schedules/:date/export.csv
 * Export schedule as CSV
 */
router.get('/schedules/:date/export.csv', async (req, res) => {
  try {
    const { date } = req.params;
    const schedule = getSchedule(date);

    if (!schedule) {
      return res.status(404).json({ error: `No schedule found for date ${date}` });
    }

    // Build CSV
    const csvLines = [
      'Staff ID,Role,Start Time,End Time,Working Minutes,Break Start,Break End,Break Duration'
    ];

    schedule.shifts.forEach(shift => {
      const breakStart = shift.break ? shift.break.start : '';
      const breakEnd = shift.break ? shift.break.end : '';
      const breakDuration = shift.break ? shift.break.duration : '';
      
      csvLines.push(
        `${shift.staffId},${shift.role},${shift.startTime},${shift.endTime},${shift.workingMinutes},${breakStart},${breakEnd},${breakDuration}`
      );
    });

    const csv = csvLines.join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="schedule-${date}.csv"`);
    res.send(csv);
  } catch (error) {
    console.error('Export CSV error:', error);
    res.status(500).json({ error: error.message });
  }
});

function buildTimeslots(open, close) {
  const slots = [];
  let current = new Date(`1970-01-01T${open}:00`);
  const end = new Date(`1970-01-01T${close}:00`);
  while (current < end) {
    slots.push(format(current, 'HH:mm'));
    current = addMinutes(current, 30);
  }
  return slots;
}

function createDemoStaff() {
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

module.exports = router;
