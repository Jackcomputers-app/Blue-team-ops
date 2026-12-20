const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../config/database');

const ROLES = ['member', 'captain'];

const User = sequelize.define(
  'User',
  {
    name: { type: DataTypes.STRING, allowNull: false, validate: { notEmpty: { msg: 'name is required' } } },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: { isEmail: { msg: 'email must be a valid email address' } },
    },
    password: { type: DataTypes.STRING, allowNull: false },
    role: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'member',
      validate: { isIn: { args: [ROLES], msg: `role must be one of: ${ROLES.join(', ')}` } },
    },
    // Goes up by one on logout. Tokens carry the version they were issued with,
    // so every older token stops working.
    tokenVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  {
    // Never send the password hash back unless we ask for it on purpose.
    defaultScope: { attributes: { exclude: ['password'] } },
    scopes: { withPassword: { attributes: { include: ['password'] } } },
  }
);

// Hash the password whenever it is set or changed.
User.beforeSave(async (user) => {
  if (user.changed('password')) {
    user.password = await bcrypt.hash(user.password, 10);
  }
});

User.prototype.checkPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

User.prototype.toJSON = function () {
  const values = { ...this.get() };
  delete values.password;
  delete values.tokenVersion;
  return values;
};

User.ROLES = ROLES;
module.exports = User;
