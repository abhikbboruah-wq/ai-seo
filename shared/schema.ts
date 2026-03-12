import { pgTable, text, serial, real, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const pages = pgTable("pages", {
  id: serial("id").primaryKey(),
  pageUrl: text("page_url").notNull().unique(),
  title: text("title"),
  pageSummary: text("page_summary"),
  primaryTopics: text("primary_topics").array(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const prompts = pgTable("prompts", {
  id: serial("id").primaryKey(),
  pageUrl: text("page_url").notNull().references(() => pages.pageUrl, { onDelete: "cascade" }),
  promptId: text("prompt_id").notNull().unique(),
  topicString: text("topic_string"),
  model: text("model"),
  sourceModel: text("source_model"),
  prompt: text("prompt").notNull(),
  normalizedPrompt: text("normalized_prompt"),
  intent: text("intent"),
  journeyStage: text("journey_stage"),
  confidence: real("confidence"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const sites = pgTable("sites", {
  id: serial("id").primaryKey(),
  domain: text("domain").notNull().unique(),
  seedUrls: text("seed_urls").array().notNull().default([]),
  totalUrls: integer("total_urls").notNull().default(0),
  country: text("country"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const llmResults = pgTable("llm_results", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull(),
  prompt: text("prompt").notNull(),
  llm: text("llm").notNull(),
  modelName: text("model_name"),
  responseText: text("response_text"),
  annotations: jsonb("annotations"),
  fanOutQueries: text("fan_out_queries").array(),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertLlmResultSchema = createInsertSchema(llmResults).omit({ id: true, createdAt: true });
export type LlmResult = typeof llmResults.$inferSelect;
export type InsertLlmResult = z.infer<typeof insertLlmResultSchema>;

export const insertSiteSchema = createInsertSchema(sites).omit({ id: true, createdAt: true, updatedAt: true });
export type Site = typeof sites.$inferSelect;
export type InsertSite = z.infer<typeof insertSiteSchema>;

export const saveSeedUrlsSchema = z.object({
  seed_urls: z.array(z.string().url()).min(1, "At least one URL is required"),
});
export type SaveSeedUrls = z.infer<typeof saveSeedUrlsSchema>;

export const batchSaveSeedUrlsSchema = z.array(saveSeedUrlsSchema);
export type BatchSaveSeedUrls = z.infer<typeof batchSaveSeedUrlsSchema>;

export const pagesRelations = relations(pages, ({ many }) => ({
  prompts: many(prompts),
}));

export const promptsRelations = relations(prompts, ({ one }) => ({
  page: one(pages, {
    fields: [prompts.pageUrl],
    references: [pages.pageUrl],
  }),
}));

export const insertPageSchema = createInsertSchema(pages).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPromptSchema = createInsertSchema(prompts).omit({ id: true, createdAt: true });

export type Page = typeof pages.$inferSelect;
export type InsertPage = z.infer<typeof insertPageSchema>;
export type Prompt = typeof prompts.$inferSelect;
export type InsertPrompt = z.infer<typeof insertPromptSchema>;

export type PageWithPrompts = Page & { prompts: Prompt[] };

export const upsertPageWithPromptSchema = z.object({
  page_url: z.string().url(),
  title: z.string().optional(),
  page_summary: z.string().optional(),
  primary_topics: z.array(z.string()).optional(),
  prompt_id: z.string(),
  topic_string: z.string().optional(),
  model: z.string().optional(),
  source_model: z.string().optional(),
  prompt: z.string(),
  normalized_prompt: z.string().optional(),
  intent: z.string().optional(),
  journey_stage: z.string().optional(),
  confidence: z.number().optional(),
});

export type UpsertPageWithPrompt = z.infer<typeof upsertPageWithPromptSchema>;

export const batchUpsertSchema = z.array(upsertPageWithPromptSchema);
export type BatchUpsert = z.infer<typeof batchUpsertSchema>;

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
