const express = require('express');

const app = express();

// Middleware
app.use(express.json());

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// API routes
const schedulesRouter = require('./api/routes/schedules');
const staffRouter = require('./api/routes/staff');
app.use('/api', schedulesRouter);
app.use('/api', staffRouter);

const port = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    console.log(`📋 Use POST /api/schedules/generate to create schedules`);
    console.log(`📊 View schedules at /public/schedule-view.html`);
    
    // Uncomment to auto-seed current month on startup:
    // seedCurrentMonth();
  });
}

module.exports = app;