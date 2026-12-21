# Feature Specification: Camada Reflection

**Feature Branch**: `002-reflection-layer`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description:

> Camada Reflection: withReflection(strategy, opts) decora qualquer ReasoningStrategy: executa a base; um crítico (mesmo modelo, saída estruturada {approved, feedback}) avalia a resposta contra as observações do trace; se reprovar, regenera com o feedback no contexto; para em approved ou maxReflections (default 2). Evento "critique" no trace; métricas somam as chamadas extras. Arena: reflect:react e reflect:plan-and-execute.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ter a resposta conferida contra as evidências antes de recebê-la (Priority: P1)

A pessoa de plantão faz um pedido ao copiloto. Depois que a estratégia escolhida produz uma
resposta, um crítico a confere contra o que as ferramentas de fato devolveram (as observações do
trace). Se a resposta é consistente com as observações, ela é entregue como está, junto com o
registro da avaliação.

**Why this priority**: é o menor produto útil da camada: dar à pessoa uma checagem automática de
que a resposta não contradiz nem inventa dados em relação ao que o copiloto observou.

**Independent Test**: embrulhar uma estratégia existente com a camada, rodar um pedido cuja
resposta é fiel às observações e conferir que a resposta é a mesma da estratégia base, que o
trace contém um evento de crítica aprovando e que as métricas incluem a chamada do crítico.

**Acceptance Scenarios**:

1. **Given** uma estratégia base cuja resposta é fiel às observações, **When** a camada roda,
   **Then** o crítico aprova, a resposta entregue é a da base e nenhuma nova tentativa ocorre.
2. **Given** uma execução com a camada, **When** ela termina, **Then** o trace contém os eventos
   da estratégia base seguidos de um evento `critique` com o veredito e o feedback do crítico.
3. **Given** uma estratégia base qualquer (ReAct, plan-and-execute ou outra que cumpra a mesma
   interface), **When** é embrulhada, **Then** o resultado continua tendo o mesmo formato
   (resposta, trace, métricas) e a estratégia embrulhada também pode ser embrulhada ou usada onde
   uma estratégia comum é aceita.

---

### User Story 2 - Corrigir uma resposta reprovada com base no feedback (Priority: P2)

Quando o crítico reprova a resposta (por exemplo, ela cita um alerta que não aparece nas
observações), a estratégia é executada de novo com o feedback do crítico como contexto adicional,
e a nova resposta é avaliada. O ciclo para quando o crítico aprova ou quando o número máximo de
reflexões é atingido.

**Why this priority**: é onde a camada gera valor de qualidade, não só de auditoria; depende da
avaliação da história 1.

**Independent Test**: usar uma estratégia base e um crítico simulados, com a primeira resposta
reprovada e a segunda aprovada, e conferir que a segunda tentativa recebeu o feedback, que o
trace mostra duas críticas e que a resposta final é a da segunda tentativa.

**Acceptance Scenarios**:

1. **Given** uma resposta reprovada com feedback, **When** a camada regenera, **Then** a nova
   execução recebe o pedido original acompanhado do feedback do crítico e a nova resposta também
   é avaliada.
2. **Given** reprovações sucessivas, **When** o número de reflexões chega ao máximo informado
   (padrão 2), **Then** a camada encerra e entrega a última resposta produzida, deixando claro no
   resultado que ela não foi aprovada.
3. **Given** um máximo de reflexões igual a 0, **When** a camada roda, **Then** a resposta da
   base é avaliada uma vez e entregue sem nova tentativa, aprovada ou não.
4. **Given** um ciclo com várias tentativas, **When** a camada termina, **Then** o trace mantém
   todas as tentativas e todas as críticas em ordem cronológica.

---

### User Story 3 - Comparar estratégias com e sem reflexão na arena (Priority: P3)

Quem desenvolve o copiloto escolhe, na arena, as variantes com reflexão (`reflect:react` e
`reflect:plan-and-execute`) ao lado das estratégias simples e compara resposta, trace,
chamadas ao modelo e latência, para decidir se o custo extra da reflexão compensa.

