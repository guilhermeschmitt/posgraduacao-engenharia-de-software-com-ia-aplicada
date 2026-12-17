# notas-api

Projeto Node.js com TypeScript para uma API de notas.

> **Status:** esqueleto inicial. A configuração e as dependências estão prontas, mas ainda não há código em `src/`.

## Tecnologias

- [Node.js](https://nodejs.org/) com ES Modules (`"type": "module"`)
- [TypeScript](https://www.typescriptlang.org/) em modo `strict`
- [tsx](https://tsx.is/) para executar TypeScript sem build prévio
- [Zod](https://zod.dev/) para validação de dados
- [node:test](https://nodejs.org/api/test.html), o test runner nativo do Node.js

## Pré-requisitos

- Node.js 22 ou superior (o script de testes usa glob, disponível a partir do Node 21)
- npm

## Como inicializar

1. Entre na pasta do projeto:

   ```bash
   cd notas-api
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

## Como executar

| Comando | O que faz | Arquivos esperados |
| --- | --- | --- |
| `npm run dev` | Executa o ponto de entrada da aplicação | `src/index.ts` |
| `npm run cli` | Executa a interface de linha de comando | `src/cli.ts` |
| `npm test` | Roda os testes | `src/**/*.test.ts` |
| `npm run typecheck` | Verifica os tipos sem gerar arquivos | ao menos um `.ts` em `src/` |

Para passar argumentos à CLI, use `--` antes deles:

```bash
npm run cli -- <argumentos>
```

## Estrutura do projeto

```text
notas-api/
├── src/                # código-fonte e testes (a ser criada)
├── .gitignore
├── package.json        # scripts e dependências
├── package-lock.json
├── tsconfig.json       # configuração do TypeScript
└── README.md
```

## Convenções

- Todo o código-fonte fica em `src/` (`rootDir`); a saída de compilação vai para `dist/` (`outDir`).
- Testes usam o sufixo `.test.ts`.
- Por usar `moduleResolution: NodeNext`, imports relativos precisam da extensão `.js`, mesmo apontando para um arquivo `.ts`:

  ```ts
  import { criarNota } from "./notas.js";
  ```

- Arquivos `.env` e `.env.*` estão no `.gitignore`. Não versione credenciais.
