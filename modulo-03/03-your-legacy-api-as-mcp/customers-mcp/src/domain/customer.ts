import z from "zod";

export const CustomerSchema = z.object({
  _id: z.string().optional(),
  name: z.string(),
  phone: z.string(),
});

export type Customer = z.infer<typeof CustomerSchema>;

export const CustomerQuerySchema = z.object({
  _id: z.string().optional().describe("MongoDB ObjectID of the customer"),
  name: z.string().optional().describe("A customer full name"),
  phone: z.string().optional().describe("A customer phone number"),
});

export type CustomerQuery = z.infer<typeof CustomerQuerySchema>;

// The legacy API's PUT /customers/:id requires both name and phone
export const CustomerUpdateSchema = z.object({
  _id: z.string().describe("MongoDB ObjectID of the customer"),
  name: z.string().describe("A customer full name"),
  phone: z.string().describe("A customer phone number"),
})

export type CustomerUpdate = z.infer<typeof CustomerUpdateSchema>

export const CustomerMutationSchema = z.object({
  id: z.string().optional().describe("MongoDB ObjectID of the customer"),
  message: z.string().optional().describe("Confirmation message"),
  isError: z.boolean().optional().describe("Indicates if an error occurred")
})

export type CustomerMutation = z.infer<typeof CustomerMutationSchema>