**Why this priority**: apoia a decisão sobre usar ou não a reflexão; só tem valor depois que a
camada funciona.

**Independent Test**: rodar a arena com `react` e `reflect:react` sobre o mesmo pedido e conferir
um bloco de trace e métricas para cada uma, com as métricas da variante com reflexão maiores ou
iguais às da simples.

**Acceptance Scenarios**:

1. **Given** as estratégias `reflect:react` e `reflect:plan-and-execute` escolhidas, **When** a
   arena roda, **Then** cada uma recebe o mesmo pedido sobre o mesmo estado inicial dos dados e
   imprime trace, resposta e métricas, incluindo as críticas.
2. **Given** uma estratégia com reflexão, **When** as métricas são exibidas, **Then** elas somam as
   chamadas ao modelo da base, do crítico e de todas as regenerações, e a latência total.
3. **Given** um nome de estratégia inválido (por exemplo `reflect:foo`), **When** a arena é
   chamada, **Then** ela recusa a execução com uma mensagem que lista os valores aceitos, sem
   chamar o modelo.

### Edge Cases

- Crítico devolve saída fora do formato esperado (sem veredito ou sem feedback legível): tratado
  como falha do crítico, sem travar; a resposta da base é entregue, com o problema registrado no
  trace e nas métricas das chamadas já feitas.
- Falha do provedor do modelo durante a crítica ou a regeneração: o erro é reportado; a resposta
  mais recente já produzida não é perdida quando existir.
- Estratégia base que termina interrompida pelo limite de iterações: a camada ainda avalia a
  resposta de interrupção, mas não ultrapassa o limite de iterações em nenhuma tentativa.
- Trace da base sem nenhuma observação (por exemplo, pedido que não usou ferramentas): o crítico
  avalia a resposta mesmo assim, e a ausência de observações é informada a ele.
- Feedback do crítico vazio em uma reprovação: a regeneração acontece, mas o evento registra que
  não houve orientação.
- Máximo de reflexões inválido (negativo, não inteiro): recusado antes de qualquer chamada ao
  modelo.
- Regeneração que repete ações com efeito colateral (abrir ou resolver incidente): o crítico e a
  base devem poder ver nas observações o que já foi feito, para a reflexão não duplicar efeitos.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE oferecer uma camada que, dada qualquer estratégia de raciocínio e
  opções, devolve outra estratégia com a mesma interface (nome, execução que devolve resposta,
  trace e métricas), sem exigir mudança na estratégia embrulhada.
- **FR-002**: A estratégia resultante DEVE ter um nome derivado do da base no formato
  `reflect:<nome-da-base>`.
- **FR-003**: A camada DEVE primeiro executar a estratégia base sobre o pedido original.
- **FR-004**: Após cada resposta, um crítico DEVE avaliar a resposta contra as observações do
  trace da tentativa correspondente e devolver um veredito estruturado com aprovado ou reprovado
  e um feedback em texto.
- **FR-005**: O crítico DEVE usar a mesma configuração de modelo da estratégia base, sem
  configuração própria.
- **FR-006**: A saída do crítico DEVE ser validada antes de ser usada; saída inválida DEVE ser
  tratada conforme os casos de borda, sem derrubar a execução.
- **FR-007**: Quando o crítico reprova, a camada DEVE executar a base de novo com o pedido original
  acompanhado do feedback do crítico, e avaliar a nova resposta.
- **FR-008**: O ciclo DEVE parar quando o crítico aprovar ou quando o número de regenerações
  atingir o máximo de reflexões (padrão 2, aceitando 0 ou mais).
- **FR-009**: Cada avaliação do crítico DEVE gerar um evento `critique` no trace, com o veredito
  e o feedback, posicionado depois dos eventos da tentativa avaliada.
- **FR-010**: O trace final DEVE conter, em ordem, os eventos de todas as tentativas e de todas as
  críticas, e terminar com o evento de resposta final.
- **FR-011**: As métricas DEVEM somar as chamadas ao modelo da base, do crítico e de todas as
  regenerações, e a latência total de toda a execução.
