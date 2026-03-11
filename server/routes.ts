import type { Express } from "express";
import { createServer, type Server } from "http";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.post(api.optimization.call.path, async (req, res) => {
    try {
      const input = api.optimization.call.input.parse(req.body);
      
      const payload = [{ domain: input.domain }];
      
      const response = await fetch('https://n8n-dev.toolsforscale.com/webhook-test/ai-optimization', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      let responseData;
      try {
        responseData = await response.json();
      } catch (e) {
        responseData = await response.text();
      }

      if (!response.ok) {
        return res.status(500).json({
          success: false,
          error: `External API error: ${response.statusText}`,
          data: responseData
        });
      }

      return res.status(200).json({
        success: true,
        data: responseData
      });
      
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      return res.status(500).json({
        message: err instanceof Error ? err.message : 'Internal Server Error'
      });
    }
  });

  return httpServer;
}
