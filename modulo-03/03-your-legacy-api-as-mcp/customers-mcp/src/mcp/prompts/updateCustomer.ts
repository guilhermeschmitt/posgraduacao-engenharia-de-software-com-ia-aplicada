import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CustomerUpdateSchema } from "../../domain/customer.ts";

export function registerUpdateCustomerPrompt(server: McpServer) {
  server.registerPrompt(
    "update_customer_prompt",
    {
      description:
        "Prompt to update the name and/or phone of an existing customer by _id",
      argsSchema: CustomerUpdateSchema.shape,
    },
    (customer) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Please update the customer using the update_customer tool. If name or phone are missing, first fetch the current data with the get_customer tool and keep the existing values.\nCustomer: ${JSON.stringify(customer)}`,
          },
        },
      ],
    }),
  );
}
