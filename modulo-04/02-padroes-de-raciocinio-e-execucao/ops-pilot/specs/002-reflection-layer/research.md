# Research: Camada Reflection

## Forma do decorador

- **Decisão**: `withReflection(base, { model, maxReflections? })` devolve um `ReasoningStrategy`
  de nome `reflect:<base.name>`. A base é chamada só por `run(input)`.
- **Motivo**: a interface da 001 recebe só texto, então o feedback entra no próprio pedido; nenhuma
  estratégia existente muda e o decorador também embrulha outro decorador.
- **Alternativa**: ponto de extensão `run(input, context)` nas estratégias: obrigaria alterar
  ReAct e plan-and-execute e a interface.

## Crítico e saída estruturada

- **Decisão**: `model.withStructuredOutput(verdictSchema, { method: 'functionCalling', name: 'critique' })`,
  com `verdictSchema = { approved: boolean, feedback: string }`, o mesmo método do planner da 001.
  O resultado passa por `safeParse` do zod antes do uso.
- **Motivo**: padrão já usado e testável com `FakeModel`.
- **Alternativa**: parse manual de JSON em texto: frágil.

## Entrada do crítico

- **Decisão**: pedido original + resposta + lista numerada de ações e observações **acumuladas de
  todas as tentativas até a avaliada** (eventos `action` e `observation`); sem isso, uma
  regeneração que não repete uma ação já feita seria reprovada por "afirmar algo sem observação"; sem observações, o texto diz explicitamente
  "nenhuma observação". Eventos `thought`, `plan` e `critique` internos da base não entram.
- **Motivo**: a spec manda avaliar contra observações, que são a evidência; pensamentos são
  alegações do próprio modelo.
- **Regra do prompt**: reprovar só quando a resposta afirma algo ausente ou contraditório nas
  observações, ou deixa de atender o pedido com evidência disponível; feedback concreto e curto.

## Regeneração

- **Decisão**: novo pedido = original + bloco "Revisão": resposta anterior, feedback do crítico e
  ações/observações já feitas, com instrução de não repetir ações com efeito colateral já concluídas.
- **Motivo**: cobre o caso de borda de duplicação de incidentes sem tocar nas ferramentas.
- **Alternativa**: reverter o banco entre tentativas: fora do escopo (spec).

## Contagem de parada

- **Decisão**: `reflections` conta regenerações. Laço: executar, criticar; se reprovou e
  `reflections < maxReflections`, regenerar e criticar de novo. Máximo de 1 + N críticas.
- **Motivo**: a última resposta também é avaliada, então o resultado diz com honestidade se foi
  aprovada (FR-013).

## Métricas

- **Decisão**: `llmCalls` = Σ `llmCalls` das bases + chamadas do crítico, contadas com um
  `LlmCounter` próprio passado ao `invoke` do crítico. `latencyMs` = relógio da camada, do início
  ao fim. Função pura `sumMetrics`.
- **Motivo**: reaproveita a contagem da 001 sem duplicar; a latência total inclui tudo.

## Falhas

- **Decisão**: falha da primeira execução da base propaga (infraestrutura, contrato da 001). Falha
  do crítico (provedor ou saída inválida) ou de uma regeneração depois que já há resposta: encerra
  o ciclo, entrega a resposta mais recente, `approved: false`, e registra um evento `critique`
  descrevendo a falha.
- **Motivo**: spec: "a resposta mais recente não é perdida". Falhas inesperadas de programação não
  são engolidas: só erros do crítico e da regeneração são tratados assim, e a mensagem é registrada.

## Trace combinado

- **Decisão**: eventos de cada tentativa em ordem (incluindo o `answer` de cada uma), um `critique`
  após cada tentativa, e um `answer` final igual a `answer`. Conteúdo do `critique` de reflexão:
  `reflexão: aprovada|reprovada — <feedback>`, para diferenciá-lo do `critique` do replanner da
  plan-and-execute.
- **Motivo**: preserva o histórico e mantém a garantia "último evento é `answer`".

## Arena

- **Decisão**: `STRATEGY_NAMES = ['react','plan-and-execute','reflect:react','reflect:plan-and-execute']`;
  o padrão de `--strategies` continua sendo as duas simples (a reflexão custa mais e é opt-in).
- **Motivo**: não muda o comportamento existente. A vírgula separa nomes e os dois pontos não
  conflitam.
