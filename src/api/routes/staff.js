const express = require('express');
const router = express.Router();
const { saveStaff, getStaff, getAllStaff } = require('../../services/datastore/memoryDb');
const { createStaff } = require('../../models/staffModel');

/**
 * GET /api/staff
 * Get all staff members
 */
router.get('/staff', async (req, res) => {
  try {
    const staff = getAllStaff();
    res.json({
      success: true,
      staff,
      count: staff.length
    });
  } catch (error) {
    console.error('Get staff error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/staff/:id
 * Get a specific staff member
 */
router.get('/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const staff = getStaff(id);

    if (!staff) {
      return res.status(404).json({ error: `Staff member ${id} not found` });
    }

    res.json({
      success: true,
      staff
    });
  } catch (error) {
    console.error('Get staff error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/staff
 * Create a new staff member
 */
router.post('/staff', async (req, res) => {
  try {
    const { id, name, roles, availability, preferences, cost, noDoubleShift } = req.body;

    if (!id || !name || !roles) {
      return res.status(400).json({ error: 'Missing required fields: id, name, roles' });
    }

    const staff = createStaff(
      id,
      name,
      roles,
      availability || {},
      preferences || {},
      cost || 0,
      noDoubleShift || false
    );

    saveStaff([staff]);

    res.status(201).json({
      success: true,
      message: `Staff member ${name} created`,
      staff
    });
  } catch (error) {
    console.error('Create staff error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/staff/:id
 * Update staff availability and preferences
 */
router.put('/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { availability, preferences, cost, noDoubleShift } = req.body;

    const staff = getStaff(id);

    if (!staff) {
      return res.status(404).json({ error: `Staff member ${id} not found` });
    }

    // Update fields
    if (availability) {
      staff.availability = { ...staff.availability, ...availability };
    }
    if (preferences) {
      staff.preferences = { ...staff.preferences, ...preferences };
    }
    if (cost !== undefined) {
      staff.cost = cost;
    }
    if (noDoubleShift !== undefined) {
      staff.noDoubleShift = noDoubleShift;
    }

    saveStaff([staff]);

    res.json({
      success: true,
      message: `Staff member ${id} updated`,
      staff
    });
  } catch (error) {
    console.error('Update staff error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
