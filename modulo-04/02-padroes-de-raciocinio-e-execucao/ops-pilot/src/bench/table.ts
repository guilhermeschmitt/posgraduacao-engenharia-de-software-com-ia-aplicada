export type BenchRow = {
  scenario: string;
  strategy: string;
  ok: boolean;
  llmCalls?: number;
  latencyMs?: number;
  /** Falha de infraestrutura: a combinação não terminou. */
  error?: string;
};

const HEADER = ['Cenário', 'Estratégia', 'Acerto', 'llmCalls', 'latencyMs'];

const cells = (row: BenchRow) => [
  row.scenario,
  row.strategy,
  row.error ? 'erro' : row.ok ? 'sim' : 'não',
  row.llmCalls === undefined ? '-' : String(row.llmCalls),
  row.latencyMs === undefined ? '-' : String(row.latencyMs),
];

export function formatTable(rows: readonly BenchRow[]): string {
  const body = rows.map(cells);
  const widths = HEADER.map((title, column) => Math.max(title.length, ...body.map((line) => line[column]!.length)));
  const line = (items: string[]) => items.map((item, column) => item.padEnd(widths[column]!)).join(' | ');
  return [line(HEADER), widths.map((width) => '-'.repeat(width)).join('-|-'), ...body.map(line)].join('\n');
}
