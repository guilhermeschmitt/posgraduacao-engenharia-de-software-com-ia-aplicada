# Contrato: arena

```text
npm run arena -- [--strategies react,plan-and-execute] [--max-iterations 8] "<pedido>"
```

| Item | Regra | Padrão |
| --- | --- | --- |
| pedido | texto não vazio, obrigatório | — |
| `--strategies` | lista separada por vírgula de `react`, `plan-and-execute`, sem repetição | as duas |
| `--max-iterations` | inteiro de 1 a 50 | 8 |

- Cada estratégia roda em sequência sobre uma base em memória recém-semeada.
- Saída por estratégia: nome, trace (um evento por linha, `[tipo] conteúdo`), resposta,
  `llmCalls` e `latencyMs`.
- Argumento inválido ou variável de ambiente ausente: mensagem em stderr, saída `1`, nenhuma
  chamada ao modelo.
- Falha em uma estratégia: o erro é impresso, as demais rodam, saída final `1`.
