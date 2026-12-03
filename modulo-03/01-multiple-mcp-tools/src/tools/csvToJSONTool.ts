import { z } from "zod/v3";
import csvtojson from "csvtojson";
import { tool } from "@langchain/core/tools";

export function getCSVToJSONTool() {
  return tool(
    async ({ csvText }) => {
        const result = await csvtojson().fromString(csvText);
        console.log('[getCSVToJSONTool] conversion result finished', result.length, 'records');

        return JSON.stringify(result);
    },
    {
      name: "csv_to_json",
      description: "Convert CSV to JSON formart",
      schema: z.object({
        csvText: z
          .string()
          .describe("CSV data to be converted to JSON formart"),
      }),
    }
  );
}
