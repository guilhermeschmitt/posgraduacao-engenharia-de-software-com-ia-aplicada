# Spec 001 - Gerenciamento de tarefas

Status: aguardando revisão humana

## 1. Contexto/problema

A notas-api ainda não oferece nenhuma forma de registrar e acompanhar coisas a fazer. Quem usa o projeto precisa anotar uma tarefa, ver o que está pendente ou já foi feito, marcar uma tarefa como concluída e descartar a que não interessa mais.

As operações devem estar disponíveis por duas bordas, HTTP e CLI, com as mesmas regras de negócio e sobre **a mesma lista de tarefas**: o que é feito por uma borda é visto pela outra, e os dados sobrevivem ao fim do processo que os criou.

## 2. User Stories

- **US-1** Como usuário, quero criar uma tarefa informando um título, para não esquecer algo que preciso fazer.
- **US-2** Como usuário, quero listar minhas tarefas, todas ou filtradas por abertas/concluídas, para saber o que está pendente e o que já fiz.
- **US-3** Como usuário, quero concluir uma tarefa, para registrar que ela foi feita.
- **US-4** Como usuário, quero remover uma tarefa, para tirar da lista o que não interessa mais.
- **US-5** Como usuário de terminal, quero fazer todas essas operações pela CLI, para não precisar montar requisições HTTP.
- **US-6** Como integrador, quero fazer todas essas operações via HTTP, para consumir as tarefas a partir de outro programa.

## 3. Requisitos funcionais

### Modelo

- **RF-1** Uma tarefa possui identificador único, título, estado (`open` ou `done`), data de criação e, quando concluída, data de conclusão.
- **RF-2** O identificador é atribuído pelo sistema, não muda e não é reutilizado após a remoção da tarefa.

### Criar

- **RF-3** O sistema permite criar uma tarefa informando apenas o título. A tarefa nasce `open`, sem data de conclusão, e é devolvida a quem a criou, com o identificador.
- **RF-4** Espaços em branco no início e no fim do título são removidos antes da validação e do armazenamento.
- **RF-5** O título, após RF-4, deve ter de 1 a 200 caracteres.
- **RF-6** Títulos duplicados são permitidos; cada criação gera uma tarefa distinta.

### Listar

- **RF-7** O sistema permite listar tarefas com o filtro `all` (todas), `open` (só abertas) ou `done` (só concluídas).
- **RF-8** Sem filtro informado, a listagem usa `all`. Um filtro diferente dos três valores é rejeitado.
- **RF-9** A listagem é ordenada por data de criação, da mais antiga para a mais recente. Lista sem resultados é sucesso, com coleção vazia.

### Concluir

- **RF-10** O sistema permite concluir uma tarefa pelo identificador, mudando o estado para `done` e registrando a data de conclusão.
- **RF-11** Concluir é idempotente: sobre uma tarefa já `done`, a operação tem sucesso e não altera nada, inclusive a data de conclusão original.

### Remover

- **RF-12** O sistema permite remover uma tarefa pelo identificador, esteja ela `open` ou `done`. A remoção é definitiva.

### Bordas e erros

- **RF-13** Criar, listar, concluir e remover estão disponíveis tanto via HTTP quanto via CLI, com as mesmas regras.
- **RF-14** HTTP e CLI operam sobre a mesma lista de tarefas.
- **RF-15** As tarefas persistem entre execuções: sobrevivem ao término de um comando da CLI e ao reinício do servidor HTTP.
- **RF-16** Toda entrada externa é validada antes de qualquer efeito; uma entrada inválida não altera os dados.
- **RF-17** O sistema distingue ao menos duas falhas previsíveis: **entrada inválida** e **tarefa não encontrada**. Via HTTP, cada uma tem status de erro de cliente próprio; via CLI, produzem mensagem legível na saída de erro e código de saída diferente de zero.

## 4. Critérios de aceite (EARS)

### Criar

