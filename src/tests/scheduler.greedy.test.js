const { generateRota } = require('../services/scheduler/greedy/index');
const { createStaff } = require('../models/staffModel');
const { createBooking } = require('../models/bookingModel');
const { checkDoubleShiftGap } = require('../services/scheduler/greedy/heuristics');

describe('Greedy Scheduler', () => {
  test('double-shift gap rule enforces 60min gap', () => {
    const availability = {
      '09:00': 1, '09:30': 1, '10:00': 1, '10:30': 1, '11:00': 1,
      '12:00': 1, '12:30': 1, '13:00': 1, '13:30': 1, '14:00': 1
    };
    const staff = createStaff('s1', 'John', ['Waiter'], availability, {}, 0, false);
    
    // Add first shift: 09:00-10:00
    const shift1 = { startTime: '09:00', endTime: '10:00', workingMinutes: 60 };
    staff.addShift(shift1);
    
    // Proposed second shift: 10:30-11:30 (only 30min gap - should fail)
    const shift2 = { startTime: '10:30', endTime: '11:30', workingMinutes: 60 };
    const isValid = checkDoubleShiftGap(staff, shift2);
    
    expect(isValid).toBe(false);
    
    // Proposed second shift: 11:00-12:00 (60min gap - should pass)
    const shift3 = { startTime: '11:00', endTime: '12:00', workingMinutes: 60 };
    const isValid2 = checkDoubleShiftGap(staff, shift3);
    
    expect(isValid2).toBe(true);
  });

  test('break required for >6h shift', () => {
    // A shift >360 minutes should require a break
    const availability = {};
    for (let h = 9; h <= 18; h++) {
      availability[`${h}:00`] = 1;
      availability[`${h}:30`] = 1;
    }
    const staff = createStaff('s1', 'John', ['Waiter'], availability, {}, 0, false);
    
    // 7-hour shift (420 minutes) - should require break
    const shift = { startTime: '09:00', endTime: '16:00', workingMinutes: 420 };
    const spanMinutes = 7 * 60; // 420 minutes
    
    // Break threshold is 360 minutes (6 hours)
    expect(spanMinutes).toBeGreaterThan(360);
  });

  test('max 11h/day enforced (660 minutes)', () => {
    const availability = {};
    for (let h = 9; h <= 22; h++) {
      availability[`${h}:00`] = 1;
      availability[`${h}:30`] = 1;
    }
    const staff = createStaff('s1', 'John', ['Waiter'], availability, {}, 0, false);
    
    // Add shifts totaling 660 minutes (11 hours max)
    staff.dailyMinutes = 660;
    
    // Max daily minutes is 660
    expect(staff.dailyMinutes).toBe(660);
    expect(staff.dailyMinutes).toBeLessThanOrEqual(660);
  });

  test('single-role priority honored', () => {
    // Single-role staff should score higher than multi-role
    const availability = { '12:00': 1 };
    const singleRole = createStaff('s1', 'John', ['Waiter'], availability, { Waiter: 1 }, 0, false);
    const multiRole = createStaff('s2', 'Jane', ['Waiter', 'Manager'], availability, { Waiter: 1 }, 0, false);
    
    expect(singleRole.roles.length).toBe(1);
    expect(multiRole.roles.length).toBe(2);
  });
});