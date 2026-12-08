
const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// All routes require authentication.
router.use(requireAuth);

// Only administrators can manage team accounts.
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Only administrators can manage team accounts.',
    });
  }

  next();
}

router.use(requireAdmin);

// GET /api/users - Get all team members
router.get('/', async (req, res) => {
  try {
    const users = await User.find()
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      users: users.map(user => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
        createdAt: user.createdAt,
      })),
    });
  } catch (error) {
    console.error('Get users error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Could not load team accounts.',
    });
  }
});

// POST /api/users - Create a team member
router.post('/', async (req, res) => {
  try {
    const { name, email, role = 'agent', password } = req.body || {};

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        error: 'Name and email are required.',
      });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).toLowerCase().trim();

    if (!cleanName || cleanName.length > 100) {
      return res.status(400).json({
        success: false,
        error: 'Name must be between 1 and 100 characters.',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a valid email address.',
      });
    }

    if (!['admin', 'agent'].includes(role)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid account role.',
      });
    }

    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'An account with this email already exists.',
      });
    }

    const temporaryPassword =
      password && String(password).trim()
        ? String(password)
        : require('crypto').randomBytes(9).toString('base64url');

    if (temporaryPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must contain at least 8 characters.',
      });
    }

    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      passwordHash,
      role,
      active: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Team member created successfully.',
      temporaryPassword,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
      },
    });
  } catch (error) {
    console.error('Create user error:', error.message);

    return res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      error: error.code === 11000
        ? 'An account with this email already exists.'
        : 'Could not create team member.',
    });
  }
});

// PATCH /api/users/:id - Enable or disable an account
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { active } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user ID.',
      });
    }

    if (typeof active !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: 'Active must be true or false.',
      });
    }

    if (String(req.user.id) === id && active === false) {
      return res.status(400).json({
        success: false,
        error: 'You cannot disable your own account.',
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Team member not found.',
      });
    }

    if (user.role === 'admin' && active === false) {
      const activeAdmins = await User.countDocuments({
        role: 'admin',
        active: true,
      });

      if (activeAdmins <= 1) {
        return res.status(400).json({
          success: false,
          error: 'Cannot disable the last active administrator.',
        });
      }
    }

    user.active = active;
    await user.save();

    return res.json({
      success: true,
      message: active ? 'Account enabled.' : 'Account disabled.',
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
      },
    });
  } catch (error) {
    console.error('Update user error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Could not update account.',
    });
  }
});

// DELETE /api/users/:id - Delete a team member
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user ID.',
      });
    }

    if (String(req.user.id) === id) {
      return res.status(400).json({
        success: false,
        error: 'You cannot delete your own account.',
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Team member not found.',
      });
    }

    if (user.role === 'admin') {
      const adminCount = await User.countDocuments({
        role: 'admin',
      });

      if (adminCount <= 1) {
        return res.status(400).json({
          success: false,
          error: 'Cannot delete the last administrator.',
        });
      }
    }

    await User.findByIdAndDelete(id);

    return res.json({
      success: true,
      message: 'Team member deleted successfully.',
    });
  } catch (error) {
    console.error('Delete user error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Could not delete team member.',
    });
  }
});

router.post('/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user ID.',
      });
    }

    if (!password || String(password).length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New password must contain at least 8 characters.',
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Team member not found.',
      });
    }

    user.passwordHash = await bcrypt.hash(String(password), 12);
    await user.save();

    return res.json({
      success: true,
      message: 'Password reset successfully.',
    });
  } catch (error) {
    console.error('Reset password error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Could not reset password.',
    });
  }
});

router.post('/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user ID.',
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'Team member not found.',
      });
    }

    const temporaryPassword =
      require('crypto').randomBytes(9).toString('base64url');

    user.passwordHash = await bcrypt.hash(temporaryPassword, 12);
    await user.save();

    return res.json({
      success: true,
      message: 'Password reset successfully.',
      temporaryPassword,
    });
  } catch (error) {
    console.error('Reset password error:', error.message);

    return res.status(500).json({
      success: false,
      error: 'Could not reset password.',
    });
  }
});


module.exports = router;
