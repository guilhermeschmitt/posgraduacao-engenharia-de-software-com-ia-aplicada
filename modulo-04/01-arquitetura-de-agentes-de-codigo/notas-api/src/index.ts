import type { AddressInfo } from "node:net";
import { bootstrap } from "./bootstrap.js";
import { loadPort } from "./config.js";
import { InvalidInputError } from "./domain/errors.js";
import { createServer } from "./http/server.js";

const HOST = "127.0.0.1"; // Sem autenticação: a API não fica exposta na rede.

function fail(error: unknown): void {
  console.error(`erro: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = error instanceof InvalidInputError ? 2 : 3;
}

try {
  const port = loadPort(process.env);
  const app = bootstrap();
  const server = createServer(app.service);

  server.once("error", (error) => {
    app.close();
    fail(error);
  });
  server.listen(port, HOST, () => {
    const address = server.address() as AddressInfo;
    console.log(`notas-api em http://${HOST}:${address.port}`);
  });
} catch (error) {
  fail(error);
}
