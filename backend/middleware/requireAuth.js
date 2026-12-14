const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { effectivePermissions } = require('../config/permissions');

// Checks the token AND the database, so a disabled, demoted or restricted account
// is cut off immediately instead of when its token expires.
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, error: 'Please log in to continue.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('role active permissions');

    if (!user || user.active === false) {
      return res.status(401).json({ success: false, error: 'This account is no longer active.' });
    }

    req.user = { id: String(user._id), role: user.role, permissions: effectivePermissions(user) };
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Your session expired. Please log in again.' });
  }
}

module.exports = requireAuth;