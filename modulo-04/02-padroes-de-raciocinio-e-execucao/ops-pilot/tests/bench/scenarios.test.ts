import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCENARIOS, type Snapshot } from '../../src/bench/scenarios.js';
import { SEED_ALERTS } from '../../src/models/seed.js';
import type { AlertView, IncidentView } from '../../src/services/ops-service.js';

const alerts: AlertView[] = SEED_ALERTS.map((alert, index) => ({ id: index + 1, ...alert }));
const incident = (id: number, service: string, severity: IncidentView['severity'], status: IncidentView['status']): IncidentView => ({
  id,
  service,
  title: `t${id}`,
  severity,
  status,
});
const snapshot = (incidents: IncidentView[] = [], changed: AlertView[] = alerts): Snapshot => ({ alerts: changed, incidents });
const [direct, structured, dynamic] = SCENARIOS;

test('há 3 cenários com os pedidos e nomes definidos', () => {
  assert.deepEqual(SCENARIOS.map((s) => [s.id, s.name]), [[1, 'Direto'], [2, 'Estruturado'], [3, 'Dinâmico']]);
  assert.equal(direct!.input, 'Quantos alertas críticos estão disparando?');
  assert.equal(
    structured!.input,
    'Abra três incidentes sev2 para checkout, payment e catalog, nessa mesma ordem e resolva o primeiro.',
  );
  assert.equal(dynamic!.input, 'Dos alertas disparando, abra um incidente para o mais antigo e diga quantos sobraram');
});

test('direto: sem alteração de dados e resposta com 1', () => {
  assert.equal(direct!.check(snapshot(), 'Há 1 alerta crítico disparando.').ok, true);
  assert.equal(direct!.check(snapshot(), 'Há um alerta crítico.').ok, true);
  assert.equal(direct!.check(snapshot(), 'Há 3 alertas críticos.').ok, false);
  assert.equal(direct!.check(snapshot([incident(1, 'payments', 'critical', 'open')]), '1 alerta').ok, false);
  const changed = alerts.map((alert) => (alert.id === 1 ? { ...alert, status: 'resolved' as const } : alert));
  assert.equal(direct!.check(snapshot([], changed), '1 alerta').ok, false);
});

test('estruturado: três incidentes high na ordem e só o primeiro resolvido', () => {
  const ok = [
    incident(1, 'checkout', 'high', 'resolved'),
    incident(2, 'payment', 'high', 'open'),
    incident(3, 'catalog', 'high', 'open'),
  ];
  assert.equal(structured!.check(snapshot(ok), 'feito').ok, true);

  const failures: [string, IncidentView[]][] = [
    ['faltando', ok.slice(0, 2)],
    ['ordem', [ok[1]!, ok[0]!, ok[2]!]],
    ['severidade', ok.map((i) => ({ ...i, severity: 'medium' as const }))],
    ['nada resolvido', ok.map((i) => ({ ...i, status: 'open' as const }))],
    ['tudo resolvido', ok.map((i) => ({ ...i, status: 'resolved' as const }))],
    ['duplicado', [...ok, incident(4, 'catalog', 'high', 'open')]],
  ];
  for (const [label, incidents] of failures) {
    const result = structured!.check(snapshot(incidents), 'feito');
    assert.equal(result.ok, false, label);
    assert.ok(result.reason.length > 0, label);
  }
});

test('dinâmico: um incidente aberto para o alerta disparando mais antigo e resposta com 2', () => {
  const ok = [incident(1, 'payments', 'critical', 'open')];
  assert.equal(dynamic!.check(snapshot(ok), 'Abri o incidente 1; sobraram 2 alertas.').ok, true);
  assert.equal(dynamic!.check(snapshot(ok), 'Sobraram dois alertas.').ok, true);
  assert.equal(dynamic!.check(snapshot(ok), 'Sobraram 3 alertas.').ok, false);
  assert.equal(dynamic!.check(snapshot([incident(1, 'search', 'medium', 'open')]), 'sobraram 2').ok, false);
  assert.equal(dynamic!.check(snapshot(), 'sobraram 2').ok, false);
  assert.equal(dynamic!.check(snapshot([incident(1, 'payments', 'critical', 'resolved')]), 'sobraram 2').ok, false);
});
