import { describe, it, after, before } from "node:test";
import assert from "node:assert";
import { createTestClient } from "../helpers.ts";
import { Client } from "@modelcontextprotocol/sdk/client";

describe("Customer Prompts", async () => {
  let client: Client;

  before(async () => {
    client = await createTestClient();
  });

  after(async () => {
    await client.close();
  });

  it("should return the find_customer_prompt", async () => {
    const result = await client.getPrompt({
      name: "find_customer_prompt",
      arguments: { name: "John" },
    });

    const text = result.messages[0].content;

    assert.ok(
      "text" in text && text.text.includes("get_customer"),
      "Prompt should reference the get_customer tool",
    );
    
    assert.ok(
      "text" in text && text.text.includes("John"),
      "Prompt should include the query",
    );
  });

  function getText(result: Awaited<ReturnType<Client["getPrompt"]>>) {
    const content = result.messages[0].content;
    return "text" in content ? content.text : "";
  }

  it("should list all registered prompts", async () => {
    const { prompts } = await client.listPrompts();
    const names = prompts.map((p) => p.name).sort();

    assert.deepStrictEqual(names, [
      "create_customer_prompt",
      "delete_customer_prompt",
      "find_customer_prompt",
      "list_customers_prompt",
      "update_customer_prompt",
    ]);
  });

  it("should return the list_customers_prompt", async () => {
    const result = await client.getPrompt({ name: "list_customers_prompt" });

    assert.ok(getText(result).includes("list_customers"));
  });

  it("should return the create_customer_prompt", async () => {
    const result = await client.getPrompt({
      name: "create_customer_prompt",
      arguments: { name: "John", phone: "48 999999999" },
    });
    const text = getText(result);

    assert.ok(text.includes("create_customer"));
    assert.ok(text.includes("John") && text.includes("48 999999999"));
  });

  it("should return the update_customer_prompt", async () => {
    const result = await client.getPrompt({
      name: "update_customer_prompt",
      arguments: { _id: "abc123", phone: "48 111111111" },
    });
    const text = getText(result);

    assert.ok(text.includes("update_customer"));
    assert.ok(text.includes("abc123") && text.includes("48 111111111"));
  });

  it("should return the delete_customer_prompt", async () => {
    const result = await client.getPrompt({
      name: "delete_customer_prompt",
      arguments: { _id: "abc123" },
    });
    const text = getText(result);

    assert.ok(text.includes("delete_customer"));
    assert.ok(text.includes("abc123"));
  });
});
