---
mode: agent
description: Quebra o plano em tarefas pequenas, ordenadas e testáveis.
argument-hint: <número ou caminho da feature>
---

Gere o tasks.md da feature indicada a seguir (número ou caminho):

$ARGUMENTS

Localização da feature:
- Se for um número (ex.: `1` ou `001`), use a pasta specs/<NNN>-*/
- Se for um caminho, use essa pasta
- Se nada foi informado, se spec.md ou plan.md não existirem ou se houver mais de uma candidata, PARE e pergunte

Regras:
- Leia a spec.md e o plan.md da feature, e a specs/constitution.md
- Crie o tasks.md na mesma pasta, com uma lista numerada em que cada tarefa:
  - é pequena o suficiente para um único commit
  - tem critério claro de pronto (ex.: "teste X passa")
  - declara dependências, quando houver (ex.: "depende de: 1, 3")
  - começa com `- [ ]` para marcarmos o progresso
- Formato de cada item:

  ```markdown
  - [ ] 1. <título da tarefa>
    - Pronto quando: <critério verificável>
    - Depende de: <números das tarefas, ou "nenhuma">
  ```

- Ordene por dependência: nenhuma tarefa vem antes de uma da qual depende
- Lógica nova e o teste dela ficam na mesma tarefa, para typecheck e test ficarem verdes a cada commit
- NÃO implemente nada: o único arquivo criado ou alterado é o tasks.md
- Ao terminar, pare e aguarde aprovação humana antes de seguir para /implementar
