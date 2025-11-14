const { createStaff } = require('../src/models/staffModel');
const { createBooking } = require('../src/models/bookingModel');
const { createSchedule, createShift } = require('../src/models/scheduleModel');

describe('Placeholder Tests', () => {
  test('createStaff works', () => {
    const staff = createStaff('s1', 'John', ['Waiter'], {}, {}, 0, false);
    expect(staff.name).toBe('John');
    expect(staff.roles).toEqual(['Waiter']);
  });

  test('createBooking works', () => {
    const booking = createBooking('12:00', 4, 4);
    expect(booking.time).toBe('12:00');
    expect(booking.covers).toBe(4);
  });

  test('createSchedule works', () => {
    const schedule = createSchedule('2023-01-01', 'Test');
    expect(schedule.date).toBe('2023-01-01');
    expect(schedule.shifts).toEqual([]);
  });
});