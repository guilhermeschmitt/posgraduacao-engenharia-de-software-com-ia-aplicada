import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatTable, type BenchRow } from '../../src/bench/table.js';

test('tabela alinhada com as colunas pedidas', () => {
  const rows: BenchRow[] = [
    { scenario: '1 Direto', strategy: 'react', ok: true, llmCalls: 2, latencyMs: 1500 },
    { scenario: '2 Estruturado', strategy: 'plan-and-execute', ok: false, llmCalls: 9, latencyMs: 20000 },
    { scenario: '3 Dinâmico', strategy: 'react', ok: false, error: 'provedor fora' },
  ];
  const lines = formatTable(rows).split('\n');

  assert.match(lines[0]!, /^Cenário\s+\| Estratégia\s+\| Acerto \| llmCalls \| latencyMs$/);
  assert.equal(lines.length, 2 + rows.length);
  assert.match(lines[2]!, /^1 Direto\s+\| react\s+\| sim\s+\| 2\s+\| 1500\s*$/);
  assert.match(lines[3]!, /\| não\s+\| 9\s+\| 20000\s*$/);
  assert.match(lines[4]!, /\| erro\s+\| -\s+\| -\s*$/);
  assert.equal(new Set(lines.map((line) => line.length)).size, 1);
});