- **FR-012**: A camada DEVE respeitar o limite de iterações em cada execução da base; o limite
  não é consumido pelas chamadas do crítico.
- **FR-013**: Quando o ciclo termina sem aprovação, o resultado DEVE indicar que a resposta
  entregue não foi aprovada, de modo que a pessoa a distinga de uma resposta aprovada.
- **FR-014**: A arena DEVE aceitar `reflect:react` e `reflect:plan-and-execute` em
  `--strategies`, junto com as estratégias já existentes, e imprimir as críticas no trace.
- **FR-015**: A arena DEVE recusar nomes de estratégia desconhecidos com mensagem que lista os
  valores aceitos, sem chamar o modelo.
- **FR-016**: O comportamento da camada (parada por aprovação, parada pelo máximo, regeneração com
  feedback, evento de crítica, soma de métricas, saída inválida do crítico) DEVE ter testes
  determinísticos, sem rede e sem credenciais, usando estratégia base e crítico simulados.

### Key Entities

- **Estratégia de raciocínio**: unidade que recebe um pedido e devolve resposta, trace e métricas;
  a camada é uma estratégia que embrulha outra.
- **Opções de reflexão**: configuração da camada; inclui o máximo de reflexões (padrão 2).
- **Veredito do crítico**: resultado estruturado de uma avaliação, com aprovado/reprovado e
  feedback em texto.
- **Evento de crítica**: registro no trace de uma avaliação, com o veredito e o feedback.
- **Tentativa**: uma execução da base (a original ou uma regeneração), com seus eventos e sua
  resposta.
- **Resultado de execução**: resposta final, trace completo e métricas somadas, mais a indicação
  de aprovação.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em 100% das execuções com a camada, a pessoa recebe resposta, trace e métricas no
  mesmo formato das estratégias simples.
- **SC-002**: Toda resposta entregue passou por pelo menos uma avaliação registrada no trace, e o
  número de regenerações nunca excede o máximo de reflexões informado.
- **SC-003**: As métricas de uma execução com a camada são iguais à soma exata das chamadas ao
  modelo e das durações de todas as suas partes (base, crítico e regenerações), conferida nos
  testes.
- **SC-004**: Uma resposta reprovada na primeira tentativa e corrigida na segunda é entregue com a
  indicação de aprovada, e uma que nunca é aprovada é entregue com a indicação de não aprovada,
  em 100% dos casos de teste.
- **SC-005**: Comparar uma estratégia com e sem reflexão sobre um mesmo pedido exige um único
  comando.
- **SC-006**: Os testes da camada passam sem rede e sem credenciais, com o mesmo resultado em
  execuções repetidas.

## Assumptions

- "Mesmo modeo" na descrição significa "mesmo modelo", e `{approved, feedback{` significa
  `{approved, feedback}`.
- Uma "reflexão" é um ciclo de crítica reprovada seguida de regeneração. Com o máximo padrão de 2,
  a camada faz no máximo 1 execução inicial + 2 regenerações, e toda resposta produzida,
  inclusive a última, é criticada; logo há no máximo 3 críticas.
- Regenerar significa executar a base de novo sobre o pedido original acompanhado do feedback
  como contexto adicional; a base não precisa conhecer a camada.
- O crítico avalia a resposta apenas contra as observações do trace (acumuladas das tentativas até
  ela); ele não consulta ferramentas nem dados novos.
- O limite de iterações é aplicado a cada execução da base separadamente; o total de chamadas
  ao modelo pode, portanto, exceder esse limite, e isso aparece nas métricas somadas.
- Cada regeneração parte do estado atual dos dados; desfazer efeitos de tentativas anteriores
  está fora do escopo (ferramentas são simuladas, sem sistemas reais).
- Os nomes `withReflection`, `reflect:react`, `reflect:plan-and-execute` e o tipo de evento
  `critique` (já previsto no formato de trace da spec 001) são restrições para o plano técnico.
- Depende da spec 001 (estratégias, formato de trace, métricas e arena).
- API HTTP, interface gráfica, critério de qualidade configurável pela pessoa, crítico com
  modelo diferente da base e benchmark estão fora do escopo.
