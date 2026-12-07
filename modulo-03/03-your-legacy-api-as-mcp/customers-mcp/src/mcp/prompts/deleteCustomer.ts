import z from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export function registerDeleteCustomerPrompt(server: McpServer) {
  server.registerPrompt(
    "delete_customer_prompt",
    {
      description: "Prompt to delete an existing customer by _id",
      argsSchema: {
        _id: z.string().describe("MongoDB ObjectID of the customer to delete"),
      },
    },
    ({ _id }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Please delete the customer with _id ${_id} using the delete_customer tool. Before deleting, show the customer's data using the get_customer tool.`,
          },
        },
      ],
    }),
  );
}
