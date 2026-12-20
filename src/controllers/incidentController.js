const { Op } = require('sequelize');
const { Incident, Asset, User } = require('../models');
const AppError = require('../utils/AppError');
const { pick, requireId, findOr404, getPagination, paginated, contains } = require('../utils/helpers');

const MEMBER_FIELDS = ['type', 'description', 'status', 'detectedAt'];
const CAPTAIN_FIELDS = [...MEMBER_FIELDS, 'assetId'];

const includeRelated = [
  { model: Asset, attributes: ['id', 'hostname', 'ipAddress'] },
  { model: User, as: 'reporter', attributes: ['id', 'name'] },
];

async function checkAsset(assetId) {
  if (!(await Asset.findByPk(requireId(assetId, 'assetId')))) {
    throw new AppError(400, 'assetId does not match an existing asset');
  }
}

// GET /api/incidents?status=open&assetId=1&reportedBy=me&search=brute&page=1&limit=20
async function list(req, res) {
  const { status, assetId, reportedBy, search } = req.query;
  const where = {};
  if (status) {
    if (!Incident.STATUSES.includes(status)) {
      throw new AppError(400, `status must be one of: ${Incident.STATUSES.join(', ')}`);
    }
    where.status = status;
  }
  if (assetId) where.assetId = requireId(assetId, 'assetId');
  if (reportedBy) where.reportedBy = reportedBy === 'me' ? req.user.id : requireId(reportedBy, 'reportedBy');
  if (search) where[Op.or] = [{ type: contains(search) }, { description: contains(search) }];

  const pg = getPagination(req.query);
  const result = await Incident.findAndCountAll({
    where,
    include: includeRelated,
    order: [['detectedAt', 'DESC'], ['id', 'DESC']],
    limit: pg.limit,
    offset: pg.offset,
  });
  res.json(paginated(result, pg));
}

async function getOne(req, res) {
  res.json(await findOr404(Incident, req.params.id, 'Incident', { include: includeRelated }));
}

// POST /api/incidents
// reportedBy always comes from the token, never from the request body.
async function create(req, res) {
  const data = pick(req.body, [...MEMBER_FIELDS, 'assetId']);
  if (data.assetId === undefined) throw new AppError(400, 'assetId is required');
  await checkAsset(data.assetId);

  const incident = await Incident.create({ ...data, reportedBy: req.user.id });
  res.status(201).json(incident);
}

// PUT /api/incidents/:id  -> the reporter or a captain
async function update(req, res) {
  const incident = await findOr404(Incident, req.params.id, 'Incident');
  const isCaptain = req.user.role === 'captain';

  if (!isCaptain && incident.reportedBy !== req.user.id) {
    throw new AppError(403, 'You can only update incidents you reported');
  }

  const data = pick(req.body, isCaptain ? CAPTAIN_FIELDS : MEMBER_FIELDS);
  if (data.assetId !== undefined) await checkAsset(data.assetId);
  await incident.update(data);
  res.json(incident);
}

async function remove(req, res) {
  const incident = await findOr404(Incident, req.params.id, 'Incident');
  await incident.destroy();
  res.status(204).end();
}

module.exports = { list, getOne, create, update, remove };
