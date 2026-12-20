const { Op } = require('sequelize');
const { Asset, Vulnerability, Incident, User } = require('../models');
const AppError = require('../utils/AppError');
const { pick, findOr404, getPagination, paginated, contains } = require('../utils/helpers');

const FIELDS = ['hostname', 'ipAddress', 'operatingSystem', 'services', 'priority'];

// GET /api/assets?priority=critical&search=web&page=1&limit=20
// search matches hostname, IP address, operating system, or services.
async function list(req, res) {
  const { priority, search } = req.query;
  const where = {};
  if (priority) {
    if (!Asset.PRIORITIES.includes(priority)) {
      throw new AppError(400, `priority must be one of: ${Asset.PRIORITIES.join(', ')}`);
    }
    where.priority = priority;
  }
  if (search) {
    where[Op.or] = ['hostname', 'ipAddress', 'operatingSystem', 'services'].map((f) => ({ [f]: contains(search) }));
  }

  const pg = getPagination(req.query);
  const result = await Asset.findAndCountAll({ where, order: [['hostname', 'ASC']], limit: pg.limit, offset: pg.offset });
  res.json(paginated(result, pg));
}

async function getOne(req, res) {
  res.json(await findOr404(Asset, req.params.id, 'Asset'));
}

async function create(req, res) {
  const asset = await Asset.create(pick(req.body, FIELDS));
  res.status(201).json(asset);
}

async function update(req, res) {
  const asset = await findOr404(Asset, req.params.id, 'Asset');
  await asset.update(pick(req.body, FIELDS));
  res.json(asset);
}

async function remove(req, res) {
  const asset = await findOr404(Asset, req.params.id, 'Asset');
  await asset.destroy();
  res.status(204).end();
}

// GET /api/assets/:id/vulnerabilities  -> everything still open on one machine
async function openVulnerabilities(req, res) {
  const asset = await findOr404(Asset, req.params.id, 'Asset');
  const vulns = await Vulnerability.findAll({
    where: { assetId: asset.id, status: 'open' },
    include: [{ model: User, as: 'assignee', attributes: ['id', 'name'] }],
    order: [['createdAt', 'ASC']],
  });
  res.json(vulns);
}

// GET /api/assets/:id/incidents  -> incident history for one machine, newest first
async function incidents(req, res) {
  const asset = await findOr404(Asset, req.params.id, 'Asset');
  const rows = await Incident.findAll({
    where: { assetId: asset.id },
    include: [{ model: User, as: 'reporter', attributes: ['id', 'name'] }],
    order: [['detectedAt', 'DESC']],
  });
  res.json(rows);
}

module.exports = { list, getOne, create, update, remove, openVulnerabilities, incidents };
