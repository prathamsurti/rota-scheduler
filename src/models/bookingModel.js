function createBooking(time, partySize, covers) {
  return {
    time, // 'HH:MM'
    partySize,
    covers // number of covers
  };
}

module.exports = { createBooking };