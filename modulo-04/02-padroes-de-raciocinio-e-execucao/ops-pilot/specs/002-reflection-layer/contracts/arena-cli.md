# Contrato: arena (alterações sobre a 001)

```text
npm run arena -- [--strategies react,plan-and-execute,reflect:react,reflect:plan-and-execute] [--max-iterations 8] "<pedido>"
```

| Item | Mudança |
| --- | --- |
| `--strategies` | aceita também `reflect:react` e `reflect:plan-and-execute`; sem repetição |
| padrão de `--strategies` | inalterado: `react,plan-and-execute` |
| nome desconhecido (ex.: `reflect:foo`) | mensagem com os valores aceitos em stderr, saída `1`, sem chamar o modelo |

- Cada variante roda sobre uma base em memória recém-semeada, como as demais.
- A saída imprime o trace completo, inclusive as linhas `[critique] reflexão: ...`, e as métricas
  somadas. Para variantes com reflexão, imprime também `aprovada: sim|não | reflexões: N`.
- `--max-iterations` vale para cada execução da base.
