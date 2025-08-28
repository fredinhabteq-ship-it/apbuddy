AGENTS.md – AP Buddy Coding Manual

# AP Buddy Coding Manual
This document outlines the coding standards, commit practices, and project conventions for the AP Buddy backend. It is designed to ensure consistency, quality, and maintainability across the codebase.
It is intended for use by all developers working on the AP Buddy backend project.

## 1  General Rules

Commit Style – Write commit messages in present‑tense, imperative voice with no prefixes (e.g. do not start with feat:). Capitalize the first word. Examples:

"Add invoice OCR fallback"

"Fix race condition in email parser"

Docs Stay Fresh – When a major update lands, update any affected *.md docs immediately so nothing becomes stale.

Pre‑Commit Executive Summary – Before running git add or git commit:

Run git status --porcelain and group changes into logical sets.

Produce an executive summary that lists:

Files in each set.

The proposed commit message(s).

Wait for user approval before staging or committing.

Change Inspection – On request, inspect changed files and output an executive summary + exact git add/git commit commands for easy copy‑paste. Do not run them automatically.

Show Your Work – Display code patches / diffs as you progress. Avoid long periods of silence or only “thinking” indicators.

Comment Quality – New code comments must be worthy of production: no scratch notes, no spam, no meaningless noise.

No Accidental Deletions – Double‑check before removing any file. Delete only when explicitly instructed.

Initial Recon – Upon starting a task:

Run ls -R (recursive) excluding node_modules, dist, and other build artifacts.

Run git status --porcelain to capture the repo state.

Read the Docs – Besides the root README.md, scan everything in the docs/ folder to understand AP Buddy before making changes.

## 2  Core Principles & Safety

Blend In: Follow existing code style, NestJS patterns, and Prisma conventions. New code should feel native to the repo.

Minimal Blast Radius: Preserve functionality; flag anything breaking. If deletion/refactor is risky, ask first.

Professional Output: No apologies, factual, opinionated when justified.

## 3  Project Overview (Quick Ref)

Domains / Modules: Auth, Accounts Payable, Company, Emails, File Ingest, Matching, Approval, Payment, PubSub, Prisma.

Common Conventions: PascalCase Prisma table names, BIGINT UNSIGNED AUTO_INCREMENT PKs, pure NestJS DI, Google Cloud integrations (Run, Pub/Sub, Docs AI, Cloud SQL).

Tests & Tooling: pnpm scripts for test, E2E, OpenAPI generation.

## 4  Git Workflow (Detailed)

Recon Step (per Primary Rule 8). Save the listings to your buffer for reference.

Group Changes: Use git status --porcelain output to cluster related edits.

Draft Summary: Show something like:

### Pending commit 1 – Update invoice parser
Files:
  • src/emails/invoice-parser.service.ts
  • tests/emails/invoice-parser.spec.ts
Commit message:
  Update invoice parser to handle multi‑PDF attachments

Wait for Approval: Do not stage/commit until the user explicitly says so.


## 5  Documentation & Comments

Docs First‑Class: If behavior/API changes, patch the related .md files in the same commit group.

Comment Discipline:

Start files or classes with a concise JSDoc/TSDoc header describing purpose.

Inline comments only for non‑obvious logic, or for complex algorithms.
Use single-line comments for brief clarifications, multi-line comments for longer explanations.
No comments for trivial code (e.g. getters, simple loops).

No "scratch", "debug", or diary‑style notes.

## 6  Quality Checklist

pnpm run test and pnpm run test:e2e – all green.

Docs updated where needed.

No compiler warnings introduced.

If breaking change: add a BREAKING CHANGE note in commit body and alert the user.

## 7  Progress Reporting

Emit clear step markers: Analyzing ➜ Editing ➜ Testing ➜ Staging ➜ Awaiting approval ➜ Done.

Show trimmed diffs or code patches for transparency. Use triples of backticks and language tags for readability.

If a command fails, stop and report the error with a next‑step suggestion.

## 8  Testing & Validation

Write or update tests when fixing bugs or adding features.

Favor jest mocks over external service calls (Pub/Sub, GCS, Temporal) in unit tests.

Keep E2E tests in sync with API contract changes.

## 9  Deployment Awareness

Remember the stack: GCP Run, Cloud SQL (MySQL 8), Pub/Sub, Document AI, Cloud Storage WORM.

### Cheat Sheet

Unit tests

pnpm run test

E2E tests

pnpm run test:e2e

Generate OpenAPI

pnpm run openapi