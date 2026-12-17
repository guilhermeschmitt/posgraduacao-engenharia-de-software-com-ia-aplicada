---
mode: agent
description: Implemente as tarefas pendentes uma a uma, com testes.
argument-hint: <número ou caminho da feature>
---

Implemente as tarefas do tasks.md da feature indicada a seguir (número ou caminho):

$ARGUMENTS

Localização da feature:
- Se for um número (ex.: `1` ou `001`), use a pasta specs/<NNN>-*/
- Se for um caminho, use essa pasta
- Se nada foi informado, se spec.md, plan.md ou tasks.md não existirem ou se houver mais de uma candidata, PARE e pergunte

Antes de começar, leia spec.md, plan.md e tasks.md da feature, o CLAUDE.md (instructions) e a specs/constitution.md.

Trabalhe UMA tarefa por vez:
1. Escolha a próxima `- [ ]` cujas dependências já estão `- [X]`. Se restam pendentes mas nenhuma está desbloqueada, PARE e avise.
2. Implemente seguindo o plan.md, o CLAUDE.md e a constitution, sem sair do escopo da tarefa.
3. Escreva/atualize os testes e rode `npm run test` e `npm run typecheck`.
4. Só marque `- [X]` quando os dois estiverem verdes e o critério "Pronto quando" estiver atendido. Se não conseguir deixar verde, mantenha `- [ ]`, PARE e mostre o erro.
5. Ao concluir uma fatia coesa, PARE e peça revisão: liste as tarefas concluídas, os arquivos alterados, o resultado dos testes e do typecheck e qual é a próxima tarefa. Aguarde aprovação humana antes de continuar.

Nunca:
- desative, pule ou enfraqueça testes ou tipos para "passar" (ex.: `.skip`, `.only`, apagar asserts, `any`, `@ts-ignore`, `@ts-expect-error`, afrouxar o tsconfig)
- contorne um problema na spec: se a spec estiver errada, ambígua ou em conflito com o plan.md ou a constitution, PARE e avise
