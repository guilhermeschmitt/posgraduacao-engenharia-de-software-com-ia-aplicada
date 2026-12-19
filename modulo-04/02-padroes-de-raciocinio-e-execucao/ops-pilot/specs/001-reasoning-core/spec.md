# Feature Specification: Núcleo de Raciocínio do OpsPilot

**Feature Branch**: `001-reasoning-core`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description:

> Núcleo de raciocínio do OpsPilot:
>
> - Interface comum ReasoningStrategy: name + run(input) -> (answer, trace, metrics). trace = eventos tipados (thought | action | observation | plan | critique | answer); action carrega (tool, args); metrics = (IICalls, latencyMs).
> - Fábrica única em src/agents/model.ts lend OPENROUTER_API_KEY e OPENROUTER_MODEL (baseURL do OpenRouter), temperature 0.
> - Ferrametas mock em src/agents/tools.ts sobre um store in-memory pré-populado (o seed primário: 5 serviços, 6 alertas variados -> 3 firing, 3 resolved (crie um script para rodar o seed, e execute ele ao final desse prompt)): list_alerts (status), open_incident (title, service, severity), resolve_incident(id). Schemas zod, banco sqlite3, utilizando sequelize.
> - Estratégia ReAct em src/agents/react.ts usando o agente ReAct pré-construído do LangGraph com essas tools, capturando o trace completo.
> - Estratégia Plan-and_Execute em src/agents/plan-and-execute.ts como grafo: planner (saída estruturada: lista de passos), executor (um passo por vez com as tools), replanner (revisa o restante após cada passo; encerra quando não resta nada). Máximo 8 passos.
> - Toda estratégia respeita o limite de iterações e conta chamadas de LLM. Arena mínima em src/arena.ts: roda 1+ estratégias sobre o mesmo input e imprime traces e métricas (flags --strategies e ---max-iterations).
> - Testes: store e formatação de trace (deterministicos, sem rede).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Atender um pedido de plantão e ver como o copiloto chegou à resposta (Priority: P1)

A pessoa de plantão faz um pedido em linguagem natural ("quais alertas estão disparando?",
"abra um incidente para o alerta mais grave"). O copiloto consulta e altera os dados
operacionais por meio de ferramentas, alternando raciocínio e ação, e devolve a resposta junto
com o trace completo e as métricas.

**Why this priority**: é o menor produto útil: um copiloto que age sobre alertas e incidentes de
forma auditável.

**Independent Test**: rodar a arena só com a estratégia ReAct sobre os dados semeados e conferir
que a resposta cita os 3 alertas disparando, que o trace mostra ação e observação e que as
métricas aparecem.

**Acceptance Scenarios**:

1. **Given** a base semeada, **When** a pessoa pergunta quais alertas estão disparando, **Then** a
   resposta cita exatamente os 3 alertas com status `firing` e o trace contém a ação de listagem
   com seus argumentos e a observação correspondente.
2. **Given** a base semeada, **When** a pessoa pede para abrir um incidente para um serviço
   existente, **Then** o incidente é registrado e a resposta informa seu identificador.
3. **Given** um incidente aberto, **When** a pessoa pede para resolvê-lo pelo identificador,
   **Then** ele passa a constar como resolvido.

---

### User Story 2 - Executar pedidos de vários passos com um plano explícito (Priority: P2)

Para pedidos compostos, a pessoa quer que o copiloto monte um plano, execute um passo por vez e
revise o que falta depois de cada passo.

**Why this priority**: torna previsíveis os pedidos compostos e é o segundo padrão de raciocínio
a comparar; depende das mesmas ferramentas e da mesma interface da história 1.

**Independent Test**: rodar a arena só com a estratégia plan-and-execute em um pedido composto e
conferir que o trace começa por um plano, que cada passo é executado separadamente e que a
execução encerra quando não resta passo.

**Acceptance Scenarios**:

1. **Given** um pedido composto, **When** a estratégia roda, **Then** o primeiro evento é um plano
   com a lista de passos, produzido antes de qualquer ação.
2. **Given** um passo concluído, **When** o plano é revisado, **Then** os passos restantes podem
   ser mantidos, alterados ou removidos, e a revisão aparece no trace.
3. **Given** que não resta passo, **When** a revisão termina, **Then** a execução encerra com um
   evento de resposta.
4. **Given** um plano que excederia 8 passos, **When** a estratégia roda, **Then** ela executa no
   máximo 8 e encerra com uma resposta que informa o que ficou pendente.

---

### User Story 3 - Comparar estratégias lado a lado (Priority: P3)

Quem desenvolve o copiloto roda duas ou mais estratégias sobre o mesmo pedido e compara traces,
chamadas ao modelo e latência, escolhendo as estratégias e o limite de iterações.

**Why this priority**: apoia a decisão sobre qual padrão usar; só tem valor depois que há
estratégias funcionando.

**Independent Test**: rodar a arena com as duas estratégias e conferir um bloco de trace e
métricas para cada uma.

**Acceptance Scenarios**:

1. **Given** duas estratégias escolhidas, **When** a arena roda, **Then** ambas recebem o mesmo
   pedido sobre o mesmo estado inicial dos dados e cada uma imprime trace, resposta e métricas.
2. **Given** um limite de iterações informado, **When** a arena roda, **Then** nenhuma estratégia o
   ultrapassa.
