import { db } from "./db";
import { pages, prompts, type Page, type Prompt, type PageWithPrompts, type UpsertPageWithPrompt } from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getPages(): Promise<PageWithPrompts[]>;
  getPage(pageUrl: string): Promise<PageWithPrompts | undefined>;
  upsertPageWithPrompt(data: UpsertPageWithPrompt): Promise<{ page: Page; prompt: Prompt }>;
  batchUpsert(records: UpsertPageWithPrompt[]): Promise<{ inserted: number; updated: number }>;
  deletePage(id: number): Promise<void>;
  getPrompts(): Promise<Prompt[]>;
  deletePrompt(id: number): Promise<void>;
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

      if (existing) {
        updated++;
      } else {
        inserted++;
      }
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
}

export const storage = new DatabaseStorage();
