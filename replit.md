# AI Optimization Platform

## Overview

This is an **AI Optimization Platform** — a tool for tracking how websites appear in AI-generated responses (ChatGPT, Claude, Gemini, Perplexity). Users register a domain, which triggers a background webhook to an n8n automation workflow. That workflow crawls the site, analyzes pages, and generates candidate "prompts" (search queries) that an AI might use to find the site. The app then allows users to run those prompts against multiple LLMs and see how their site is cited.

**Core flows:**
1. Register a domain → fires n8n webhook → n8n crawls and analyzes pages → results flow back via API
2. View pages and their associated AI prompts in the Data view
3. Run prompts against AI models from the Site Detail view and see LLM responses
4. API Tester page for manual testing of backend endpoints

---

## User Preferences

Preferred communication style: Simple, everyday language.

---

## System Architecture

### Full-Stack Structure
- **Monorepo** with three main areas: `client/` (React frontend), `server/` (Express backend), `shared/` (shared types/schema/routes)
- TypeScript throughout; ESM modules (`"type": "module"` in package.json)
- Dev: Vite dev server proxied through Express (`server/vite.ts`); Prod: Vite builds static files, Express serves them from `dist/public`

### Frontend
- **React 18** with **Wouter** for client-side routing (lightweight, no React Router)
- **TanStack Query (React Query v5)** for all server state — fetching, caching, mutations
- **shadcn/ui** component library (New York style) built on **Radix UI** primitives
- **Tailwind CSS** with CSS variables for theming (light mode defined in `index.css`)
- **Framer Motion** for animations
- **React Hook Form** + **Zod** for form validation
- **Geist** font family (sans + mono)
- Route structure:
  - `/` — Home: domain registration with step-by-step status UI and polling
  - `/sites/:id` — Site Detail: pages, prompts, run LLM queries, settings
  - `/data` — DataView: all pages/prompts in a sortable table
  - `/test` — ApiTester: manual JSON endpoint tester
- State persistence: `localStorage` used to survive page refresh during the registration polling flow (`STORAGE_KEY = "site_registration_state"`)
- Sidebar polls `/api/sites` every 5 seconds to show live registration progress

### Backend
- **Express 5** HTTP server
- **`server/routes.ts`** registers all API endpoints; **`server/storage.ts`** contains the `DatabaseStorage` class implementing the `IStorage` interface
- `server/storage.ts` / `server/db.ts` are the only places that touch the database
- Routes fire-and-forget the n8n webhook (non-blocking): if the webhook fails, the site is still registered
- Active generation loops tracked with `AbortController` in a `Map` so they can be cancelled
- Build: custom `script/build.ts` bundles server with esbuild (allowlisted deps bundled; rest externalized), client with Vite

### Shared Layer (`shared/`)
- **`shared/schema.ts`**: Drizzle ORM table definitions + Zod schemas (source of truth for types shared between client and server)
- **`shared/routes.ts`**: typed API route definitions with Zod input/response schemas — both frontend and backend import from here to stay in sync

### Database
- **PostgreSQL** via `drizzle-orm/node-postgres` and the `pg` Pool
- **Drizzle ORM** for queries (type-safe, no code generation needed at runtime)
- Schema tables:
  - `pages` — crawled page URLs with summaries and topics
  - `prompts` — AI-generated candidate prompts linked to pages
  - `sites` — registered domains with seed URLs, country setting, and URL count
  - `llm_results` — stored responses from LLM runs (prompt, model, response text, annotations, tokens)
- Migrations managed with `drizzle-kit` (`db:push` script); config in `drizzle.config.ts`
- `DATABASE_URL` environment variable required

---

## External Dependencies

### n8n Automation (Self-Hosted)
- **Endpoint**: `https://n8n-dev.toolsforscale.com/webhook/ai-optimization`
- Triggered via HTTP POST when a domain is registered
- n8n handles: site crawling, page analysis, prompt generation, and pushing results back to this app's API
- The app does NOT await the webhook — it fires and returns immediately, then the UI polls for completion

### DataForSEO API
- Used in the n8n workflow (evidenced by `attached_assets`) for LLM response retrieval (`v3/ai_optimization/chat_gpt/llm_responses/live`)
- Supports querying ChatGPT, Claude, Gemini with web search enabled
- Not called directly from this app's backend — called from n8n

### AI Model Icons
- `react-icons/si` used for brand icons: `SiAnthropic`, `SiGooglegemini`, `SiOpenai`, `SiPerplexity`

### Replit-Specific Plugins (Dev Only)
- `@replit/vite-plugin-runtime-error-modal` — always active in dev
- `@replit/vite-plugin-cartographer` and `@replit/vite-plugin-dev-banner` — active only when running inside Replit (`REPL_ID` env var present)

### Key npm Dependencies
| Package | Purpose |
|---|---|
| `drizzle-orm` + `pg` | Database ORM + PostgreSQL driver |
| `drizzle-zod` | Auto-generate Zod schemas from Drizzle tables |
| `express` v5 | Backend HTTP server |
| `@tanstack/react-query` | Client-side data fetching and caching |
| `wouter` | Lightweight client-side router |
| `framer-motion` | UI animations |
| `react-hook-form` + `zod` | Form state + validation |
| `shadcn/ui` (Radix UI) | Accessible UI component primitives |
| `tailwind-merge` + `clsx` | Conditional Tailwind class merging |
| `lucide-react` | Icon set |
| `nanoid` | Unique ID generation |
| `connect-pg-simple` | PostgreSQL-backed session storage (available but sessions may not be fully implemented) |