import assert from "node:assert";
import { createTestClient } from "../helpers.ts";
import { describe, it, after, before } from "node:test";
import type { CustomerMutation, Customer } from "../../src/domain/customer.ts";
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

type CustomerMutationResult = {
  structuredContent: CustomerMutation;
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
    })) as unknown as CustomerMutationResult;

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

    assert.deepStrictEqual(
      result.structuredContent.customer.name,
      customer.name,
    );
  });

  it("should update a customer", async () => {
    const customer = {
      name: "Carol",
      phone: "48 999999999",
    };

    const result = (await client.callTool({
      name: "create_customer",
      arguments: customer,
    })) as unknown as CustomerMutationResult;

    const updateCustomer = {
      _id: result.structuredContent.id,
      name: customer.name,
      phone: "48 111111111",
    };

    const updateResult = (await client.callTool({
      name: "update_customer",
      arguments: updateCustomer,
    })) as unknown as CustomerMutationResult;

    assert.ok(updateResult.structuredContent.message, "Should contain message");

    assert.deepStrictEqual(
      updateResult.structuredContent.id,
      result.structuredContent.id,
    );
  });

  it("should delete a customer", async () => {
    const customer = {
      name: "Daniela",
      phone: "48 999999999",
    };

    const result = (await client.callTool({
      name: "create_customer",
      arguments: customer,
    })) as unknown as CustomerMutationResult;

    const deletedResult = (await client.callTool({
      name: "delete_customer",
      arguments: {
        _id: result.structuredContent.id
      },
    })) as unknown as CustomerMutationResult;

    assert.deepStrictEqual(deletedResult.structuredContent.message,`User ${result.structuredContent.id} deleted!`, "Should show deleted message");

    assert.deepStrictEqual(
      deletedResult.structuredContent.id,
      result.structuredContent.id,
    );
  });
});
