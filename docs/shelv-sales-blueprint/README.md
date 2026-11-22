# Shelv Sales and AI Blueprint

Version 1.1 | 13 October 2026

This package contains 16 documents in both Markdown and Word formats: one PRD and one technology/setup guide for each of eight scopes. The scope is selling new and used physical books. Rentals are excluded. Overlapping summary ideas are combined into one summaries and review sentiment component.

The whole-app, core, recommendation and semantic-search guides describe the current implementation and distinguish remaining requirements. The Librarian, summaries/sentiment, pricing and vision pairs remain future specifications. Read [the current implementation review](../PROJECT_STATUS.md) before following setup commands. Component folder numbers identify scopes, not the actual build order.

## Document index

| Scope | PRD Markdown | PRD Word | Technology Markdown | Technology Word |
| --- | --- | --- | --- | --- |
| Whole application | [Read](00-whole-app/prd.md) | [Open](00-whole-app/prd.docx) | [Read](00-whole-app/tech-stack.md) | [Open](00-whole-app/tech-stack.docx) |
| Core sales marketplace | [Read](01-core-marketplace/prd.md) | [Open](01-core-marketplace/prd.docx) | [Read](01-core-marketplace/tech-stack.md) | [Open](01-core-marketplace/tech-stack.docx) |
| Recommendation engine | [Read](02-recommendation-engine/prd.md) | [Open](02-recommendation-engine/prd.docx) | [Read](02-recommendation-engine/tech-stack.md) | [Open](02-recommendation-engine/tech-stack.docx) |
| Librarian support assistant | [Read](03-librarian-assistant/prd.md) | [Open](03-librarian-assistant/prd.docx) | [Read](03-librarian-assistant/tech-stack.md) | [Open](03-librarian-assistant/tech-stack.docx) |
| Book summaries and review sentiment | [Read](04-summaries-and-sentiment/prd.md) | [Open](04-summaries-and-sentiment/prd.docx) | [Read](04-summaries-and-sentiment/tech-stack.md) | [Open](04-summaries-and-sentiment/tech-stack.docx) |
| Pricing predictor | [Read](05-pricing-predictor/prd.md) | [Open](05-pricing-predictor/prd.docx) | [Read](05-pricing-predictor/tech-stack.md) | [Open](05-pricing-predictor/tech-stack.docx) |
| Semantic vibe search | [Read](06-semantic-vibe-search/prd.md) | [Open](06-semantic-vibe-search/prd.docx) | [Read](06-semantic-vibe-search/tech-stack.md) | [Open](06-semantic-vibe-search/tech-stack.docx) |
| Computer vision auto-lister | [Read](07-vision-auto-lister/prd.md) | [Open](07-vision-auto-lister/prd.docx) | [Read](07-vision-auto-lister/tech-stack.md) | [Open](07-vision-auto-lister/tech-stack.docx) |

## Current progress and next sequence

1. Sales core implemented; verify real database transactions, provider sandbox and settlement/delivery operations before live commerce.
2. Recommendation foundation connected; live ranking remains recent-api-v1. Personalized exercises are offline and need deliberate live integration.
3. Semantic search connected locally through a separate Python repository before shared AI/summaries. It remains an experimental preview with observed relevance failures and weak inventory linking.
4. Improve search evaluation/identity coverage and connect evaluated saved-book ranking while preserving existing consent and commerce rules.
5. Build the Librarian on published policies and authorized read-only order tools.
6. Add permitted-source summaries and seller-reviewed vision drafts with explicit jobs/versioning infrastructure.
7. Add review sentiment and richer personalization once genuine data supports them; train pricing only after mature completed-sale history exists.

Redis/BullMQ, a shared FastAPI AI service, Atlas vectors, hosted text/vision calls and work/edition separation are future infrastructure, not prerequisites for the current app. Existing Node work handles payments and notification tasks; it is not an AI job queue.

## How to use the guides

Each PRD defines the user problem, scope, requirements, data, integrations, acceptance criteria, and dependencies. Each technology guide defines the selected tools, proposed setup, configuration, endpoint contracts, evaluation procedure, deployment, and fallback behavior. The whole-app guide records current infrastructure. Search has its own repository/runtime; unbuilt component infrastructure must be selected and implemented explicitly.

Numeric thresholds are proposed pilot gates, not measured outcomes. Sri Lanka and LKR are enforced by current checkout. English is the interface language; multilingual AI acceptance is still pending. Payment provider eligibility, settlement arrangements, policies, and content permissions require confirmation before the relevant live features are enabled.

Official documentation references appear in the technology guides. Vendor plans, account access, package versions, and model availability should be rechecked when implementing. Preserve lockfiles and benchmark model changes.
