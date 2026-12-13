// Shared helpers for tests: a fresh in-memory database and logged-in users.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const app = require('../src/app');
const { sequelize, User, Asset } = require('../src/models');
const { signToken } = require('../src/controllers/authController');

async function resetDb() {
  await sequelize.sync({ force: true });

  const captain = await User.create({ name: 'Cap', email: 'cap@test.local', password: 'Password123!', role: 'captain' });
  const alice = await User.create({ name: 'Alice', email: 'alice@test.local', password: 'Password123!' });
  const bob = await User.create({ name: 'Bob', email: 'bob@test.local', password: 'Password123!' });
  const asset = await Asset.create({ hostname: 'web01', ipAddress: '10.0.0.10', priority: 'critical' });

  return {
    captain, alice, bob, asset,
    tokens: { captain: signToken(captain), alice: signToken(alice), bob: signToken(bob) },
  };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { request, app, sequelize, resetDb, auth };
