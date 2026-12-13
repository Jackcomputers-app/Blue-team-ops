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

// Loads a record by id or throws a 404.
async function findOr404(Model, id, label, options = {}) {
  const record = await Model.findByPk(id, options);
  if (!record) throw new AppError(404, `${label} not found`);
  return record;
}

module.exports = { asyncHandler, pick, findOr404 };
