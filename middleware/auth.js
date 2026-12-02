exports.requireAuth = (req, res, next) =>
  req.session && req.session.userId ? next() : res.status(401).json({ error: 'Please log in.' });
exports.requireRole = (role) => (req, res, next) =>
  req.session && req.session.userId && req.session.role === role ? next()
    : res.status(req.session && req.session.userId ? 403 : 401).json({ error: role === 'manager' ? 'Hostel manager access only.' : 'Student access only.' });
exports.wrap = (fn) => (req, res, next) => Promise.resolve().then(() => fn(req, res, next)).catch(next);
