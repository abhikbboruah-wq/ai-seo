import { db } from "./db";
import {
  pages, prompts, sites, llmResults,
  type Page, type Prompt, type PageWithPrompts, type UpsertPageWithPrompt,
  type Site, type SaveSeedUrls, type LlmResult, type InsertLlmResult,
} from "@shared/schema";
import { eq, inArray } from "drizzle-orm";

export interface IStorage {
  getPages(): Promise<PageWithPrompts[]>;
  getPage(pageUrl: string): Promise<PageWithPrompts | undefined>;
  upsertPageWithPrompt(data: UpsertPageWithPrompt): Promise<{ page: Page; prompt: Prompt }>;
  batchUpsert(records: UpsertPageWithPrompt[]): Promise<{ inserted: number; updated: number }>;
  deletePage(id: number): Promise<void>;
  getPrompts(): Promise<Prompt[]>;
  deletePrompt(id: number): Promise<void>;
  getSites(): Promise<Site[]>;
  getSite(id: number): Promise<Site | undefined>;
  registerDomain(domain: string): Promise<Site>;
  saveSeedUrls(data: SaveSeedUrls): Promise<Site>;
  batchSaveSeedUrls(records: SaveSeedUrls[]): Promise<{ saved: number; domains: string[] }>;
  updateSiteSettings(id: number, settings: { country?: string }): Promise<Site>;
  deleteSite(id: number): Promise<void>;
  saveLlmResult(data: InsertLlmResult): Promise<LlmResult>;
  getLlmResultsByJobId(jobId: string): Promise<LlmResult[]>;
  getLlmResultsByPrompts(prompts: string[]): Promise<LlmResult[]>;
}

export class DatabaseStorage implements IStorage {
  async getPages(): Promise<PageWithPrompts[]> {
    const result = await db.query.pages.findMany({
      with: { prompts: true },
      orderBy: (pages, { desc }) => [desc(pages.createdAt)],
    });
    return result as PageWithPrompts[];
  }

  async getPage(pageUrl: string): Promise<PageWithPrompts | undefined> {
    const decoded = decodeURIComponent(pageUrl);
    const result = await db.query.pages.findFirst({
      where: eq(pages.pageUrl, decoded),
      with: { prompts: true },
    });
    return result as PageWithPrompts | undefined;
  }

  async upsertPageWithPrompt(data: UpsertPageWithPrompt): Promise<{ page: Page; prompt: Prompt }> {
    const [page] = await db
      .insert(pages)
      .values({
        pageUrl: data.page_url,
        title: data.title,
        pageSummary: data.page_summary,
        primaryTopics: data.primary_topics,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: pages.pageUrl,
        set: {
          title: data.title,
          pageSummary: data.page_summary,
          primaryTopics: data.primary_topics,
          updatedAt: new Date(),
        },
      })
      .returning();

    const [prompt] = await db
      .insert(prompts)
      .values({
        pageUrl: data.page_url,
        promptId: data.prompt_id,
        topicString: data.topic_string,
        model: data.model,
        sourceModel: data.source_model,
        prompt: data.prompt,
        normalizedPrompt: data.normalized_prompt,
        intent: data.intent,
        journeyStage: data.journey_stage,
        confidence: data.confidence,
      })
      .onConflictDoUpdate({
        target: prompts.promptId,
        set: {
          topicString: data.topic_string,
          model: data.model,
          sourceModel: data.source_model,
          prompt: data.prompt,
          normalizedPrompt: data.normalized_prompt,
          intent: data.intent,
          journeyStage: data.journey_stage,
          confidence: data.confidence,
        },
      })
      .returning();

    return { page, prompt };
  }

  async batchUpsert(records: UpsertPageWithPrompt[]): Promise<{ inserted: number; updated: number }> {
    let inserted = 0;
    let updated = 0;
    for (const record of records) {
      const existing = await db.query.prompts.findFirst({
        where: eq(prompts.promptId, record.prompt_id),
      });
      await this.upsertPageWithPrompt(record);
      if (existing) updated++;
      else inserted++;
    }
    return { inserted, updated };
  }

  async deletePage(id: number): Promise<void> {
    await db.delete(pages).where(eq(pages.id, id));
  }

  async getPrompts(): Promise<Prompt[]> {
    return await db.select().from(prompts).orderBy(prompts.createdAt);
  }

  async deletePrompt(id: number): Promise<void> {
    await db.delete(prompts).where(eq(prompts.id, id));
  }

  async getSites(): Promise<Site[]> {
    return await db.select().from(sites).orderBy(sites.createdAt);
  }

  async getSite(id: number): Promise<Site | undefined> {
    const [site] = await db.select().from(sites).where(eq(sites.id, id));
    return site;
  }

  async registerDomain(domain: string): Promise<Site> {
    const [site] = await db
      .insert(sites)
      .values({
        domain,
        seedUrls: [],
        totalUrls: 0,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: sites.domain,
        set: { updatedAt: new Date() },
      })
      .returning();
    return site;
  }

  async saveSeedUrls(data: SaveSeedUrls): Promise<Site> {
    const domain = new URL(data.seed_urls[0]).hostname;
    const [site] = await db
      .insert(sites)
      .values({
        domain,
        seedUrls: data.seed_urls,
        totalUrls: data.seed_urls.length,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: sites.domain,
        set: {
          seedUrls: data.seed_urls,
          totalUrls: data.seed_urls.length,
          updatedAt: new Date(),
        },
      })
      .returning();
    return site;
  }

  async batchSaveSeedUrls(records: SaveSeedUrls[]): Promise<{ saved: number; domains: string[] }> {
    const domains: string[] = [];
    for (const record of records) {
      const site = await this.saveSeedUrls(record);
      domains.push(site.domain);
    }
    return { saved: domains.length, domains };
  }

  async updateSiteSettings(id: number, settings: { country?: string }): Promise<Site> {
    const [site] = await db
      .update(sites)
      .set({ ...settings, updatedAt: new Date() })
      .where(eq(sites.id, id))
      .returning();
    return site;
  }

  async deleteSite(id: number): Promise<void> {
    await db.delete(sites).where(eq(sites.id, id));
  }

  async saveLlmResult(data: InsertLlmResult): Promise<LlmResult> {
    const [result] = await db.insert(llmResults).values(data).returning();
    return result;
  }

  async getLlmResultsByJobId(jobId: string): Promise<LlmResult[]> {
    return await db.select().from(llmResults).where(eq(llmResults.jobId, jobId));
  }

  async getLlmResultsByPrompts(promptTexts: string[]): Promise<LlmResult[]> {
    if (promptTexts.length === 0) return [];
    return await db.select().from(llmResults).where(inArray(llmResults.prompt, promptTexts));
  }
}

export const storage = new DatabaseStorage();
