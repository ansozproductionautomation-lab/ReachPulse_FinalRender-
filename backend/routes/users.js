const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const requireAuth = require('../middleware/requireAuth');
const requireAdmin = require('../middleware/requireAdmin');
const { DEFAULT_PERMISSIONS, effectivePermissions, cleanPermissions } = require('../config/permissions');

// Admin-only team management. Mounted in server.js as: app.use('/api/users', usersRoutes);
const router = express.Router();
router.use(requireAuth, requireAdmin);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  permissions: effectivePermissions(u),
  active: u.active !== false,
  createdAt: u.createdAt,
});

// 12 random characters, shown to the admin once.
const makePassword = () => crypto.randomBytes(9).toString('base64url');

router.get('/', async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: 1 });
    res.json({ success: true, users: users.map(publicUser) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Could not load the team.' });
  }
});

// Create an account. Leave "password" empty to generate one.
router.post('/', async (req, res) => {
  try {
    const { name, email, role, password, permissions } = req.body || {};
    const cleanEmail = String(email || '').toLowerCase().trim();

    if (!String(name || '').trim() || !EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: 'Enter a name and a valid email.' });
    }
    if (password && String(password).length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
    }
    if (await User.findOne({ email: cleanEmail })) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists.' });
    }

    const temporaryPassword = password ? String(password) : makePassword();
    const user = await User.create({
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      role: role === 'admin' ? 'admin' : 'agent',
      permissions: cleanPermissions(permissions) ?? [...DEFAULT_PERMISSIONS],
      createdBy: req.user.id,
    });

    res.status(201).json({ success: true, user: publicUser(user), temporaryPassword });
  } catch (err) {
    console.error('Create user error:', err.message);
    res.status(500).json({ success: false, error: 'Could not create the account.' });
  }
});

// Change role, page access, or switch an account on/off. Admins cannot change themselves.
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, error: 'Invalid user.' });
    }
    if (id === req.user.id) {
      return res.status(400).json({ success: false, error: 'You cannot change your own role, access or status.' });
    }

    const update = {};
    if (typeof req.body?.active === 'boolean') update.active = req.body.active;
    if (['admin', 'agent'].includes(req.body?.role)) update.role = req.body.role;
    const permissions = cleanPermissions(req.body?.permissions);
    if (permissions) update.permissions = permissions;

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ success: false, error: 'Nothing to update.' });
    }

    const user = await User.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

    res.json({ success: true, user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Could not update the account.' });
  }
});

// Give someone a new password (they are shown it once, by the admin).
router.post('/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, error: 'Invalid user.' });
    }

    const temporaryPassword = req.body?.password ? String(req.body.password) : makePassword();
    if (temporaryPassword.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { passwordHash: await bcrypt.hash(temporaryPassword, 12) } },
      { new: true }
    );
    if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

    res.json({ success: true, user: publicUser(user), temporaryPassword });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Could not reset the password.' });
  }
});

module.exports = router;