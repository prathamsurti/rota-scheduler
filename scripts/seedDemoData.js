const { generateRota } = require('../src/services/scheduler/greedy/index');
const { createStaff } = require('../src/models/staffModel');
const { createBooking } = require('../src/models/bookingModel');
const { saveSchedule, saveStaff } = require('../src/services/datastore/memoryDb');
const fs = require('fs');
const { format } = require('date-fns');

console.log('=== Rota Scheduler Demo Data Seed ===\n');

// Create staff with availability
function createAvailability() {
  const availability = {};
  for (let h = 9; h <= 22; h++) {
    availability[`${h.toString().padStart(2, '0')}:00`] = 1;
    availability[`${h.toString().padStart(2, '0')}:30`] = 1;
  }
  return availability;
}

const availability = createAvailability();

const staff = [
  createStaff('s1', 'John Smith', ['Waiter'], availability, { Waiter: 1.0 }, 15, false),
  createStaff('s2', 'Jane Doe', ['Waiter'], availability, { Waiter: 0.9 }, 14, false),
  createStaff('s3', 'Bob Manager', ['Manager'], availability, { Manager: 1.0 }, 20, false),
  createStaff('s4', 'Alice Multi', ['Waiter', 'Manager'], availability, { Waiter: 0.8, Manager: 0.7 }, 18, false),
  createStaff('s5', 'Charlie Chef', ['Chef'], availability, { Chef: 1.0 }, 22, false),
  createStaff('s6', 'Emma Waiter', ['Waiter'], availability, { Waiter: 0.85 }, 16, true), // no double shift
  createStaff('s7', 'David Senior', ['Waiter'], availability, { Waiter: 0.95 }, 17, false)
];

console.log(`Created ${staff.length} staff members:`);
staff.forEach(s => {
  console.log(`  - ${s.name} (${s.roles.join(', ')}) - Cost: £${s.cost}/hr, No Double: ${s.noDoubleShift}`);
});

// Create bookings for a busy day
const bookings = [
  createBooking('12:00', 4, 4),
  createBooking('12:30', 2, 2),
  createBooking('13:00', 6, 6),
  createBooking('13:30', 4, 4),
  createBooking('14:00', 8, 8),
  createBooking('18:00', 4, 4),
  createBooking('18:30', 6, 6),
  createBooking('19:00', 8, 8),
  createBooking('19:30', 4, 4),
  createBooking('20:00', 10, 10),
  createBooking('20:30', 6, 6),
  createBooking('21:00', 4, 4)
];

console.log(`\nCreated ${bookings.length} bookings`);
console.log(`Total covers: ${bookings.reduce((sum, b) => sum + b.covers, 0)}\n`);

// Generate rota
const date = format(new Date(), 'yyyy-MM-dd');
console.log(`Generating rota for ${date}...\n`);

const schedule = generateRota({
  date,
  restaurant: 'Demo Restaurant',
  staffList: staff,
  bookings,
  options: {
    openTime: '11:00',
    closeTime: '22:00'
  }
});

// Save to memory
saveSchedule(date, schedule);
saveStaff(staff);

console.log(`\n=== Rota Generated ===`);
console.log(`Total shifts: ${schedule.shifts.length}`);
console.log(`Date: ${schedule.date}`);
console.log(`Restaurant: ${schedule.restaurant}\n`);

// Group shifts by staff
const shiftsByStaff = {};
schedule.shifts.forEach(shift => {
  if (!shiftsByStaff[shift.staffId]) {
    shiftsByStaff[shift.staffId] = [];
  }
  shiftsByStaff[shift.staffId].push(shift);
});

console.log('=== Shifts by Staff ===');
Object.keys(shiftsByStaff).forEach(staffId => {
  const staffMember = staff.find(s => s.id === staffId);
  const shifts = shiftsByStaff[staffId];
  const totalMinutes = shifts.reduce((sum, s) => sum + s.workingMinutes, 0);
  console.log(`\n${staffMember.name} (${staffMember.roles.join(', ')}):`);
  shifts.forEach(s => {
    const breakInfo = s.break ? ` [BREAK: ${s.break.start}-${s.break.end}]` : '';
    console.log(`  ${s.startTime} - ${s.endTime} (${s.role}) ${s.workingMinutes}min${breakInfo}`);
  });
  console.log(`  Total: ${totalMinutes} minutes (${(totalMinutes / 60).toFixed(1)} hours)`);
});

// Export to CSV
const csvLines = [
  'Staff,Role,Start,End,Working Minutes,Break Start,Break End,Break Duration'
];

schedule.shifts.forEach(shift => {
  const staffMember = staff.find(s => s.id === shift.staffId);
  const breakStart = shift.break ? shift.break.start : '';
  const breakEnd = shift.break ? shift.break.end : '';
  const breakDuration = shift.break ? shift.break.duration : '';
  
  csvLines.push(
    `${staffMember.name},${shift.role},${shift.startTime},${shift.endTime},${shift.workingMinutes},${breakStart},${breakEnd},${breakDuration}`
  );
});

const csvContent = csvLines.join('\n');
fs.writeFileSync('rota-output.csv', csvContent);

console.log('\n=== CSV Export ===');
console.log('Rota exported to: rota-output.csv');
console.log(`\nDemo data seeding complete! ✓`);
