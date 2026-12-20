const jwt = require('jsonwebtoken');
const { User } = require('../models');
const AppError = require('../utils/AppError');

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role, tv: user.tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  });
}

// POST /api/auth/register
// Everyone who registers starts as a member. Only a captain can promote someone.
async function register(req, res) {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    throw new AppError(400, 'name, email, and password are required');
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError(400, 'password must be at least 8 characters');
  }

  const user = await User.create({ name, email: String(email).toLowerCase(), password, role: 'member' });
  res.status(201).json({ user, token: signToken(user) });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError(400, 'email and password are required');

  const user = await User.scope('withPassword').findOne({ where: { email: String(email).toLowerCase() } });
  // Same message either way so attackers can't tell which emails exist.
  if (!user || !(await user.checkPassword(password))) {
    throw new AppError(401, 'Invalid email or password');
  }

  res.json({ user, token: signToken(user) });
}

// GET /api/auth/me
async function me(req, res) {
  res.json({ user: req.user });
}

// POST /api/auth/logout
// Bumps the user's token version, so this token (and any other the user holds) stops working.
async function logout(req, res) {
  await req.user.increment('tokenVersion');
  res.json({ message: 'Logged out' });
}

module.exports = { register, login, me, logout, signToken };
