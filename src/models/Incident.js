const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const STATUSES = ['open', 'contained', 'resolved'];

const Incident = sequelize.define('Incident', {
  detectedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  type: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: { msg: 'type is required' } } }, // brute force, defacement, persistence...
  description: { type: DataTypes.TEXT },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'open',
    validate: { isIn: { args: [STATUSES], msg: `status must be one of: ${STATUSES.join(', ')}` } },
  },
});

Incident.STATUSES = STATUSES;
module.exports = Incident;
