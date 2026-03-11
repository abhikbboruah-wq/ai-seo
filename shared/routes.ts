import { z } from 'zod';
import { upsertPageWithPromptSchema, batchUpsertSchema } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  optimization: {
    call: {
      method: 'POST' as const,
      path: '/api/optimize' as const,
      input: z.object({ domain: z.string().min(1) }),
      responses: {
        200: z.object({ success: z.boolean(), data: z.any().optional(), error: z.string().optional() }),
        500: errorSchemas.internal,
      },
    },
  },
  pages: {
    list: {
      method: 'GET' as const,
      path: '/api/pages' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/pages/:pageUrl' as const,
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
    upsert: {
      method: 'POST' as const,
      path: '/api/pages' as const,
      input: upsertPageWithPromptSchema,
      responses: {
        200: z.any(),
        400: errorSchemas.validation,
      },
    },
    batchUpsert: {
      method: 'POST' as const,
      path: '/api/pages/batch' as const,
      input: batchUpsertSchema,
      responses: {
        200: z.object({ inserted: z.number(), updated: z.number() }),
        400: errorSchemas.validation,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/pages/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  prompts: {
    list: {
      method: 'GET' as const,
      path: '/api/prompts' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/prompts/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
