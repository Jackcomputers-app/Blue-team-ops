const { User, Vulnerability } = require('../models');
const AppError = require('../utils/AppError');
const { findOr404 } = require('../utils/helpers');

// GET /api/users  (any logged-in user, so members can see who's on the team)
async function list(req, res) {
  const users = await User.findAll({ order: [['name', 'ASC']] });
  res.json(users);
}

// GET /api/users/:id  -> one user plus the vulnerabilities assigned to them
async function getOne(req, res) {
  const user = await findOr404(User, req.params.id, 'User', {
    include: [{ model: Vulnerability, as: 'assignedVulnerabilities', attributes: ['id', 'title', 'severity', 'status', 'assetId'] }],
  });
  res.json(user);
}

// PATCH /api/users/:id/role  (captain only)
async function updateRole(req, res) {
  const { role } = req.body;
  if (!User.ROLES.includes(role)) {
    throw new AppError(400, `role must be one of: ${User.ROLES.join(', ')}`);
  }
  const user = await findOr404(User, req.params.id, 'User');
  user.role = role;
  await user.save();
  res.json(user);
}

module.exports = { list, getOne, updateRole };
