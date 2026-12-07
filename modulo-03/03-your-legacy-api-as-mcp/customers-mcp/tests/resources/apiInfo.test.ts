import assert from "node:assert";
import { createTestClient } from "../helpers.ts";
import { describe, it, after, before } from "node:test";
import type { Client } from "@modelcontextprotocol/sdk/client";

describe("customer Resources", () => {
  let client: Client;

  before(async () => {
    client = await createTestClient();
  });

  after(async () => {
    await client.close();
  });

  it("should list the customers://api-info resources", async () => {
    const { resources } = await client.listResources();
    const info = resources.find((r) => r.uri === "customers://api-info");

    assert.ok(info, "customers://api-info should exists");

    assert.deepStrictEqual(
      info.description,
      "Describes the customers rest API that this MCP server wraps",
      "Description should be correct.",
    );
  });
});
