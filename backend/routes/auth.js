const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const requireAuth = require('../middleware/requireAuth');
const { effectivePermissions } = require('../config/permissions');

const router = express.Router();

const sign = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  permissions: effectivePermissions(u),
});

// Tells the login page whether the very first admin still has to be created.
router.get('/setup-status', async (req, res) => {
  try {
    res.json({ success: true, needsSetup: (await User.countDocuments()) === 0 });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Could not check setup status.' });
  }
});

// Public sign-up is CLOSED. This only works once, to create the first admin.
// After that, accounts are created by an admin (see routes/users.js).
router.post('/signup', async (req, res) => {
  try {
    if ((await User.countDocuments()) > 0) {
      return res.status(403).json({
        success: false,
        error: 'Sign-up is closed. Ask your admin to create your account.',
      });
    }

    const { name, email, password } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: 'Name, email and password are required.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters.' });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(String(password), 12),
      role: 'admin',
    });

    res.status(201).json({ success: true, token: sign(user), user: publicUser(user) });
  } catch (err) {
    console.error('Setup error:', err.message);
    res.status(500).json({ success: false, error: 'Could not create the admin account. Try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const user = email && (await User.findOne({ email: String(email).toLowerCase().trim() }));
    const ok = user && password && (await bcrypt.compare(String(password), user.passwordHash));

    if (!ok) {
      return res.status(401).json({ success: false, error: 'Email or password is incorrect.' });
    }
    if (user.active === false) {
      return res.status(403).json({ success: false, error: 'This account is disabled. Contact your admin.' });
    }

    res.json({ success: true, token: sign(user), user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ success: false, error: 'Could not log in. Try again.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ success: false, error: 'Account not found.' });
  res.json({ success: true, user: publicUser(user) });
});

module.exports = router;