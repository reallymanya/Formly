# Formly

Formly is a full-stack, Typeform-inspired conversational form builder. Creators can design and publish forms, collect responses through a one-question-at-a-time experience, and inspect individual submissions and aggregated results.

The application is built with Next.js and TypeScript on the frontend, FastAPI and SQLAlchemy on the backend, and SQLite for persistence. It assumes one default signed-in creator so the assignment can focus on the builder, respondent experience, database design, and API architecture.

## Live application

- **Frontend:** [formly-tau.vercel.app](https://formly-tau.vercel.app)
- **API health:** [formly-backend-production.up.railway.app/api/v1/health](https://formly-backend-production.up.railway.app/api/v1/health)
- **Interactive API documentation:** [formly-backend-production.up.railway.app/docs](https://formly-backend-production.up.railway.app/docs)

## Product tour

### Landing page

![Formly landing page](docs/screenshots/landing.png)

### Creator workspace

![Formly creator workspace with published forms](docs/screenshots/workspace.png)

### Form builder

![Formly three-pane form builder with Form Health](docs/screenshots/builder.png)

### Response dashboard

![Formly response summaries and analytics](docs/screenshots/results.png)

## Current feature status

### Implemented

- Editorial landing page with interactive product demonstrations
- Form creation, listing, renaming, duplication, deletion, publishing, and unpublishing
- Stable public link generation for published forms
- Three-pane form builder with autosave and live preview
- Pointer drag-and-drop and accessible button-based question reordering
- Desktop and mobile full-form preview modes
- Eight question types: short text, long text, multiple choice, dropdown, email, number, yes/no, and rating
- Required questions, descriptions, configurable choices, rating scales, and rating icons
- Custom color themes and custom thank-you screens
- Form Health score, actionable readiness checks, and publish blockers
- Public one-question-at-a-time respondent flow with progress, transitions, and keyboard navigation
- Client-side and server-side response validation
- Persistent submissions and answers
- Response list, individual-response view, and per-question summaries
- CSV response export
- Seeded demonstration forms and responses
- Responsive layouts, keyboard focus states, reduced-motion support, and user-facing errors

### Coming soon

- Answer recall and personalized question variables
- Partial-response tracking and question-level drop-off analytics
- AI-assisted question generation
- Conditional logic and branching
- Integrations and webhooks
- File uploads, payments, and team collaboration
- Real creator authentication

These future features are labelled **Coming soon** in the product UI rather than presented as completed functionality.

## Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | Next.js 16, React 19, TypeScript | Routes, creator workspace, builder, previews, respondent flow, and results UI |
| UI | CSS, Phosphor Icons, locally bundled Outfit font | Responsive visual system, icons, typography, transitions, and accessibility states |
| Backend | Python 3.11+, FastAPI, Pydantic | HTTP API, request/response contracts, validation, and dependency injection |
| Persistence | SQLAlchemy 2, SQLite | Relational models, transactions, queries, and local persistence |
| Migrations | Alembic | Versioned database-schema changes |
| Testing | Pytest, FastAPI TestClient, ESLint, TypeScript | API behavior, validation, seed safety, static checks, and production builds |

## Repository structure

```text
Formly/
├── frontend/
│   ├── app/                    # Next.js routes and page-specific styles
│   ├── components/             # Landing, workspace, builder, public form, results
│   ├── lib/                    # API client, theme helpers, Form Health engine
│   └── types/                  # Shared frontend API types
├── backend/
│   ├── app/
│   │   ├── api/routes/         # FastAPI transport layer
│   │   ├── models/             # SQLAlchemy database models
│   │   ├── repositories/       # Database queries and persistence operations
│   │   ├── schemas/            # Pydantic API contracts
│   │   ├── services/           # Business rules and transactions
│   │   ├── config.py           # Environment-backed application settings
│   │   ├── database.py         # Engine, session, and declarative base
│   │   └── seed.py             # Repeatable demonstration data
│   ├── migrations/             # Alembic migration history
│   └── tests/                  # API and service integration tests
├── docs/screenshots/           # README product walkthrough images
├── .gitignore
└── README.md
```

## Local setup

### Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Python 3.11 or newer
- Git

No external database is required for local development.

### 1. Clone the repository

```bash
git clone https://github.com/reallymanya/Formly.git
cd Formly
```

### 2. Start the FastAPI backend

From the repository root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
cp .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

The API is available at `http://localhost:8000` and its interactive documentation is available at `http://localhost:8000/docs`.

Backend environment variables:

```dotenv
APP_ENV=development
DATABASE_URL=sqlite:///./form_builder.sqlite3
FRONTEND_ORIGIN=http://localhost:3000
```

### 3. Start the Next.js frontend

Open another terminal from the repository root:

```bash
cd frontend
cp .env.local.example .env.local
npm ci
npm run dev
```

Frontend environment variable:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

Open `http://localhost:3000`.

### 4. Useful local routes

| Route | Purpose |
| --- | --- |
| `/` | Public Formly landing page |
| `/workspace` | Creator form library |
| `/forms/{form_id}/edit` | Form builder |
| `/forms/{form_id}/results` | Responses and summaries |
| `/f/{public_id}` | Public respondent experience |

## Architecture overview

Formly uses a layered backend and feature-oriented frontend. HTTP routes remain thin; business rules live in services; repositories own database access; schemas and models remain separate.

```mermaid
flowchart LR
    Browser[Next.js client] -->|JSON over HTTP| Routes[FastAPI routes]
    Routes --> Schemas[Pydantic schemas]
    Routes --> Services[Service layer]
    Services --> Repositories[Repository layer]
    Repositories --> ORM[SQLAlchemy models]
    ORM --> SQLite[(SQLite)]
    Alembic[Alembic migrations] --> SQLite
```

### Frontend responsibilities

- `frontend/lib/api.ts` is the single HTTP boundary and converts failed responses into typed `ApiError` instances.
- Creator and respondent experiences are implemented as isolated components under `frontend/components/`.
- API payload shapes are declared in `frontend/types/api.ts` rather than duplicated inside components.
- Theme values are converted into CSS custom properties by `frontend/lib/theme.ts` and reused by the builder preview and public form.
- `frontend/lib/form-health.ts` is a pure calculation module. It derives a readiness score from the current form and questions without storing duplicate state in the database.

### Backend responsibilities

- **Routes** translate between HTTP and application calls and map domain failures to status codes.
- **Pydantic schemas** validate incoming payloads and define response contracts.
- **Services** implement publishing, duplication, ordering, submission validation, aggregation, and transactional rules.
- **Repositories** encapsulate SQLAlchemy queries and persistence operations.
- **SQLAlchemy models** define tables, relationships, indexes, defaults, and cascade behavior.
- **Alembic migrations** make schema evolution reproducible.

### Important transactional rules

- A response is fully validated before its submission or answers are inserted.
- Submission creation, answer creation, and the cached response-count increment occur in one transaction.
- Invalid submissions therefore cannot create partial database records.
- Form duplication copies question definitions and experience settings but not responses.
- Publishing is rejected when a form has no questions or contains invalid question configuration.
- Deleting a form cascades to its questions, submissions, and answers.

## Database schema

```mermaid
erDiagram
    FORMS ||--o{ QUESTIONS : contains
    FORMS ||--o{ SUBMISSIONS : receives
    SUBMISSIONS ||--o{ ANSWERS : contains
    QUESTIONS ||--o{ ANSWERS : answers

    FORMS {
        string id PK
        string title
        string status
        string public_id UK
        integer response_count
        string theme_background_color
        string theme_text_color
        string theme_accent_color
        string theme_button_color
        string thank_you_heading
        text thank_you_description
        string thank_you_button_label
        string thank_you_button_url
        datetime created_at
        datetime updated_at
    }

    QUESTIONS {
        string id PK
        string form_id FK
        string type
        string prompt
        string description
        boolean required
        integer position
        json choices
        integer rating_max
        string rating_icon
        datetime created_at
        datetime updated_at
    }

    SUBMISSIONS {
        string id PK
        string form_id FK
        datetime created_at
    }

    ANSWERS {
        string id PK
        string submission_id FK
        string question_id FK
        json value
    }
```

### Tables and constraints

#### `forms`

Stores creator-facing form identity, publication state, stable public ID, cached response count, theme colors, and thank-you configuration. `public_id` is unique and remains stable across unpublish/republish cycles.

#### `questions`

Stores ordered form children. The `(form_id, position)` index supports ordered builder and respondent queries. Type-specific values use nullable columns:

- `choices` is used only by multiple-choice and dropdown questions.
- `rating_max` and `rating_icon` are used only by rating questions.

The service and schema layers reject configuration that does not belong to the selected question type.

#### `submissions`

Represents one completed response. The `(form_id, created_at)` index supports newest-first result lists.

#### `answers`

Stores one JSON answer value for one question in one submission. A unique `(submission_id, question_id)` index prevents duplicate answers to the same question within a submission.

All foreign keys use cascading deletion so child records cannot outlive their form, question, or submission.

## API overview

All endpoints use the `/api/v1` prefix.

### Health

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Confirm API and database connectivity |

### Form management

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/forms` | List forms with status and response count |
| `POST` | `/forms` | Create a draft form |
| `GET` | `/forms/{form_id}` | Read one form |
| `PATCH` | `/forms/{form_id}` | Rename a form |
| `DELETE` | `/forms/{form_id}` | Delete a form and related data |
| `POST` | `/forms/{form_id}/duplicate` | Duplicate definition and settings as a draft |
| `POST` | `/forms/{form_id}/publish` | Validate, publish, and generate a public ID |
| `POST` | `/forms/{form_id}/unpublish` | Make a public form unavailable while retaining its ID |
| `PATCH` | `/forms/{form_id}/settings` | Update theme and thank-you settings |

### Questions

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/forms/{form_id}/questions` | List questions in position order |
| `POST` | `/forms/{form_id}/questions` | Append a typed question |
| `PATCH` | `/forms/{form_id}/questions/{question_id}` | Update content, type, or configuration |
| `POST` | `/forms/{form_id}/questions/{question_id}/duplicate` | Copy a question after its source |
| `DELETE` | `/forms/{form_id}/questions/{question_id}` | Delete a question and compact positions |
| `PUT` | `/forms/{form_id}/questions/order` | Persist a complete reordered ID list |

Supported question types:

```text
short_text  long_text  multiple_choice  dropdown
email       number     yes_no           rating
```

### Public form and submissions

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/public/forms/{public_id}` | Return a published respondent-safe definition |
| `POST` | `/public/forms/{public_id}/responses` | Validate and persist a complete submission |

Draft and unpublished forms return `404` through the public API. Submission validation covers required values, unknown or duplicate question IDs, email format, numeric values, valid choices, and rating ranges.

### Results

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/forms/{form_id}/responses` | List submissions newest first |
| `GET` | `/forms/{form_id}/responses/{submission_id}` | Read a complete individual response |
| `GET` | `/forms/{form_id}/results/summary` | Aggregate completion, counts, percentages, and rating averages |
| `GET` | `/forms/{form_id}/responses/export.csv` | Download all responses as CSV |

FastAPI exposes the complete generated OpenAPI specification and interactive request examples at `/docs`.

## Form Health

Form Health recalculates immediately when the creator changes a form or question.

Blockers prevent publishing:

- Empty form title
- No questions
- Blank question prompt
- Fewer than two valid unique options for a choice question

Warnings reduce the score but do not block publishing:

- No required questions
- No question descriptions
- More than 12 questions
- Default thank-you screen

The score starts at 100, subtracts 35 per blocker and 8 per warning, and never falls below zero. The frontend opens the actionable health panel before a blocked publish, while the backend independently enforces critical publish validation.

## Seed data

Run:

```bash
cd backend
source .venv/bin/activate
python -m app.seed
```

The idempotent seed command replaces only Formly's stable demo records. It creates two published forms containing all eight question types and realistic submissions, while leaving creator-made forms untouched.

## Validation and quality checks

### Backend

```bash
cd backend
source .venv/bin/activate
pytest
ruff check .
```

The test suite covers health checks, form CRUD, publish safety, experience settings, question validation and ordering, public-form access, submission validation, persisted results, summaries, CSV export, and repeatable seeding.

### Frontend

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

## Deployment notes

The frontend and backend can be deployed independently.

1. Deploy FastAPI to a Python-capable host and run `alembic upgrade head` before starting Uvicorn.
2. Configure persistent storage or replace the SQLite URL with a production database URL when the host filesystem is ephemeral.
3. Set `FRONTEND_ORIGIN` on the backend to the deployed frontend origin.
4. Set `NEXT_PUBLIC_API_URL` on the frontend to the deployed backend URL including `/api/v1`.
5. Build the frontend with `npm run build` and start it with `npm run start`.
6. Run the seed command only when demonstration data is desired.

## Assumptions and trade-offs

- Authentication is intentionally simplified to one default creator, as permitted by the assignment.
- SQLite is appropriate for the requested local assignment scope. The service/repository separation keeps a future database change contained.
- Form Health is derived in real time instead of persisted, avoiding stale duplicate data.
- Response counts are cached on forms for inexpensive workspace reads and updated transactionally with submissions.
- Advanced logic, AI, personalization, and partial-response analytics are explicitly marked as future work.
- The visual language is Typeform-inspired, while the branding, copy, layout decisions, and implementation are original.
