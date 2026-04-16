# Autonomous Agent SaaS Platform

## Overview

A full-stack, mobile-optimized SaaS platform for creating and managing autonomous AI agents. Users can create agents with goals, configure available tools, set iteration/budget limits, and watch agents execute tasks in real-time with live log streaming.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **AI**: OpenAI via Replit AI Integrations (no API key needed)
- **Frontend**: React + Vite, Tailwind CSS, shadcn/ui, wouter routing
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Architecture

### Frontend (`artifacts/agent-dashboard/`)
- Dark mode, mobile-first dashboard
- Pages: Dashboard, Agents list, New Agent, Agent Detail, Execution Logs
- Polls execution status every 2 seconds for live log updates
- All API calls via generated React Query hooks from `@workspace/api-client-react`

### Backend (`artifacts/api-server/`)
- Express 5 REST API
- Agent engine: autonomous loop with GPT-5-mini for planning + reflection
- Background execution: agents run asynchronously in Node.js, never blocking request thread
- Tools: web_search, analyze_data, summarize, generate_report (all AI-powered)
- Kill switch: executions can be stopped mid-run

### Database (`lib/db/`)
- `agents` — agent configurations and status
- `executions` — per-run execution records with status and final result
- `execution_logs` — step-by-step logs (plan, tool_call, tool_result, reflection, complete)

## Key Endpoints

- `GET /api/agents` — list all agents
- `POST /api/agents` — create agent
- `GET/PATCH/DELETE /api/agents/:id` — manage agent
- `POST /api/agents/:id/run` — start execution (async, returns immediately)
- `GET /api/agents/:id/executions` — execution history
- `GET /api/executions/:id` — execution status
- `GET /api/executions/:id/logs` — step-by-step logs
- `POST /api/executions/:id/stop` — kill running execution
- `GET /api/tools` — available tools
- `GET /api/dashboard/stats` — aggregate stats
- `GET /api/dashboard/recent-activity` — activity feed

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/agent-dashboard run dev` — run frontend

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `AI_INTEGRATIONS_OPENAI_API_KEY` — Replit AI Integrations key (auto-provisioned)
- `AI_INTEGRATIONS_OPENAI_BASE_URL` — Replit AI Integrations base URL (auto-provisioned)
- `SESSION_SECRET` — Express session secret
