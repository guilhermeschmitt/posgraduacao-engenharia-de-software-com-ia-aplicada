import { DataTypes, Sequelize } from 'sequelize';

export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export const ALERT_STATUSES = ['firing', 'resolved'] as const;
export const INCIDENT_STATUSES = ['open', 'resolved'] as const;

export type Severity = (typeof SEVERITIES)[number];
export type AlertStatus = (typeof ALERT_STATUSES)[number];

/** Cria uma conexão SQLite com os modelos do domínio. `:memory:` isola cada instância. */
export function createDatabase(storage = ':memory:') {
  const sequelize = new Sequelize({ dialect: 'sqlite', storage, logging: false });
  const options = { timestamps: false };
  const required = (type: typeof DataTypes.STRING) => ({ type, allowNull: false });

  const Service = sequelize.define('Service', { name: { ...required(DataTypes.STRING), unique: true } }, options);
  const Alert = sequelize.define(
    'Alert',
    {
      title: required(DataTypes.STRING),
      severity: { type: DataTypes.ENUM(...SEVERITIES), allowNull: false },
      status: { type: DataTypes.ENUM(...ALERT_STATUSES), allowNull: false },
    },
    options,
  );
  const Incident = sequelize.define(
    'Incident',
    {
      title: required(DataTypes.STRING),
      severity: { type: DataTypes.ENUM(...SEVERITIES), allowNull: false },
      status: { type: DataTypes.ENUM(...INCIDENT_STATUSES), allowNull: false, defaultValue: 'open' },
    },
    options,
  );

  for (const Model of [Alert, Incident]) {
    Model.belongsTo(Service, { as: 'service', foreignKey: { name: 'serviceId', allowNull: false } });
  }

  return { sequelize, Service, Alert, Incident };
}

export type Database = ReturnType<typeof createDatabase>;
