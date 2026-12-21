# Feature Specification: Bench de estratégias

**Feature Branch**: `003-bench`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description:

> Crie o src/bench.ts: 3 cenários x 2 estratégias (react, plan-and-execute), acerto verificado no ESTADO do store após rodar, tabela consolidada, flags --scenario e --no-replanner. Cenários: 1 - Direto -> "Quantos alertas críticos estão disparando?"; 2 - Estruturado -> "Abra três incidentes sev2 para checkout, payment e catalog, nessa mesma ordem e resolva o primeiro."; 3 - Dinâmico -> "Dos alertas disparando, abra um incidente para o mais antigo e diga quantos sobraram". Colunas: Cenário, estratégia, acerto, llmCalls, latencyMs.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Comparar as estratégias em cenários fixos (Priority: P1)

Quem desenvolve o copiloto roda `npm run bench` e recebe uma tabela com, para cada cenário e cada
estratégia, se o resultado está correto, quantas chamadas ao modelo foram feitas e quanto tempo levou.

**Why this priority**: é o benchmark pedido; sem ele não há comparação objetiva.

**Independent Test**: rodar o bench com resultados simulados e conferir 6 linhas na tabela, com
acerto decidido pelo estado final dos dados.

**Acceptance Scenarios**:

1. **Given** 3 cenários e 2 estratégias, **When** o bench roda, **Then** cada combinação parte de
   uma base recém-semeada e a tabela tem 6 linhas com Cenário, Estratégia, Acerto, llmCalls e latencyMs.
2. **Given** uma execução terminada, **When** o acerto é decidido, **Then** ele depende do estado
   dos dados (incidentes e alertas) e não só do texto da resposta; a resposta só é consultada
   quando o cenário pede um número (cenários 1 e 3).
3. **Given** uma estratégia que falha (provedor), **When** o bench roda, **Then** a linha mostra
   erro, as demais combinações rodam e a saída final é 1.

### User Story 2 - Escolher cenário e remover o replanner (Priority: P2)

`--scenario` limita a execução a um ou mais cenários; `--no-replanner` roda a plan-and-execute
sem a etapa de revisão do plano, para medir o que o replanner custa e agrega.

**Independent Test**: `--scenario 2` produz 2 linhas; `--no-replanner` faz a plan-and-execute
rodar sem nenhuma chamada de revisão.

**Acceptance Scenarios**:

1. **Given** `--scenario 2`, **When** o bench roda, **Then** só o cenário 2 é executado.
2. **Given** `--no-replanner`, **When** a plan-and-execute roda, **Then** executa o plano inicial
   passo a passo, sem revisão, e a resposta final é o resultado do último passo; a linha da tabela
   identifica a variante.
3. **Given** `--scenario` inválido, **When** o bench é chamado, **Then** recusa com os valores
   aceitos, sem chamar o modelo.

### Edge Cases

- Cenário 3: alertas não têm data; "mais antigo" é o de menor identificador entre os disparando.
- Cenário 2: o modelo pode escolher outra severidade para "sev2"; só `high` conta como acerto.
- Cenário 1 não altera dados: qualquer incidente criado ou alerta alterado reprova.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `npm run bench` DEVE executar cada combinação cenário × estratégia sobre uma base própria recém-semeada.
- **FR-002**: Cenário 1 (Direto) acerta se não houve nenhuma alteração de dados e a resposta informa 1 alerta crítico disparando.
- **FR-003**: Cenário 2 (Estruturado) acerta se existem exatamente 3 incidentes, na ordem de abertura, para checkout, payment e catalog, todos de severidade `high` (sev2), e só o primeiro resolvido.
- **FR-004**: Cenário 3 (Dinâmico) acerta se existe exatamente 1 incidente aberto, para o serviço do alerta disparando mais antigo, e a resposta informa que sobraram 2.
- **FR-005**: A base do bench DEVE conter, além do seed, os serviços checkout, payment e catalog; o seed padrão não muda.
- **FR-006**: A saída DEVE ser uma tabela com as colunas Cenário, Estratégia, Acerto, llmCalls e latencyMs, e listar o motivo de cada reprovação.
- **FR-007**: `--scenario` aceita `1`, `2`, `3`, lista separada por vírgula ou `all` (padrão).
- **FR-008**: `--no-replanner` DEVE rodar a plan-and-execute sem revisão do plano, sem chamadas de replanner.
- **FR-009**: Falha em uma combinação não impede as demais; a saída final é 1 se houve falha.
- **FR-010**: A decisão de acerto, a leitura de argumentos e a formatação da tabela DEVEM ter testes sem rede.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um único comando produz a tabela completa de 6 linhas.
- **SC-002**: 100% dos acertos são decididos pelo estado dos dados, com a resposta usada só para números pedidos.
- **SC-003**: Os testes passam sem rede e sem credenciais.

## Assumptions

- "llCals" significa `llmCalls`.
- Severidade sev2 equivale a `high` (sev1 critical, sev2 high, sev3 medium, sev4 low); o modelo não é avisado disso.
- O limite de iterações é o padrão da arena (8); não há flag para ele.
- Spec escrita direto a partir do pedido, sem plan/tasks separados, por ser pequena.
