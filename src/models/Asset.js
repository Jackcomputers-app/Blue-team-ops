const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PRIORITIES = ['critical', 'high', 'low'];

const Asset = sequelize.define('Asset', {
  hostname: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: { msg: 'hostname is required' } } },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isIP: { msg: 'ipAddress must be a valid IP address' } },
  },
  operatingSystem: { type: DataTypes.STRING },
  services: { type: DataTypes.STRING }, // e.g. "SSH, HTTP"
  priority: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'low',
    validate: { isIn: { args: [PRIORITIES], msg: `priority must be one of: ${PRIORITIES.join(', ')}` } },
  },
});

Asset.PRIORITIES = PRIORITIES;
module.exports = Asset;
