# Quickstart: Endpoint HTTP de chat

## Validar sem rede
```bash
npm run typecheck
npm test            # inclui tests/http/chat.test.ts e tests/agents/registry.test.ts
```
Esperado: 200 (padrão, estratégia explícita, `reflect`), 400, 422 e 504 cobertos com estratégia fake.

## Rodar de verdade (requer credenciais do OpenRouter em `.env`, ver `.env.example`)
```bash
npm run serve
curl -s localhost:3000/chat -H 'content-type: application/json' -d '{"message":"Quantos alertas críticos estão disparando?"}'
curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/chat -d '{}' -H 'content-type: application/json'          # 400
curl -s -o /dev/null -w '%{http_code}\n' localhost:3000/chat -d '{"message":"x","strategy":"nope"}' -H 'content-type: application/json'  # 422
```
Contrato: [contracts/chat.openapi.yaml](./contracts/chat.openapi.yaml). Modelos: [data-model.md](./data-model.md).
