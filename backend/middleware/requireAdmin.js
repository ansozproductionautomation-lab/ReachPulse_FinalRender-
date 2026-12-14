// Use after requireAuth.
module.exports = function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Only an admin can do this.' });
  }
  next();
};