# Quickstart: validar o núcleo de raciocínio

## Pré-requisitos

- `npm install`
- `.env` com `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` (modelo com suporte a tool calling); ver
  `.env.example`. Só a arena precisa dele.

## Sem rede

```bash
npm run typecheck
npm test        # tudo verde, sem credenciais
npm run seed    # "5 serviços, 6 alertas (3 firing, 3 resolved)"
```

## Com o modelo

| Cenário | Comando | Esperado |
| --- | --- | --- |
| História 1 | `npm run arena -- --strategies react "Quais alertas estão disparando?"` | cita os 3 alertas `firing`; trace com `action` e `observation` |
| História 2 | `npm run arena -- --strategies plan-and-execute "Abra um incidente para cada alerta crítico disparando e depois resolva-o"` | começa por `plan`; `critique` após cada passo |
| História 3 | `npm run arena -- "Qual o alerta mais grave disparando?"` | um bloco por estratégia, com métricas |
| Limite | `npm run arena -- --max-iterations 1 "Abra um incidente para o alerta mais grave"` | encerra declarando a interrupção |
| Entrada inválida | `npm run arena -- --strategies foo "x"` | mensagem com os valores aceitos; saída 1 |

Contratos em [contracts/](./contracts/).
