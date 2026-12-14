const { API_RULES } = require('../config/permissions');

// Mount right after the login gate:  app.use('/api', enforcePermissions);
// Public routes have no req.user and are skipped; admins are never restricted.
module.exports = function enforcePermissions(req, res, next) {
  if (!req.user || req.user.role === 'admin') return next();

  const rule = API_RULES.find((r) => r.test.test(req.path));
  if (!rule) return next();

  if (rule.any.some((page) => req.user.permissions.includes(page))) return next();

  return res.status(403).json({ success: false, error: "You don't have access to this page. Ask your admin." });
};