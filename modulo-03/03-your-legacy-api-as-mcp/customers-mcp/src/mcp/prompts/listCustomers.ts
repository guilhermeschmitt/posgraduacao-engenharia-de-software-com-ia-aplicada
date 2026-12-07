import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export function registerListCustomersPrompt(server: McpServer) {
  server.registerPrompt(
    "list_customers_prompt",
    {
      description: "Prompt to list all registered customers",
    },
    () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: "Please list all registered customers using the list_customers tool and show their _id, name and phone.",
          },
        },
      ],
    }),
  );
}
