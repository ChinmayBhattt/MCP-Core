# MCP-Core — Universal AI Integration Platform

MCP-Core is a production-oriented Universal AI Integration Platform built with **Next.js (App Router)**, **TypeScript**, **PostgreSQL / Supabase**, and the official **Model Context Protocol SDK (`@modelcontextprotocol/sdk`)**.

## Initial Integrations (v1.0)

- **AI Models & Coding Platforms**: Claude (Anthropic), Google Antigravity, ChatGPT / OpenAI, DeepSeek
- **Payments & Financial**: Razorpay, Stripe
- **Email Integrations**: Gmail (OAuth 2.0), Resend

## Core Integration Methods

1. **Copy AI Integration Prompt**: Dynamic, validated prompt generator tailored to framework (`Next.js`, `React`, `Node.js`, `FastAPI`, `Express.js`), language (`TypeScript`, `JavaScript`, `Python`), database, deployment target, and integration method.
2. **Manual Integration**: 12-section developer guides with prerequisites, environment variables, working code examples, testing procedures, and troubleshooting.
3. **Connect MCP Server**: Real `@modelcontextprotocol/sdk` servers supporting **Streamable HTTP** (`/api/mcp/[provider]`) and **stdio** (`npx tsx src/mcp/stdio-cli.ts --provider=<id>`), with Zod input validation and explicit approval gates for sensitive actions.
4. **SDK / API Integration & Live Verification**: Encrypted credential storage (AES-256-GCM) and real non-destructive connection testing per user, application, and environment.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Generate strong secrets for `MCP_CORE_ENCRYPTION_KEY` (`openssl rand -hex 32`) and `MCP_CORE_SESSION_SECRET`.
3. (Optional) Configure PostgreSQL / Supabase:
   Set `DATABASE_URL` in `.env.local` and apply `db/schema.sql`:
   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```
   If `DATABASE_URL` is omitted in local development, MCP-Core uses a local encrypted-credential store at `.mcp-core-data/store.json`.
4. Start the development server:
   ```bash
   npm run dev
   ```

## Running Tests & Verification

```bash
npm test
npm run lint
npm run build
```

## Deployment

Deploy to **Vercel**, **Docker**, or any **Node.js 18+** host with `DATABASE_URL` (PostgreSQL/Supabase), `MCP_CORE_ENCRYPTION_KEY`, `MCP_CORE_SESSION_SECRET`, and `NEXT_PUBLIC_APP_URL` configured as environment secrets.
