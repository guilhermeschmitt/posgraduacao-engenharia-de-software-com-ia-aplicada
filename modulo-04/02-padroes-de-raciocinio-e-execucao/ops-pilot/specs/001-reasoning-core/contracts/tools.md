# Contrato: ferramentas

Saída em JSON, validada com zod. Erros saem como texto iniciado por `Error:`.

| Ferramenta | Argumentos | Saída | Erros |
| --- | --- | --- | --- |
| `list_alerts` | `status`: `firing` \| `resolved` \| `all` (padrão `firing`) | `[{ id, service, title, severity, status }]`, ordenado por `id` | argumento inválido |
| `open_incident` | `title` (não vazio), `service` (nome), `severity` | `{ id, service, title, severity, status: 'open' }` | `ServiceNotFoundError` |
| `resolve_incident` | `id` (inteiro positivo) | `{ id, service, title, severity, status: 'resolved' }` | `IncidentNotFoundError`, `IncidentAlreadyResolvedError` |
