import z from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export function registerCreateCustomerPrompt(server: McpServer) {
  server.registerPrompt(
    "create_customer_prompt",
    {
      description: "Prompt to create a new customer with a name and a phone",
      argsSchema: {
        name: z.string().describe("A customer full name"),
        phone: z.string().describe("A customer phone number"),
      },
    },
    (customer) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Please create a new customer using the create_customer tool.\nCustomer: ${JSON.stringify(customer)}`,
          },
        },
      ],
    }),
  );
}
