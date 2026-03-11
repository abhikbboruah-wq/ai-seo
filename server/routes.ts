import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { upsertPageWithPromptSchema, batchUpsertSchema, saveSeedUrlsSchema, batchSaveSeedUrlsSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Trigger external AI optimization webhook (also persists the domain first)
  app.post(api.optimization.call.path, async (req, res) => {
    try {
      const input = api.optimization.call.input.parse(req.body);

      // 1. Persist domain to sites table before calling webhook
      const site = await storage.registerDomain(input.domain);

      // 2. Call n8n webhook
      const payload = [{ domain: input.domain }];
      const response = await fetch('https://n8n-dev.toolsforscale.com/webhook-test/ai-optimization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let responseData: any;
      try {
        responseData = await response.json();
      } catch {
        responseData = await response.text();
      }

      return res.status(200).json({
        success: true,
        site,
        webhook: {
          ok: response.ok,
          status: response.status,
          data: responseData,
        },
      });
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

  // DELETE a site by id
  app.delete('/api/sites/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: 'Invalid id' });
    await storage.deleteSite(id);
    res.status(204).send();
  });

  return httpServer;
}