3. **Given** uma estratégia inexistente ou um limite inválido, **When** a arena é chamada, **Then**
   ela recusa a execução com uma mensagem que indica os valores aceitos, sem chamar o modelo.

### Edge Cases

- Credencial ou nome do modelo ausentes: erro claro que nomeia a variável faltante, sem expor
  valores.
- Argumentos de ferramenta inválidos (status, severidade desconhecidos, campo vazio): a
  ferramenta rejeita, nada é alterado e o erro volta como observação.
- Incidente para serviço inexistente: rejeitado, sem registro.
- Resolver incidente inexistente ou já resolvido: erro informado, sem alteração.
- Limite de iterações atingido antes de concluir: a execução encerra sem travar, com trace
  parcial, métricas e uma resposta que declara a interrupção.
- Falha do provedor do modelo em uma estratégia: o erro é reportado e as demais estratégias da
  arena ainda rodam.
- Seed executado mais de uma vez: o estado final é o mesmo, sem duplicatas.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Toda estratégia DEVE ter um nome e, dado um pedido em texto, devolver resposta,
  trace e métricas no mesmo formato.
- **FR-002**: O trace DEVE ser uma sequência ordenada de eventos de um destes tipos: `thought`,
  `action`, `observation`, `plan`, `critique`, `answer`. Eventos `action` DEVEM informar a
  ferramenta e os argumentos.
- **FR-003**: As métricas DEVEM informar o número de chamadas ao modelo (`llmCalls`) e a duração
  total em milissegundos (`latencyMs`).
- **FR-004**: Todas as estratégias DEVEM usar a mesma configuração de modelo, definida em um único
  lugar, a partir das variáveis de ambiente, e com o menor grau de aleatoriedade (temperatura 0).
- **FR-005**: O sistema DEVE permitir listar alertas, com filtro por status.
- **FR-006**: O sistema DEVE permitir abrir um incidente com título, serviço e severidade.
- **FR-007**: O sistema DEVE permitir resolver um incidente pelo identificador.
- **FR-008**: Entradas e saídas das ferramentas DEVEM ser validadas antes de afetar os dados ou
  voltar ao modelo.
- **FR-009**: O sistema DEVE oferecer um seed com 5 serviços e 6 alertas variados (3 `firing`,
  3 `resolved`), executável por um comando próprio e repetível.
- **FR-010**: O sistema DEVE oferecer uma estratégia ReAct (raciocina, age, observa) que registre
  o trace completo.
- **FR-011**: O sistema DEVE oferecer uma estratégia plan-and-execute com planejamento em lista de
  passos, execução de um passo por vez e revisão do restante após cada passo, encerrando quando
  não restar passo, com no máximo 8 passos executados.
- **FR-012**: Toda estratégia DEVE respeitar o limite de iterações e contar todas as chamadas ao
  modelo que fizer.
- **FR-013**: A arena DEVE rodar uma ou mais estratégias sobre o mesmo pedido e imprimir traces e
  métricas, aceitando `--strategies` e `--max-iterations`.
- **FR-014**: O armazenamento de dados e a formatação do trace DEVEM ter testes determinísticos
  que rodam sem rede.

### Key Entities

- **Serviço**: sistema monitorado; tem um nome único.
- **Alerta**: sinal de um serviço; tem título, severidade e status (`firing` ou `resolved`).
- **Incidente**: ocorrência aberta para um serviço; tem identificador, título, severidade e
  status (aberto ou resolvido).
- **Evento de trace**: passo registrado de uma execução; tem tipo e conteúdo.
- **Resultado de execução**: resposta, trace e métricas de uma estratégia.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em 100% das execuções, inclusive as interrompidas pelo limite, a pessoa recebe
  resposta, trace e métricas no mesmo formato.
- **SC-002**: Todo acesso ou alteração de dados feito pelo copiloto aparece no trace (100% das
  ações com sua observação).
- **SC-003**: Nenhuma execução ultrapassa o limite de iterações nem 8 passos de plano.
- **SC-004**: Comparar as duas estratégias sobre um mesmo pedido exige um único comando.
- **SC-005**: Os testes passam sem rede e sem credenciais, com o mesmo resultado em execuções
  repetidas.

## Assumptions

- "IICalls" na descrição significa `llmCalls`, e `---max-iterations` significa `--max-iterations`.
- "Store in-memory pré-populado" e "banco sqlite3" convivem assim: arena e testes usam uma base
  em memória recém-semeada (uma por estratégia, para a comparação ser justa); o comando de seed
  grava em um arquivo local, fora do git, para inspeção.
- "Iteração" é um turno de decisão do agente na ReAct e um passo executado na plan-and-execute.
  O padrão é 8 quando o limite não é informado.
- Severidades aceitas: `low`, `medium`, `high`, `critical`.
- As ferramentas são simuladas: nenhuma ação atinge sistemas reais de produção, por isso não há
  confirmação humana antes de resolver um incidente nesta entrega.
- O tipo `critique` faz parte do formato desde já; nenhuma das duas estratégias é obrigada a
  emiti-lo.
- API HTTP, interface gráfica, autenticação e benchmark estão fora do escopo.
- Os nomes de arquivos e as bibliotecas citados na descrição são restrições para o plano técnico.
- Mudança em relação à descrição (2026-12-19): a ReAct usa o `createAgent` do pacote `langchain`,
  e não o agente pré-construído do LangGraph, que está deprecated.
