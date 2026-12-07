import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerListCustomersTool } from "./tools/listCustomers.ts";
import { CustomerService } from "../application/customerService.ts";
import { registerApiInfoResource } from "./resources/apiInfo.ts";
import { registerCreateCustomersTool } from "./tools/createCustomer.ts";
import { registerGetCustomersTool } from "./tools/getCustomer.ts";
import { registerFindCustomerPrompt } from "./prompts/findCustomer.ts";
import { registerListCustomersPrompt } from "./prompts/listCustomers.ts";
import { registerCreateCustomerPrompt } from "./prompts/createCustomer.ts";
import { registerUpdateCustomerPrompt } from "./prompts/updateCustomer.ts";
import { registerDeleteCustomerPrompt } from "./prompts/deleteCustomer.ts";
import { registerUpdateCustomersTool } from "./tools/updateCustomer.ts";
import { registerDeleteCustomersTool } from "./tools/deleteCustomer.ts";

const BASE_URL = "http://localhost:9999/v1";
const service = new CustomerService(BASE_URL);

export const server = new McpServer({
  name: "@my-mcp/customers-mcp",
  version: "0.0.1",
});

registerListCustomersTool(server, service);
registerCreateCustomersTool(server, service);
registerUpdateCustomersTool(server, service);
registerGetCustomersTool(server, service);
registerDeleteCustomersTool(server, service);

registerApiInfoResource(server, BASE_URL);

registerFindCustomerPrompt(server);
registerListCustomersPrompt(server);
registerCreateCustomerPrompt(server);
registerUpdateCustomerPrompt(server);
registerDeleteCustomerPrompt(server);
