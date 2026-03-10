# CLAUDE.md

## Project Overview

Cyte Credit Paper Assessment Agent — Angular 19 + Express full-stack app for generating SARB Financial Condition Assessment Reports. Uses Google Gemini LLMs to analyse uploaded financial data (Excel ratios + PDF AFS) and produce formal HTML reports.

## Commands

### Development (two terminals)

```bash
# Backend — Express with ts-node-dev hot reload
cd backend && npm run dev

# Frontend — Angular dev server (proxies /api → localhost:8000)
cd frontend && ng serve
```

### Production

```bash
npm run build:frontend && npm run build:backend && npm start
```

### Frontend lint

```bash
cd frontend && ng lint
```

## Architecture

### Backend (`backend/`)

Express + TypeScript app in `backend/src/index.ts`. TypeORM 0.2.x with MSSQL.

- **Entities**: Assessment, PromptSet, Prompt, PromptVersion, Example, ExampleFile, Report
- **Routes**: assessment, pipeline, prompts, promptSets, examples, reports, settings, health
- **Services**: assessmentService, storageService (Azure Blob), logManager (SSE), promptService
- **Core**: geminiClient, parser (LlamaParse), reportGenerator, reportSections (cheerio), auditor, comparator, converter, businessDesc, promptBuilder

All API routes under `/api/`. SPA fallback serves Angular `index.html` for non-API 404s.

### Frontend (`frontend/`)

Angular 19 standalone components + NgRx state management.

- **Store**: assessment feature (phases, sections, AI proposals) + prompt feature
- **Services**: ApiService (HttpClient), SseService (EventSource→Observable), UploadService
- **Features**: Dashboard, QuickAssessment, Pipeline, PromptEditor, Examples, VersionHistory, Reports, Settings
- **Shared**: AppLayout, Sidebar, FileUploader, ReportPreview, SectionEditor (Syncfusion), LogStream, etc.
- **Styling**: Anchorpoint design system (Source Sans Pro, Material M2, CSS custom properties)

### Core Processing (TypeScript rewrites from Python)

| Module | Function |
|---|---|
| `parser.ts` | LlamaParse: Excel/PDF → Markdown |
| `geminiClient.ts` | @google/genai wrapper (upload/generate/cleanup) |
| `reportGenerator.ts` | Few-shot + prompt → Gemini → HTML report |
| `reportSections.ts` | Cheerio HTML section parsing/editing/reassembly |
| `auditor.ts` | LLM audit review (8 categories) |
| `comparator.ts` | Human vs LLM report comparison |
| `converter.ts` | HTML → JSON |
| `businessDesc.ts` | Web scrape + Gemini → company description |
| `promptBuilder.ts` | Assemble prompt text from DB sections |

## Environment Variables

See `.env.example` — MSSQL, Azure Storage, Google/LlamaParse/Firecrawl API keys.

## Key Patterns

- TypeORM 0.2.x entities with `simple-json` for MSSQL JSON columns
- Azure Blob Storage for file persistence (3 containers)
- SSE streaming via Node.js EventEmitter per task
- Anchorpoint styling: CSS custom properties, sharp corners, Source Sans Pro, green actions
- NgRx store for assessment workflow state
