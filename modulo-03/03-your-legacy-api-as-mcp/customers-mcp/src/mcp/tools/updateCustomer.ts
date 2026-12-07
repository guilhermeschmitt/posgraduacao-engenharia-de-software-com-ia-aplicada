import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CustomerService } from "../../application/customerService.ts";
import {
  CustomerMutationSchema,
  CustomerUpdateSchema,
} from "../../domain/customer.ts";

export function registerUpdateCustomersTool(
  server: McpServer,
  service: CustomerService,
) {
  server.registerTool(
    "update_customer",
    {
      description:
        "Update an existing customer by their _id. Both name and phone are required: to change only one, send the current value of the other (fetch it with get_customer)",
      inputSchema: CustomerUpdateSchema.shape,
      outputSchema: CustomerMutationSchema.shape,
    },
    async (customer) => {
      try {
        const result = await service.updateCustomer(customer);

        return {
          content: [{ type: "text", text: result.message ?? "" }],
          structuredContent: result,
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Failed to update a customer. Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    },
  );
}
