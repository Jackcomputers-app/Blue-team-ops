const { Asset, Vulnerability } = require('../models');
const { pick, findOr404 } = require('../utils/helpers');

const FIELDS = ['hostname', 'ipAddress', 'operatingSystem', 'services', 'priority'];

async function list(req, res) {
  const where = {};
  if (req.query.priority) where.priority = req.query.priority;
  const assets = await Asset.findAll({ where, order: [['hostname', 'ASC']] });
  res.json(assets);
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
  await findOr404(Asset, req.params.id, 'Asset');
  const vulns = await Vulnerability.findAll({
    where: { assetId: req.params.id, status: 'open' },
    order: [['createdAt', 'ASC']],
  });
  res.json(vulns);
}

module.exports = { list, getOne, create, update, remove, openVulnerabilities };
