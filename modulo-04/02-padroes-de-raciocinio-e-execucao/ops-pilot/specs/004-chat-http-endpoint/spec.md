# Feature Specification: Endpoint HTTP de chat

**Feature Branch**: `004-chat-http-endpoint`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description:

> POST /chat em src/http/server.ts (ou padrão o express): body { message, strategy?, reflect? } validado com zod; default react. 200 { answer, trace, metrics }; 400 body inválido {issues do zod }; 422 estratégia desconhecida; timeout 180s -> 504. Registry em src/agents/index.ts (nome -> estratégia; reflect aplica withReflection).
>
> Teste de integração com estratégia fake determinística sem rede.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Conversar com o copiloto por HTTP (Priority: P1)

Quem integra com o OpsPilot (outro serviço, painel ou `curl`) envia uma mensagem para `POST /chat` e
recebe a resposta do copiloto junto com o rastro do raciocínio e as métricas da execução. Sem
informar estratégia, o copiloto usa `react`.

**Why this priority**: é o ponto de entrada da API; sem ele o copiloto só roda por CLI.

**Independent Test**: com uma estratégia fake determinística registrada, enviar `{ "message": "oi" }`
e conferir status 200 e corpo com `answer`, `trace` e `metrics` iguais aos da estratégia.

**Acceptance Scenarios**:

1. **Given** um corpo `{ "message": "..." }` sem `strategy`, **When** a requisição é feita, **Then** a
   estratégia `react` executa e a resposta é 200 com `{ answer, trace, metrics }`.
2. **Given** `{ "message": "...", "strategy": "<nome registrado>" }`, **When** a requisição é feita,
   **Then** é essa estratégia que executa.
3. **Given** `reflect: true`, **When** a requisição é feita, **Then** a estratégia escolhida roda
   envolvida pela camada Reflection; com `reflect` ausente ou `false`, roda sem ela.

---

### User Story 2 - Receber erros claros e distintos (Priority: P2)

Quem chama a API distingue, pelo status, se errou no formato do corpo (400), se pediu uma estratégia
inexistente (422) ou se a execução demorou demais (504).

**Why this priority**: clientes precisam tratar cada falha de forma diferente e sem adivinhar.

**Independent Test**: enviar corpo sem `message`, estratégia inexistente e uma estratégia fake que
nunca termina (com limite de tempo reduzido nos testes) e conferir 400, 422 e 504.

**Acceptance Scenarios**:

1. **Given** um corpo inválido (sem `message`, `message` vazia ou de tipo errado, `strategy` não
   texto, `reflect` não booleano, JSON malformado), **When** a requisição é feita, **Then** a
   resposta é 400 com a lista de problemas encontrados (`issues`), cada um indicando o campo.
2. **Given** um corpo válido com `strategy` que não existe no registro, **When** a requisição é
   feita, **Then** a resposta é 422 informando a estratégia desconhecida e as disponíveis, sem
   executar nada.
3. **Given** uma execução que passa de 180 segundos, **When** o limite estoura, **Then** a resposta
   é 504 e a execução deixa de ser aguardada.
4. **Given** uma estratégia que falha por erro inesperado, **When** a requisição é feita, **Then** a
   resposta é um erro de servidor genérico, sem vazar detalhes internos.

---

### User Story 3 - Registro único de estratégias (Priority: P3)

Quem mantém o copiloto adiciona uma nova estratégia em um único lugar (o registro, que mapeia nome
para estratégia) e ela passa a ser aceita pela API, e a aplicação de `reflect` fica concentrada ali.

**Why this priority**: evita lógica de montagem espalhada; a arena e a API podem compartilhar.

**Independent Test**: registrar uma estratégia fake com um nome novo e chamá-la pela API sem alterar
o código do endpoint.

**Acceptance Scenarios**:

1. **Given** um nome registrado, **When** o registro é consultado, **Then** devolve a estratégia
   correspondente; para nome desconhecido, sinaliza ausência de forma que a API gere o 422.
