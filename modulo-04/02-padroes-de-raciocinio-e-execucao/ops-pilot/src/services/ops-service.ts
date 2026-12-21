import { z } from 'zod';
import { ALERT_STATUSES, INCIDENT_STATUSES, SEVERITIES, type AlertStatus, type Database, type Severity } from '../models/database.js';
import { IncidentAlreadyResolvedError, IncidentNotFoundError, ServiceNotFoundError } from './errors.js';

const record = { id: z.number().int(), service: z.string(), title: z.string(), severity: z.enum(SEVERITIES) };
export const alertSchema = z.object({ ...record, status: z.enum(ALERT_STATUSES) });
export const incidentSchema = z.object({ ...record, status: z.enum(INCIDENT_STATUSES) });

export type AlertView = z.infer<typeof alertSchema>;
export type IncidentView = z.infer<typeof incidentSchema>;

type Row = { get(options: { plain: true }): any };

function toPlain(row: Row) {
  const { service, ...fields } = row.get({ plain: true });
  return { ...fields, service: service.name };
}

export async function listAlerts({ Alert, Service }: Database, status?: AlertStatus): Promise<AlertView[]> {
  const rows = await Alert.findAll({
    where: status ? { status } : {},
    include: { model: Service, as: 'service' },
    order: [['id', 'ASC']],
  });
  return rows.map((row) => alertSchema.parse(toPlain(row)));
}

async function findIncident({ Incident, Service }: Database, id: number): Promise<IncidentView> {
  const row = await Incident.findByPk(id, { include: { model: Service, as: 'service' } });
  if (!row) throw new IncidentNotFoundError(id);
  return incidentSchema.parse(toPlain(row));
}

export async function listIncidents({ Incident, Service }: Database): Promise<IncidentView[]> {
  const rows = await Incident.findAll({ include: { model: Service, as: 'service' }, order: [['id', 'ASC']] });
  return rows.map((row) => incidentSchema.parse(toPlain(row)));
}

export async function openIncident(
  db: Database,
  input: { title: string; service: string; severity: Severity },
): Promise<IncidentView> {
  const service = await db.Service.findOne({ where: { name: input.service } });
  if (!service) throw new ServiceNotFoundError(input.service);

  const incident = await db.Incident.create({
    title: input.title,
    severity: input.severity,
    serviceId: service.get('id'),
  });
  return findIncident(db, incident.get('id') as number);
}

export async function resolveIncident(db: Database, id: number): Promise<IncidentView> {
  // Update condicionado: duas resoluções concorrentes não passam as duas.
  const [updated] = await db.Incident.update({ status: 'resolved' }, { where: { id, status: 'open' } });
  const incident = await findIncident(db, id);
  if (updated === 0) throw new IncidentAlreadyResolvedError(id);
  return incident;
}
