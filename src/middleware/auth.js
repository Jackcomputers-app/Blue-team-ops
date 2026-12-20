const jwt = require('jsonwebtoken');
const { User } = require('../models');
const AppError = require('../utils/AppError');

// Checks the "Authorization: Bearer <token>" header and loads req.user.
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new AppError(401, 'Authentication required');
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new AppError(401, 'Invalid or expired token');
    }

    // Look the user up again so a deleted user or changed role takes effect right away.
    // A token issued before the user's last logout is rejected.
    const user = await User.findByPk(payload.id);
    if (!user || payload.tv !== user.tokenVersion) throw new AppError(401, 'Invalid or expired token');

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

// Allows the request only if the user has one of the given roles.
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to do that'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
