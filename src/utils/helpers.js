const { Op } = require('sequelize');
const sequelize = require('../config/database');
const AppError = require('./AppError');

// Wraps an async route so thrown errors reach the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Keeps only the listed fields from a request body (blocks mass assignment).
function pick(body, fields) {
  const out = {};
  for (const f of fields) {
    if (body[f] !== undefined) out[f] = body[f];
  }
  return out;
}

// Turns a value into a positive integer id, or returns null if it isn't one.
// (PostgreSQL throws on WHERE id = 'abc', so ids are checked before any query.)
function toId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Like toId, but throws a 400 naming the field.
function requireId(value, field) {
  const id = toId(value);
  if (id === null) throw new AppError(400, `${field} must be a positive integer`);
  return id;
}

// Loads a record by id or throws a 404.
async function findOr404(Model, id, label, options = {}) {
  const pk = toId(id);
  const record = pk && (await Model.findByPk(pk, options));
  if (!record) throw new AppError(404, `${label} not found`);
  return record;
}

// Reads ?page=&limit= from the query string (defaults: page 1, 20 per page, max 100).
function getPagination(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) throw new AppError(400, 'page must be a positive integer');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, 'limit must be an integer from 1 to 100');
  }
  return { page, limit, offset: (page - 1) * limit };
}

// The shape every paginated list returns.
function paginated({ rows, count }, { page, limit }) {
  return {
    data: rows,
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  };
}

// Case-insensitive "contains" match that works on both SQLite and PostgreSQL.
function contains(term) {
  const op = sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
  return { [op]: `%${String(term)}%` };
}

module.exports = { asyncHandler, pick, toId, requireId, findOr404, getPagination, paginated, contains };
