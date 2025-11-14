const { createBooking } = require('../../models/bookingModel');

/**
 * API adapter stub - simulates fetching bookings from external API
 * In production, this would use axios to call a real API endpoint
 */
async function fetchBookingsFromAPI(restaurantId, date) {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 100));

  // Return demo booking data
  const demoBookings = [
    { time: '12:00', partySize: 4, covers: 4 },
    { time: '12:30', partySize: 2, covers: 2 },
    { time: '13:00', partySize: 6, covers: 6 },
    { time: '18:00', partySize: 4, covers: 4 },
    { time: '18:30', partySize: 3, covers: 3 },
    { time: '19:00', partySize: 8, covers: 8 },
    { time: '19:30', partySize: 4, covers: 4 },
    { time: '20:00', partySize: 2, covers: 2 }
  ];

  return demoBookings.map(b => createBooking(b.time, b.partySize, b.covers));
}

module.exports = { fetchBookingsFromAPI };