- **CA-1** Quando o usuário solicitar a criação com um título válido, o sistema deve persistir uma tarefa `open` e devolvê-la com identificador e data de criação. (RF-1, RF-3)
- **CA-2** Quando o título informado tiver espaços nas pontas, o sistema deve armazená-lo sem esses espaços. (RF-4)
- **CA-3** Quando o título estiver ausente, vazio ou contiver só espaços, o sistema deve rejeitar a criação como entrada inválida e não criar tarefa. (RF-5, RF-16)
- **CA-4** Quando o título tiver exatamente 200 caracteres após o trim, o sistema deve aceitá-lo; quando tiver 201 ou mais, deve rejeitá-lo como entrada inválida. (RF-5)
- **CA-5** Quando o usuário criar duas tarefas com o mesmo título, o sistema deve criar duas tarefas com identificadores diferentes. (RF-2, RF-6)

### Listar

- **CA-6** Quando o usuário listar sem informar filtro ou com `all`, o sistema deve devolver todas as tarefas, da mais antiga para a mais recente. (RF-7, RF-8, RF-9)
- **CA-7** Quando o usuário listar com `open`, o sistema deve devolver somente as tarefas abertas. (RF-7)
- **CA-8** Quando o usuário listar com `done`, o sistema deve devolver somente as tarefas concluídas. (RF-7)
- **CA-9** Quando nenhuma tarefa corresponder ao filtro, o sistema deve responder com sucesso e uma coleção vazia. (RF-9)
- **CA-10** Quando o filtro informado não for `all`, `open` nem `done`, o sistema deve responder com erro de entrada inválida. (RF-8)

### Concluir

- **CA-11** Quando o usuário concluir uma tarefa `open` existente, o sistema deve mudá-la para `done`, registrar a data de conclusão e devolver a tarefa atualizada. (RF-10)
- **CA-12** Quando o usuário concluir uma tarefa já `done`, o sistema deve responder com sucesso e devolver a tarefa inalterada, com a data de conclusão original. (RF-11)
- **CA-13** Quando o usuário tentar concluir um identificador inexistente, o sistema deve responder com erro de tarefa não encontrada. (RF-17)

### Remover

- **CA-14** Quando o usuário remover uma tarefa existente, `open` ou `done`, o sistema deve apagá-la, e ela não deve aparecer em nenhuma listagem posterior. (RF-12)
- **CA-15** Quando o usuário tentar remover um identificador inexistente, inclusive o de uma tarefa já removida, o sistema deve responder com erro de tarefa não encontrada. (RF-12, RF-17)
- **CA-16** Quando uma tarefa for criada após a remoção de outra, o sistema deve atribuir-lhe um identificador diferente do da removida. (RF-2)

### Bordas e persistência

- **CA-17** Quando uma tarefa for criada, concluída ou removida por uma borda (HTTP ou CLI), o sistema deve refletir o resultado na listagem seguinte feita pela outra borda. (RF-13, RF-14)
- **CA-18** Quando o servidor for reiniciado ou um novo comando da CLI for executado, o sistema deve apresentar as tarefas no mesmo estado deixado pela última operação bem-sucedida. (RF-15)
- **CA-19** Quando uma operação falhar via HTTP, o sistema deve responder com o status de erro correspondente ao tipo da falha e uma mensagem legível. (RF-17)
- **CA-20** Quando uma operação falhar via CLI, o sistema deve escrever uma mensagem legível na saída de erro e terminar com código diferente de zero; quando tiver sucesso, deve terminar com código zero. (RF-17)

## 5. Fora de escopo

- Editar o título de uma tarefa.
- Reabrir uma tarefa concluída.
- Campos adicionais: descrição, prioridade, prazo, etiquetas, subtarefas.
- Usuários, autenticação, autorização ou listas por usuário.
- Paginação, busca textual e ordenações alternativas.
- Operações em lote (ex.: remover todas as concluídas).
- Lixeira, desfazer remoção ou histórico de alterações.
- Interface web.

## 6. Questões em aberto

Nenhuma bloqueia a aprovação desta spec; são pontos para o `/planejar`.

- **QA-1** O CLAUDE.md descreve `src/store` como persistência **in-memory**, o que é incompatível com RF-14 e RF-15. O plano deve escolher o mecanismo de persistência compartilhada e prever a atualização do CLAUDE.md.
- **QA-2** Com persistência compartilhada, servidor e CLI podem escrever ao mesmo tempo. O plano deve definir como evitar perda de escritas ou dados corrompidos, ou declarar explicitamente o uso concorrente como não suportado.
- **QA-3** O plano deve definir o comportamento quando os dados persistidos estiverem ilegíveis ou o armazenamento estiver indisponível, garantindo que isso não seja apresentado como lista vazia.