2. **Given** `reflect: true`, **When** o registro monta a estratégia, **Then** o resultado é a
   estratégia base envolvida pela Reflection.

### Edge Cases

- `message` só com espaços é tratada como inválida (400).
- Campos desconhecidos no corpo não quebram a requisição.
- `strategy` com caixa diferente (`React`) não é registrada: 422, sem normalização silenciosa.
- Requisições concorrentes não compartilham estado: cada uma tem sua execução e seu limite de tempo.
- Quando o 504 ocorre, o cliente recebe a resposta mesmo que a estratégia ainda esteja rodando ao fundo.
- Corpo vazio ou sem `Content-Type` JSON é 400.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST expor `POST /chat` em `src/http/server.ts`, usando Express.
- **FR-002**: O corpo MUST ser validado na fronteira com `zod`: `message` (texto não vazio,
  obrigatório), `strategy` (texto, opcional) e `reflect` (booleano, opcional, padrão `false`).
- **FR-003**: Sem `strategy`, o sistema MUST usar `react`.
- **FR-004**: Em sucesso, o sistema MUST responder 200 com `{ answer, trace, metrics }`, tal como
  produzidos pela estratégia.
- **FR-005**: Para corpo inválido, o sistema MUST responder 400 com `{ issues }`, a lista de
  problemas do `zod`.
- **FR-006**: Para `strategy` não registrada, o sistema MUST responder 422 antes de executar
  qualquer coisa, listando as estratégias disponíveis.
- **FR-007**: Execuções acima de 180 segundos MUST resultar em 504.
- **FR-008**: O sistema MUST ter um registro em `src/agents/index.ts` que mapeia nome → estratégia e
  aplica `withReflection` quando `reflect` é verdadeiro.
- **FR-009**: Erros de domínio MUST ser classes e traduzidos para a resposta HTTP na borda; erros
  inesperados MUST virar 500 sem expor detalhes.
- **FR-010**: O servidor MUST poder ser criado sem abrir porta e com registro e limite de tempo
  injetáveis, para permitir testes de integração.
- **FR-011**: MUST haver testes de integração que usam uma estratégia fake determinística, sem rede
  e sem chamar LLM, cobrindo 200 (padrão, estratégia explícita e `reflect`), 400, 422 e 504.

### Key Entities

- **Requisição de chat**: `message`, `strategy` opcional, `reflect` opcional.
- **Resposta de chat**: `answer`, `trace` (eventos do raciocínio) e `metrics` (chamadas ao modelo e latência).
- **Registro de estratégias**: mapa nome → estratégia, com a regra de aplicar a Reflection.
- **Problema de validação**: item de `issues` indicando campo e motivo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Uma mensagem válida sem estratégia obtém resposta completa (`answer`, `trace`,
  `metrics`) em uma única requisição.
- **SC-002**: 100% dos corpos inválidos listados nesta spec recebem 400 com ao menos um `issue`
  apontando o campo errado.
- **SC-003**: 100% das estratégias não registradas recebem 422 sem que nenhuma execução comece.
- **SC-004**: Uma execução que ultrapassa o limite recebe 504 em até 1 segundo após o limite.
- **SC-005**: A suíte de integração roda sem rede nem credenciais e `npm run typecheck` e
  `npm test` permanecem verdes.
- **SC-006**: Adicionar uma estratégia nova exige alterar apenas o registro.

## Assumptions

- As estratégias existentes (`react`, `plan-and-execute`) são as registradas inicialmente; os nomes
  seguem os já usados pela arena.
- `reflect` usa as opções padrão da Reflection (número máximo de reflexões padrão).
- Não há autenticação, limitação de taxa nem streaming nesta versão.
- A porta vem de variável de ambiente com valor padrão; `npm run dev` continua como está, e um
  comando para subir o servidor fica para o plano.
- O limite de 180 s é o padrão; nos testes ele é reduzido por injeção.
- Cancelamento real da execução em andamento após o 504 está fora do escopo.
