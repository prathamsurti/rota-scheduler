const { createStaff } = require('../models/staffModel');
const { createBooking } = require('../models/bookingModel');
const { generateRota } = require('../services/scheduler/greedy');
const memoryDb = require('../services/datastore/memoryDb');

/**
 * Seeds the current month with schedules automatically on server startup
 */
function seedCurrentMonth() {
  console.log('🌱 Seeding current month schedules...');

  // Create sample staff
  const staff = [
    createStaff({
      id: 's1',
      name: 'Alice Johnson',
      roles: ['Waiter'],
      availability: createFullAvailability(),
      preferences: { Waiter: 0.9 },
      cost: 15,
      noDoubleShift: false
    }),
    createStaff({
      id: 's2',
      name: 'Bob Smith',
      roles: ['Waiter', 'Bartender'],
      availability: createFullAvailability(),
      preferences: { Waiter: 0.8, Bartender: 0.7 },
      cost: 16,
      noDoubleShift: false
    }),
    createStaff({
      id: 's3',
      name: 'Charlie Davis',
      roles: ['Manager'],
      availability: createFullAvailability(),
      preferences: { Manager: 1.0 },
      cost: 22,
      noDoubleShift: false
    }),
    createStaff({
      id: 's4',
      name: 'Diana Lee',
      roles: ['Manager', 'Waiter'],
      availability: createFullAvailability(),
      preferences: { Manager: 0.85, Waiter: 0.6 },
      cost: 20,
      noDoubleShift: false
    }),
    createStaff({
      id: 's5',
      name: 'Ethan Brown',
      roles: ['Chef'],
      availability: createFullAvailability(),
      preferences: { Chef: 0.95 },
      cost: 24,
      noDoubleShift: false
    }),
    createStaff({
      id: 's6',
      name: 'Fiona White',
      roles: ['Chef', 'Waiter'],
      availability: createFullAvailability(),
      preferences: { Chef: 0.7, Waiter: 0.8 },
      cost: 18,
      noDoubleShift: false
    }),
    createStaff({
      id: 's7',
      name: 'George Miller',
      roles: ['Host'],
      availability: createFullAvailability(),
      preferences: { Host: 0.9 },
      cost: 14,
      noDoubleShift: false
    })
  ];

  // Store staff in memory
  memoryDb.saveStaff(staff);

  // Get current month dates
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  let schedulesGenerated = 0;

  // Generate schedules for each day of the current month
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const date = new Date(year, month, d);
    const dateStr = date.toISOString().split('T')[0];
    const dayOfWeek = date.getDay();

    // Create bookings based on day of week (more on weekends, less on Monday)
    const bookings = createBookingsForDay(dateStr, dayOfWeek);

    try {
      const schedule = generateRota({
        date: dateStr,
        restaurant: 'Demo Restaurant',
        staffList: staff,
        bookings,
        options: {
          openTime: '11:00',
          closeTime: '22:00'
        }
      });

      memoryDb.saveSchedule(dateStr, schedule);
      schedulesGenerated++;
    } catch (error) {
      if (schedulesGenerated === 0) {
        // Only log first error in detail
        console.error(`Failed to generate schedule for ${dateStr}:`, error);
        console.error('Sample staff object:', JSON.stringify(staff[0], null, 2));
      }
    }
  }

  console.log(`✅ Seeded ${schedulesGenerated} schedules for ${getMonthName(month)} ${year}`);
  console.log(`📅 Date range: ${firstDay.toISOString().split('T')[0]} to ${lastDay.toISOString().split('T')[0]}`);
  console.log(`👥 Staff members: ${staff.length}`);
}

/**
 * Creates bookings for a specific day based on day of week
 */
function createBookingsForDay(dateStr, dayOfWeek) {
  const bookings = [];

  // Monday = 1, Sunday = 0
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6; // Sunday or Saturday
  const isFriday = dayOfWeek === 5;

  // Lunch service
  if (dayOfWeek !== 1) { // No lunch on Mondays
    bookings.push(
      createBooking({ time: '12:00', partySize: 4, covers: isWeekend ? 6 : 4 }),
      createBooking({ time: '12:30', partySize: 4, covers: isWeekend ? 5 : 3 }),
      createBooking({ time: '13:00', partySize: 6, covers: isWeekend ? 8 : 6 })
    );
  }

  // Dinner service (busier on weekends and Friday)
  const dinnerMultiplier = isWeekend ? 1.5 : (isFriday ? 1.3 : 1);
  
  bookings.push(
    createBooking({ time: '18:00', partySize: 8, covers: Math.round(8 * dinnerMultiplier) }),
    createBooking({ time: '18:30', partySize: 6, covers: Math.round(6 * dinnerMultiplier) }),
    createBooking({ time: '19:00', partySize: 4, covers: Math.round(4 * dinnerMultiplier) }),
    createBooking({ time: '19:30', partySize: 6, covers: Math.round(6 * dinnerMultiplier) }),
    createBooking({ time: '20:00', partySize: 4, covers: Math.round(4 * dinnerMultiplier) })
  );

  if (isWeekend || isFriday) {
    bookings.push(
      createBooking({ time: '20:30', partySize: 4, covers: Math.round(4 * dinnerMultiplier) }),
      createBooking({ time: '21:00', partySize: 2, covers: Math.round(2 * dinnerMultiplier) })
    );
  }

  return bookings;
}

/**
 * Creates full availability (9 AM to 11 PM, all days)
 */
function createFullAvailability() {
  const availability = {};
  const hours = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
    '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
    '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
    '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
    '21:00', '21:30', '22:00', '22:30', '23:00'
  ];

  hours.forEach(time => {
    availability[time] = 1; // 1 = available
  });

  return availability;
}

/**
 * Get month name from month index
 */
function getMonthName(monthIndex) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return months[monthIndex];
}

module.exports = { seedCurrentMonth };
