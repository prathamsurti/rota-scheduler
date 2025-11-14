/**
 * Quick script to generate this week's schedules
 * Run: node scripts/generateThisWeek.js
 */

const axios = require('axios');

const API_BASE = 'http://localhost:3000/api';

async function generateThisWeek() {
  console.log('📅 Generating schedules for this week...\n');

  // Get Monday of current week
  const now = new Date();
  const dayOfWeek = now.getDay();
  const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Adjust when day is Sunday
  const monday = new Date(now.setDate(diff));

  // Generate for 7 days starting Monday
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const dateStr = date.toISOString().split('T')[0];
    const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];

    const body = {
      date: dateStr,
      restaurant: 'Demo Restaurant',
      bookings: [
        { time: '12:00', partySize: 4, covers: 4 },
        { time: '13:00', partySize: 6, covers: 6 },
        { time: '18:00', partySize: 8, covers: 8 },
        { time: '19:00', partySize: 4, covers: 4 }
      ],
      options: {
        openTime: '11:00',
        closeTime: '22:00'
      }
    };

    try {
      const response = await axios.post(`${API_BASE}/schedules/generate`, body);
      console.log(`✅ ${dayName} ${dateStr} - ${response.data.metadata.totalShifts} shifts`);
    } catch (error) {
      console.log(`❌ ${dayName} ${dateStr} - ${error.message}`);
    }
  }

  console.log('\n🎉 Done! Open public/schedule-view.html to view schedules');
  console.log(`📅 Week starting: ${monday.toISOString().split('T')[0]}`);
}

// Check if server is running
axios.get(`${API_BASE}/../health`)
  .then(() => {
    generateThisWeek();
  })
  .catch(() => {
    console.error('❌ Server is not running on port 3000');
    console.error('Please start the server first: npm start');
    process.exit(1);
  });
