const fs = require('fs');
const { createBooking } = require('../../models/bookingModel');

/**
 * Read bookings from CSV file
 * Expected CSV format: time,partySize,covers
 * Example: 12:00,4,4
 */
function readBookingsFromCSV(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.trim().split('\n');
    const bookings = [];

    // Skip header if present
    const startIndex = lines[0].includes('time') ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const [time, partySize, covers] = line.split(',').map(s => s.trim());
      bookings.push(createBooking(time, parseInt(partySize), parseInt(covers)));
    }

    return bookings;
  } catch (error) {
    throw new Error(`Failed to read CSV file: ${error.message}`);
  }
}

module.exports = { readBookingsFromCSV };
