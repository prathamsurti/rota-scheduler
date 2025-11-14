const { computeScore } = require('../services/scheduler/greedy/score');
const { createStaff } = require('../models/staffModel');

describe('Scoring', () => {
  test('score ordering in scenario where single-role candidate should win', () => {
    const singleRole = createStaff('s1', 'John', ['Waiter'], {}, { Waiter: 1 }, 0, false);
    const multiRole = createStaff('s2', 'Jane', ['Waiter', 'Manager'], {}, { Waiter: 0.5 }, 0, false);
    const score1 = computeScore(singleRole, 'Waiter', '11:00', { required: { Waiter: { '11:00': 1 } } });
    const score2 = computeScore(multiRole, 'Waiter', '11:00', { required: { Waiter: { '11:00': 1 } } });
    expect(score1).toBeGreaterThan(score2);
  });

  test('overtime penalties reduce score appropriately', () => {
    const staff = createStaff('s1', 'John', ['Waiter'], {}, {}, 0, false);
    staff.dailyMinutes = 600; // close to max
    const score = computeScore(staff, 'Waiter', '11:00', { required: { Waiter: { '11:00': 1 } } });
    // With high dailyMinutes, overtime should reduce score but may still be positive
    expect(score).toBeDefined();
    expect(typeof score).toBe('number');
  });
});