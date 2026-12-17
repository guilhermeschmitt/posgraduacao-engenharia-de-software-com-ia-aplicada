---
mode: agent
description: Gera o plano técnico (COMO) a partir de uma spec existente.
argument-hint: <número ou caminho da feature>
---

Gere o PLANO TÉCNICO da feature indicada a seguir (número ou caminho):

$ARGUMENTS

Localização da spec:
- Se for um número (ex.: `1` ou `001`), use specs/<NNN>-*/spec.md
- Se for um caminho, use a spec.md desse caminho
- Se nada foi informado, se a spec não existir ou se houver mais de uma candidata, PARE e pergunte

Regras:
- Leia a spec.md da feature e a specs/constitution.md, e respeite todos os princípios
- Leia o código existente em src/ para que o plano parta do que já existe
- Crie o plan.md na mesma pasta da spec, contendo:
  1. Arquitetura: camadas e arquivos criados ou alterados (http/cli -> service -> store)
  2. Modelo de dados: tipos e schemas zod
  3. Contratos: rotas HTTP e/ou comandos de CLI, com entrada/saída (incluindo erros)
  4. Decisões e trade-offs
  5. Estratégia de testes (node:test)
  6. Riscos e pontos que precisam de decisão humana (incluindo as questões em aberto da spec)
- NÃO implemente nada ainda: o único arquivo criado ou alterado é o plan.md
- Ao terminar, resuma os riscos e as decisões pendentes, pare e aguarde aprovação humana antes de seguir para /tarefas
