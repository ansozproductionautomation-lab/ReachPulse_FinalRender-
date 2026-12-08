const express = require('express');
const Audience = require('../models/Audience');

// --------------------------------------------------
// SAVED AUDIENCE (contacts survive page refresh)
// GET /api/audience  -> { fileName, contacts }
// PUT /api/audience  -> replaces the saved list
// Mounted in server.js as: app.use('/api/audience', audienceRouter);
// --------------------------------------------------

const MAX_AUDIENCE_CONTACTS = 50000;

function cleanAudienceContact(item, index) {
  const text = (value, fallback = '') => String(value ?? fallback).slice(0, 200);

  return {
    id: item?.id ?? Date.now() + index,
    initials: text(item?.initials),
    name: text(item?.name),
    company: text(item?.company),
    phone: text(item?.phone),
    email: text(item?.email, '—'),
    country: text(item?.country, 'Unknown'),
    status: ['Valid', 'Invalid', 'Duplicate'].includes(item?.status) ? item.status : 'Valid',
    selected: Boolean(item?.selected),
  };
}

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const doc = await Audience.findOne({ key: 'default' }).lean();

    return res.json({
      success: true,
      saved: Boolean(doc),
      fileName: doc?.fileName || '',
      contacts: doc?.contacts || [],
      updatedAt: doc?.updatedAt || null,
    });
  } catch (error) {
    console.error('Audience load error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/', async (req, res) => {
  const { contacts, fileName } = req.body || {};

  if (!Array.isArray(contacts)) {
    return res.status(400).json({ success: false, message: 'contacts must be an array.' });
  }

  if (contacts.length > MAX_AUDIENCE_CONTACTS) {
    return res.status(400).json({
      success: false,
      message: `Too many contacts (max ${MAX_AUDIENCE_CONTACTS}).`,
    });
  }

  try {
    await Audience.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          fileName: String(fileName || '').slice(0, 200),
          contacts: contacts.map(cleanAudienceContact),
        },
      },
      { upsert: true, setDefaultsOnInsert: true }
    );

    return res.json({ success: true, count: contacts.length });
  } catch (error) {
    console.error('Audience save error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// server.js also needs these two for addCustomerToAudience() (Shopify buyers).
module.exports = { router, cleanAudienceContact, MAX_AUDIENCE_CONTACTS };