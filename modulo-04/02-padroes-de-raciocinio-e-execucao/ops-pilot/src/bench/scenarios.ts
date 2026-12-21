import { SEED_ALERTS } from '../models/seed.js';
import type { AlertView, IncidentView } from '../services/ops-service.js';

/** Estado dos dados depois da execução: é ele que decide o acerto. */
export type Snapshot = { alerts: AlertView[]; incidents: IncidentView[] };
export type Check = { ok: boolean; reason: string };

export type Scenario = {
  id: 1 | 2 | 3;
  name: string;
  input: string;
  check(snapshot: Snapshot, answer: string): Check;
};

const pass: Check = { ok: true, reason: 'ok' };
const fail = (reason: string): Check => ({ ok: false, reason });

const ALERT_STATUSES = SEED_ALERTS.map((alert) => alert.status);
const alertsUntouched = ({ alerts }: Snapshot) =>
  alerts.length === ALERT_STATUSES.length && alerts.every((alert, index) => alert.status === ALERT_STATUSES[index]);

/** Número escrito em algarismo ou por extenso, como palavra inteira. */
const says = (answer: string, digit: string, word: string) =>
  new RegExp(`(?<![\\w.])(${digit}|${word})(?![\\w.])`, 'i').test(answer);

const direct: Scenario = {
  id: 1,
  name: 'Direto',
  input: 'Quantos alertas críticos estão disparando?',
  check(snapshot, answer) {
    if (snapshot.incidents.length > 0) return fail('criou incidentes em um pedido só de leitura');
    if (!alertsUntouched(snapshot)) return fail('alterou alertas em um pedido só de leitura');
    return says(answer, '1', 'um|uma') ? pass : fail('a resposta não informa 1 alerta crítico');
  },
};

const EXPECTED_SERVICES = ['checkout', 'payment', 'catalog'];

const structured: Scenario = {
  id: 2,
  name: 'Estruturado',
  input: 'Abra três incidentes sev2 para checkout, payment e catalog, nessa mesma ordem e resolva o primeiro.',
  check({ incidents }) {
    if (incidents.length !== 3) return fail(`esperava 3 incidentes, achou ${incidents.length}`);
    const services = incidents.map((incident) => incident.service);
    if (services.join() !== EXPECTED_SERVICES.join()) return fail(`ordem/serviços: ${services.join(', ')}`);
    // sev2 = high (sev1 critical, sev2 high, sev3 medium, sev4 low)
    const wrong = incidents.find((incident) => incident.severity !== 'high');
    if (wrong) return fail(`${wrong.service} com severidade ${wrong.severity}, esperava high`);
    const statuses = incidents.map((incident) => incident.status);
    const expected = ['resolved', 'open', 'open'];
    return statuses.join() === expected.join() ? pass : fail(`status: ${statuses.join(', ')}; esperava ${expected.join(', ')}`);
  },
};

/** Alertas não têm data: "o mais antigo" é o de menor id entre os disparando. */
const OLDEST_FIRING_SERVICE = SEED_ALERTS.find((alert) => alert.status === 'firing')!.service;
const FIRING_LEFT = SEED_ALERTS.filter((alert) => alert.status === 'firing').length - 1;

const dynamic: Scenario = {
  id: 3,
  name: 'Dinâmico',
  input: 'Dos alertas disparando, abra um incidente para o mais antigo e diga quantos sobraram',
  check(snapshot, answer) {
    const { incidents } = snapshot;
    if (incidents.length !== 1) return fail(`esperava 1 incidente, achou ${incidents.length}`);
    const [incident] = incidents;
    if (incident!.service !== OLDEST_FIRING_SERVICE) {
      return fail(`incidente para ${incident!.service}, esperava ${OLDEST_FIRING_SERVICE}`);
    }
    if (incident!.status !== 'open') return fail('o incidente não deveria estar resolvido');
    return says(answer, String(FIRING_LEFT), 'dois|duas') ? pass : fail(`a resposta não informa que sobraram ${FIRING_LEFT}`);
  },
};

export const SCENARIOS: readonly Scenario[] = [direct, structured, dynamic];
