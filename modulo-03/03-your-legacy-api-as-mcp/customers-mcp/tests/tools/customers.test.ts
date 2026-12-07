import assert from "node:assert";
import { createTestClient } from "../helpers.ts";
import { describe, it, after, before } from "node:test";
import type { CreatedCustomer, Customer } from "../../src/domain/customer.ts";
import type { Client } from "@modelcontextprotocol/sdk/client";

type CustomersResult = {
  structuredContent: {
    customers: Customer[];
  };
};

type CustomerResult = {
  structuredContent: {
    customer: Customer;
  };
};

type CreateCustomerResult = {
  structuredContent: CreatedCustomer;
};

describe("customer MCP Suite", () => {
  let client: Client;

  before(async () => {
    client = await createTestClient();
  });

  after(async () => {
    await client.close();
  });

  it("should list all customers", async () => {
    const result = (await client.callTool({
      name: "list_customers",
      arguments: {},
    })) as unknown as CustomersResult;

    assert.ok(
      Array.isArray(result.structuredContent.customers),
      "Should return an array of customers",
    );
  });

  it("should create a customer", async () => {
    const customer = {
      name: "Ana",
      phone: "48 999999999",
    };

    const result = (await client.callTool({
      name: "create_customer",
      arguments: customer,
    })) as unknown as CreateCustomerResult;

    assert.ok(result.structuredContent.id, "Should contain id");

    assert.deepStrictEqual(
      result.structuredContent.message,
      `user ${customer.name} created!`,
    );
  });

  it("should get a customer", async () => {
    const customer = {
      name: "Bruna",
      phone: "48 999999999",
    };

    await client.callTool({
      name: "create_customer",
      arguments: customer,
    });

    const result = (await client.callTool({
      name: "get_customer",
      arguments: {
        name: customer.name,
      },
    })) as unknown as CustomerResult;

    assert.ok(result.structuredContent.customer._id, "Should contain id");

    assert.deepStrictEqual(result.structuredContent.customer.name, customer.name);
  });
});
