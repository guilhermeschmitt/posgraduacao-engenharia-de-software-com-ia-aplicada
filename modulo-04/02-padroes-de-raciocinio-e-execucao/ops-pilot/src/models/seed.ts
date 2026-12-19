import type { AlertStatus, Database, Severity } from './database.js';

export const SEED_SERVICES = ['api-gateway', 'auth-service', 'payments', 'notifications', 'search'] as const;

type SeedAlert = {
  service: (typeof SEED_SERVICES)[number];
  title: string;
  severity: Severity;
  status: AlertStatus;
};

export const SEED_ALERTS: readonly SeedAlert[] = [
  { service: 'payments', title: 'Taxa de erro 5xx acima de 5%', severity: 'critical', status: 'firing' },
  { service: 'api-gateway', title: 'Latência p99 acima de 2s', severity: 'high', status: 'firing' },
  { service: 'search', title: 'Uso de disco acima de 85%', severity: 'medium', status: 'firing' },
  { service: 'auth-service', title: 'Pico de falhas de login', severity: 'high', status: 'resolved' },
  { service: 'notifications', title: 'Fila de envio acumulada', severity: 'low', status: 'resolved' },
  { service: 'payments', title: 'Pool de conexões esgotado', severity: 'critical', status: 'resolved' },
];

/** Recria o schema e grava o seed; repetir a chamada produz o mesmo estado. */
export async function seedDatabase({ sequelize, Service, Alert }: Database): Promise<void> {
  await sequelize.sync({ force: true });
  await Service.bulkCreate(SEED_SERVICES.map((name, index) => ({ id: index + 1, name })));
  await Alert.bulkCreate(
    SEED_ALERTS.map(({ service, ...alert }, index) => ({
      ...alert,
      id: index + 1,
      serviceId: SEED_SERVICES.indexOf(service) + 1,
    })),
  );
}
