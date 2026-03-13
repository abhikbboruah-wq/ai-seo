import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { upsertPageWithPromptSchema, batchUpsertSchema, saveSeedUrlsSchema, batchSaveSeedUrlsSchema } from "@shared/schema";
import { z } from "zod";

// Track active generation loops so they can be cancelled
const activeGenerations = new Map<number, AbortController>();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Trigger external AI optimization webhook (also persists the domain first)
  app.post(api.optimization.call.path, async (req, res) => {
    try {
      const input = api.optimization.call.input.parse(req.body);

      // 1. Persist domain to sites table
      const site = await storage.registerDomain(input.domain);

      // 2. Fire webhook without awaiting — n8n can take minutes to complete
      const payload = [{ domain: input.domain }];
      fetch('https://n8n-dev.toolsforscale.com/webhook/ai-optimization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => { /* ignore webhook errors — they don't affect registration */ });

      // 3. Return immediately so the UI can proceed to the polling step
      return res.status(200).json({ success: true, site, webhook: { ok: true } });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  });

  // GET all pages (with their prompts)
  app.get(api.pages.list.path, async (_req, res) => {
    const allPages = await storage.getPages();
    res.json(allPages);
  });

  // GET a single page by URL (passed as ?url= query param)
  app.get('/api/pages/lookup', async (req, res) => {
    const pageUrl = req.query.url as string;
    if (!pageUrl) {
      return res.status(400).json({ message: 'url query param is required' });
    }
    const page = await storage.getPage(pageUrl);
    if (!page) {
      return res.status(404).json({ message: 'Page not found' });
    }
    res.json(page);
  });

  // POST upsert a single page + prompt record
  app.post(api.pages.upsert.path, async (req, res) => {
    try {
      const input = upsertPageWithPromptSchema.parse(req.body);
      const result = await storage.upsertPageWithPrompt(input);
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  });

  // POST batch upsert array of page+prompt records
  app.post(api.pages.batchUpsert.path, async (req, res) => {
    try {
      const input = batchUpsertSchema.parse(req.body);
      const result = await storage.batchUpsert(input);
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  });

  // DELETE a page by id
  app.delete('/api/pages/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    await storage.deletePage(id);
    res.status(204).send();
  });

  // GET all prompts
  app.get(api.prompts.list.path, async (_req, res) => {
    const allPrompts = await storage.getPrompts();
    res.json(allPrompts);
  });

  // DELETE a prompt by id
  app.delete('/api/prompts/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    await storage.deletePrompt(id);
    res.status(204).send();
  });

  // GET all sites
  app.get('/api/sites', async (_req, res) => {
    const allSites = await storage.getSites();
    res.json(allSites);
  });

  // GET a single site by id
  app.get('/api/sites/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    const site = await storage.getSite(id);
    if (!site) return res.status(404).json({ message: 'Site not found' });
    res.json(site);
  });

  // POST generate prompts for a site — fires each seed URL to the n8n webhook one by one
  app.post('/api/sites/:id/generate-prompts', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });

      const site = await storage.getSite(id);
      if (!site) return res.status(404).json({ message: 'Site not found' });

      const urls = Array.isArray(site.seedUrls) ? site.seedUrls : [];
      if (urls.length === 0) {
        return res.status(400).json({ message: 'No seed URLs found for this site' });
      }

      const WEBHOOK = 'https://n8n-dev.toolsforscale.com/webhook/auto-generate-prompt';

      // Cancel any existing run for this site before starting a new one
      activeGenerations.get(id)?.abort();
      const controller = new AbortController();
      activeGenerations.set(id, controller);

      // Respond immediately, then send each URL one by one in the background
      res.status(202).json({ success: true, total: urls.length, domain: site.domain });

      (async () => {
        let sent = 0;
        let saved = 0;
        for (const url of urls) {
          if (controller.signal.aborted) {
            console.log(`[generate-prompts] cancelled after ${sent}/${urls.length} for ${site.domain}`);
            break;
          }
          try {
            const r = await fetch(WEBHOOK, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url, domain: site.domain }),
              signal: controller.signal,
            });
            sent++;
            console.log(`[generate-prompts] ${r.status} (${sent}/${urls.length}) — ${url}`);

            if (r.ok) {
              const data = await r.json();
              // n8n returns an array of result objects
              const results: any[] = Array.isArray(data) ? data : [data];
              for (const result of results) {
                const candidates: any[] = Array.isArray(result.user_prompt_candidates) ? result.user_prompt_candidates : [];
                const records = candidates.map((c: any) => ({
                  page_url: url,
                  page_summary: result.page_summary ?? undefined,
                  primary_topics: Array.isArray(result.primary_topics) ? result.primary_topics : undefined,
                  prompt_id: `${url}::${c.prompt}`,
                  prompt: c.prompt,
                  topic_string: c.prompt_topic ?? undefined,
                  intent: c.intent ?? undefined,
                  journey_stage: c.journey_stage ?? undefined,
                  confidence: typeof c.confidence === 'number' ? c.confidence : undefined,
                }));
                if (records.length > 0) {
                  const { inserted, updated } = await storage.batchUpsert(records);
                  saved += inserted + updated;
                  console.log(`[generate-prompts] saved ${inserted + updated} prompts for ${url}`);
                }
              }
            }
          } catch (err: any) {
            if (err.name === 'AbortError') {
              console.log(`[generate-prompts] cancelled after ${sent}/${urls.length} for ${site.domain}`);
              break;
            }
            console.error(`[generate-prompts] failed — ${url}:`, err.message);
          }
        }
        activeGenerations.delete(id);
        console.log(`[generate-prompts] done — ${sent}/${urls.length} URLs, ${saved} prompts saved for ${site.domain}`);
      })();

    } catch (err) {
      console.error('[generate-prompts] error:', err);
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal server error' });
    }
  });

  // POST run a single prompt against AI models
  app.post('/api/sites/:id/run-prompt', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    try {
      const site = await storage.getSite(id);
      if (!site) return res.status(404).json({ message: 'Site not found' });
      const { prompt, intent, journey_stage, topic } = req.body;
      if (!prompt) return res.status(400).json({ message: 'prompt is required' });
      const payload = { prompt, intent, journey_stage, topic, domain: site.domain };
      const response = await fetch('https://n8n-dev.toolsforscale.com/webhook/run-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal server error' });
    }
  });

  // POST run all prompts for a topic (bulk, background)
  app.post('/api/sites/:id/run-topic', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    try {
      const site = await storage.getSite(id);
      if (!site) return res.status(404).json({ message: 'Site not found' });
      const { topic, prompts } = req.body;
      if (!topic || !Array.isArray(prompts) || prompts.length === 0) {
        return res.status(400).json({ message: 'topic and prompts[] are required' });
      }
      res.status(202).json({ success: true, total: prompts.length });
      (async () => {
        console.log(`[run-topic] starting ${prompts.length} prompts for topic "${topic}" on ${site.domain}`);
        for (let i = 0; i < prompts.length; i++) {
          const p = prompts[i];
          try {
            const payload = { prompt: p.prompt, intent: p.intent, journey_stage: p.journeyStage, topic, domain: site.domain };
            const response = await fetch('https://n8n-dev.toolsforscale.com/webhook/run-prompt', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            console.log(`[run-topic] ${response.status} (${i + 1}/${prompts.length}) — ${p.prompt.slice(0, 60)}`);
          } catch (err: any) {
            console.error(`[run-topic] failed (${i + 1}/${prompts.length}):`, err.message);
          }
        }
        console.log(`[run-topic] done — ${prompts.length} prompts for "${topic}"`);
      })();
    } catch (err) {
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal server error' });
    }
  });

  // DELETE cancel an active generation loop for a site
  app.delete('/api/sites/:id/generate-prompts', (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    const controller = activeGenerations.get(id);
    if (controller) {
      controller.abort();
      activeGenerations.delete(id);
      console.log(`[generate-prompts] cancelled by user for site ${id}`);
      return res.status(200).json({ success: true, message: 'Generation cancelled' });
    }
    return res.status(200).json({ success: true, message: 'No active generation' });
  });

  // POST save seed URLs — accepts either a single object or an array
  // Body: { "seed_urls": ["https://..."] }  OR  [{ "seed_urls": [...] }, ...]
  app.post('/api/sites', async (req, res) => {
    try {
      if (Array.isArray(req.body)) {
        const input = batchSaveSeedUrlsSchema.parse(req.body);
        const result = await storage.batchSaveSeedUrls(input);
        return res.status(200).json({ success: true, ...result });
      }
      const input = saveSeedUrlsSchema.parse(req.body);
      const site = await storage.saveSeedUrls(input);
      res.status(200).json({ success: true, site });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  });

  // POST batch save seed URLs for multiple domains
  // Body: [{ "seed_urls": ["https://..."] }, ...]
  app.post('/api/sites/batch', async (req, res) => {
    try {
      const input = batchSaveSeedUrlsSchema.parse(req.body);
      const result = await storage.batchSaveSeedUrls(input);
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal Server Error' });
    }
  });

  // PATCH site settings (country, etc.)
  app.patch('/api/sites/:id/settings', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    const { country } = req.body;
    const site = await storage.updateSiteSettings(id, { country });
    res.json(site);
  });

  // POST receive LLM results from n8n callback
  app.post('/api/llm-results', async (req, res) => {
    try {
      const body = req.body;
      if (!body || (Array.isArray(body) && body.length === 0)) {
        return res.status(400).json({ message: 'Empty body' });
      }

      const items = Array.isArray(body) ? body : [body];
      const saved: any[] = [];

      for (const item of items) {
        let jobId = item.job_id ?? item.jobId ?? '';
        let llm = item.llm ?? '';
        let prompt = item.prompt ?? item.user_prompt ?? '';
        let responseText = item.response_text ?? '';
        let annotations: any[] = item.annotations ?? [];
        let fanOutQueries: string[] = item.fan_out_queries ?? [];
        let modelName = item.model_name ?? '';
        let inputTokens = item.input_tokens ?? 0;
        let outputTokens = item.output_tokens ?? 0;

        if (item.tasks && Array.isArray(item.tasks) && item.tasks.length > 0) {
          const task = item.tasks[0];
          if (task?.data?.user_prompt && !prompt) {
            prompt = task.data.user_prompt;
          }
          const result = task?.result?.[0];
          if (result) {
            modelName = modelName || result.model_name || '';
            inputTokens = inputTokens || result.input_tokens || 0;
            outputTokens = outputTokens || result.output_tokens || 0;
            fanOutQueries = fanOutQueries.length > 0 ? fanOutQueries : (result.fan_out_queries ?? []);
            // Claude (and others) may spread text+annotations across multiple items/sections
            if (!responseText && annotations.length === 0) {
              const allSections = (result.items ?? []).flatMap((it: any) => it.sections ?? []);
              responseText = allSections.map((s: any) => s.text ?? '').join('');
              annotations = allSections.flatMap((s: any) => Array.isArray(s.annotations) ? s.annotations : []);
            }
          }
        }

        if (!jobId || !llm || !prompt) {
          console.warn('[llm-results] skipping item missing job_id/llm/prompt:', JSON.stringify(item).slice(0, 200));
          continue;
        }

        const record = await storage.saveLlmResult({
          jobId,
          prompt,
          llm,
          modelName: modelName || null,
          responseText: responseText || null,
          annotations: annotations.length > 0 ? annotations : null,
          fanOutQueries: fanOutQueries.length > 0 ? fanOutQueries : null,
          inputTokens: inputTokens || null,
          outputTokens: outputTokens || null,
        });
        saved.push(record);
        console.log(`[llm-results] saved result for job=${jobId} llm=${llm} prompt="${prompt.slice(0, 60)}"`);
      }

      return res.status(200).json({ success: true, saved: saved.length });
    } catch (err) {
      console.error('[llm-results] error:', err);
      return res.status(500).json({ message: err instanceof Error ? err.message : 'Internal server error' });
    }
  });

  // GET LLM results by job_id (polling endpoint)
  app.get('/api/llm-results', async (req, res) => {
    const jobId = req.query.job_id as string;
    if (!jobId) return res.status(400).json({ message: 'job_id query param is required' });
    const results = await storage.getLlmResultsByJobId(jobId);
    res.json(results);
  });

  // POST LLM results by prompt texts (hydration endpoint)
  app.post('/api/llm-results/by-prompts', async (req, res) => {
    const schema = z.object({ prompts: z.array(z.string().min(1)).min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'prompts[] body param is required (non-empty string array)' });
    }
    const results = await storage.getLlmResultsByPrompts(parsed.data.prompts);
    res.json(results);
  });

  // DELETE a site by id
  app.delete('/api/sites/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    await storage.deleteSite(id);
    res.status(204).send();
  });

  return httpServer;
}
