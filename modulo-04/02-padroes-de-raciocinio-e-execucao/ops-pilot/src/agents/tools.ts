import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { ALERT_STATUSES, SEVERITIES, type Database } from '../models/database.js';
import { DomainError } from '../services/errors.js';
import { listAlerts, openIncident, resolveIncident } from '../services/ops-service.js';

/** Erro de domínio vira observação, para o modelo poder corrigir o rumo. */
async function observe(action: () => Promise<unknown>): Promise<string> {
  try {
    return JSON.stringify(await action());
  } catch (error) {
    if (error instanceof DomainError) return `Error: ${error.message}`;
    throw error;
  }
}

export function createTools(db: Database) {
  return [
    tool(async ({ status }) => observe(() => listAlerts(db, status === 'all' ? undefined : status)), {
      name: 'list_alerts',
      description:
        "Lista os alertas de monitoramento. Use quando o plantonista perguntar o que está disparando, o estado dos serviços ou 'como está o plantão'. Status firing | resolved | all",
      schema: z.object({ status: z.enum([...ALERT_STATUSES, 'all']).default('firing') }),
    }),
    tool(async (input) => observe(() => openIncident(db, input)), {
      name: 'open_incident',
      description:
        'Abre um incidente para um serviço monitorado. Use quando o plantonista pedir para abrir ou registrar um incidente. O nome do serviço deve ser o que aparece nos alertas.',
      schema: z.object({
        title: z.string().trim().min(1),
        service: z.string().trim().min(1),
        severity: z.enum(SEVERITIES),
      }),
    }),
    tool(async ({ id }) => observe(() => resolveIncident(db, id)), {
      name: 'resolve_incident',
      description:
        'Resolve um incidente aberto pelo identificador numérico devolvido por open_incident. Não serve para identificadores de alerta.',
      schema: z.object({ id: z.number().int().positive() }),
    }),
  ];
}
