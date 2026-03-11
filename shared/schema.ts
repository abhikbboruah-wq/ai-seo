import { z } from "zod";

export const optimizeRequestSchema = z.object({
  domain: z.string().min(1, "Domain is required").default("worldfitness.com.au"),
});

export type OptimizeRequest = z.infer<typeof optimizeRequestSchema>;

export const optimizeResponseSchema = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  error: z.string().optional(),
});

export type OptimizeResponse = z.infer<typeof optimizeResponseSchema>;
