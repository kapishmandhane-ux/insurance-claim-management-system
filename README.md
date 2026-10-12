# Insurance Claim Management System
### Relational Database Management System (3NF) & Full-Stack Claims Processing Engine
**Institution:** Vellore Institute of Technology (VIT) &bull; **Course:** Database Systems Digital Assignment  
**Architecture:** Normalized PostgreSQL 16 &bull; Python 3.11+ / FastAPI (RAW SQL via `psycopg` 3) &bull; Vanilla HTML5 / CSS3 / ES6 Frontend

---

## 1. Project Overview

The **Insurance Claim Management System** models the complete operational lifecycle of an enterprise insurance company:
$$\text{Customer} \longrightarrow \text{Policy} \longrightarrow \text{Asset} \longrightarrow \text{Incident} \longrightarrow \text{Claim} \longrightarrow \text{Documents} \longrightarrow \text{Inspection} \longrightarrow (\text{Investigation}) \longrightarrow \text{Assessment} \longrightarrow \text{Decision} \longrightarrow \text{Payment} \mid \text{Rejection}$$

### Core Distinctions
- **Strict 3NF Relational Integrity:** Exactly 17 normalized entities with domain check constraints, sequences, and explicit `ON DELETE RESTRICT` foreign keys.
- **Enforced at the Database Layer:** Business rules are hard-coded directly into PostgreSQL using declarative constraints and PL/pgSQL triggers (`T1` through `T7`). The API cannot bypass these rules.
- **Zero ORM (Raw SQL Only):** The backend relies exclusively on parameterized raw SQL via `psycopg` 3 with explicit transaction boundaries (`BEGIN` / `COMMIT` / `ROLLBACK`).
- **Comprehensive Analytical Layer:** Advanced SQL queries (`R1` through `R9`) utilizing Common Table Expressions (CTEs), window functions (`DENSE_RANK()`), nested subqueries, and stored functions.
- **Live Pytest Test Suite:** Validates business constraints against a live PostgreSQL test database (no mocks).

---

## 2. Repository Structure

```text
├── db/
│   ├── 01_schema.sql                  # 17 normalized tables in 3NF, checks, explicit FKs
│   ├── 02_constraints_triggers.sql     # PL/pgSQL triggers T1 through T7
│   ├── 03_indexes.sql                 # B-Tree indexes on all FKs and query filters
│   ├── 04_views_reports.sql           # SQL views & stored functions R1 through R9
│   ├── 05_seed.sql                    # Deterministic seed data (~250 claims, edge cases)
│   ├── seed_generator.py              # Reproducible Python generator for 05_seed.sql
│   └── 99_drop_all.sql                # Complete schema teardown script
├── backend/
│   └── app/
│       ├── main.py                    # FastAPI application, exception handlers, static mount
│       ├── db.py                      # Raw psycopg 3 connection pool & error translator
│       ├── schemas/                   # Pydantic request/response validation schemas
│       │   ├── customer.py, agent.py, employee.py, policy.py, asset.py, incident.py, claim.py
│       └── routers/                   # Modular REST endpoints
│           ├── health.py              # Database health check
│           ├── customers.py           # Customer CRUD
│           ├── agents.py              # Agent registry
│           ├── employees.py           # Staff directory
│           ├── policies.py            # Policies, payments, beneficiaries
│           ├── assets.py              # Insurable assets
│           ├── incidents.py           # Peril incidents
│           ├── claims.py              # 7-stage workflow & single-tx adjudication
│           └── reports.py             # Analytical reports R1-R9 & refresh function
├── frontend/                          # Plain HTML + CSS + Vanilla JS (No build step)
│   ├── index.html                     # Executive KPI dashboard & pipeline breakdown
│   ├── claims.html                    # Claims registry with filtering & filing modal
│   ├── claim.html                     # Interactive 7-stage vertical timeline & dossiers
│   ├── reports.html                   # Interactive SQL report runner & data explorer
│   ├── styles.css                     # Premium design tokens, status badges, timelines
│   └── app.js                         # Reusable API fetch client & Indian Rupee formatter
├── tests/                             # Automated pytest test suite
│   ├── conftest.py                    # Test DB initialization and fixtures
│   ├── test_constraints_and_triggers.py # Proves T1-T7 reject invalid data
│   ├── test_workflow.py               # Proves end-to-end happy path & rejection path
│   ├── test_reports.py                # Asserts all R1-R9 views return expected rows
│   └── test_api.py                    # Validates FastAPI endpoints & error mapping
├── docs/
│   ├── ER_DIAGRAM.md                  # Comprehensive Mermaid erDiagram (17 tables)
│   ├── DATA_DICTIONARY.md             # Complete schema specifications & constraints
│   ├── ASSUMPTIONS.md                 # Design decisions, [ADDED] columns, portability notes
│   └── QUERIES.md                     # Executed SQL queries with real psql console output
├── Dockerfile                         # Container image definition for FastAPI backend
├── docker-compose.yml                 # Orchestration for PostgreSQL 16 ("db") and backend
├── requirements.txt                   # Python dependencies (FastAPI, psycopg, pytest)
├── .env.example                       # Environment configuration template
└── README.md                          # Project documentation
```

---

## 3. Quick Start Guide

### Option A: Using Docker Compose (Recommended)

1. **Clone the repository and enter directory:**
   ```bash
   cd "d:/db pro"
   ```

2. **Start the containers:**
   ```bash
   docker compose up -d
   ```
   *This automatically starts the PostgreSQL 16 database (`service: db`) on port `5432`, executes all migration scripts (`01` through `05`), and launches the FastAPI backend on port `8000`.*

3. **Open the Application:**
   - **Frontend UI:** [http://localhost:8000/](http://localhost:8000/)
   - **Interactive API Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
   - **API Health Check:** [http://localhost:8000/api/health](http://localhost:8000/api/health)

---

### Option B: Local Setup (Native Python & PostgreSQL)

1. **Configure Environment:**
   Copy `.env.example` to `.env` and verify database credentials:
   ```ini
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/insurance_db
   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/insurance_test_db
   PORT=8000
   ```

2. **Initialize Database:**
   Ensure PostgreSQL is running, then execute the SQL migration scripts in sequence:
   ```bash
   psql -U postgres -d insurance_db -f db/01_schema.sql
   psql -U postgres -d insurance_db -f db/02_constraints_triggers.sql
   psql -U postgres -d insurance_db -f db/03_indexes.sql
   psql -U postgres -d insurance_db -f db/04_views_reports.sql
   psql -U postgres -d insurance_db -f db/05_seed.sql
   ```

3. **Install Dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Launch Backend Server:**
   ```bash
   python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

---

## 4. Automated Testing

The test suite runs against a real PostgreSQL database instance (`insurance_test_db`) without mocks, proving that constraints and triggers are enforced by the database engine:

```bash
pytest -v
```

### Test Suite Coverage (28 Automated Tests)
- **Database Triggers (`test_constraints_and_triggers.py`):**
  - Proves **T1** blocks beneficiary shares exceeding 100%.
  - Proves **T2** blocks claim filings dated before incident date.
  - Proves **T3** blocks assessments linking investigations from mismatched claims.
  - Proves **T4** blocks decisions on claims with active open investigations.
  - Proves **T5** blocks payouts on rejected decisions and rejections on approved decisions.
  - Proves **T6** blocks payment amounts exceeding $\min(\text{assessed\_amount}, \text{sum\_insured})$.
  - Proves **T7** automatically transitions claim workflow states upon downstream inserts.
  - Proves check constraints enforce non-negative premiums, positive claimed amounts, and valid date intervals.
- **Workflow Lifecycle (`test_workflow.py`):**
  - Executes complete Happy Path: Customer &rarr; Policy &rarr; Asset &rarr; Incident &rarr; Claim &rarr; Inspection &rarr; Assessment &rarr; Decision (APPROVED) &rarr; Payment (`SETTLED`).
  - Executes Rejection Path: Claim &rarr; Inspection &rarr; Assessment &rarr; Decision (REJECTED) &rarr; Rejection (`REJECTED`).
  - Proves investigation workflow with formal closure.
- **Analytical Reports (`test_reports.py`):**
  - Asserts all views (`R1` through `R9`) execute successfully and return populated rows matching edge-case seed scenarios.
- **REST API Validation (`test_api.py`):**
  - Validates FastAPI endpoints, JSON serialization, and error mapping from PostgreSQL constraint violations into clean HTTP 400 responses.

---

## 5. Database Schema & Business Rules

### 21 Normalized Entities (Phase 1 + Phase 2)
1. `customer`: Insured clients and contact details.
2. `agent`: Certified brokers distributing policies.
3. `policy_type`: Product lines (`Motor`, `Health`, `Home`, `Life`).
4. `policy`: Insurance contracts with generated formatted policy numbers (`POL-YYYY-XXXXXX`).
5. `beneficiary`: Nominated settlement recipients with percentage shares.
6. `premium_payment`: Inward installment ledger.
7. `asset`: Insurable vehicles, properties, or lives.
8. `incident`: Accident or casualty peril events.
9. `employee`: Staff members categorized into 4 roles (`CLAIMS_OFFICER`, `ADJUSTER`, `INVESTIGATOR`, `MANAGER`).
10. `claim`: Indemnification claims filed against incident losses.
11. `document`: Evidentiary files (`FIR`, bills, estimates) with audit verification status.
12. `inspection`: Adjuster damage assessment findings.
13. `investigation`: Forensic inquiry case tracking for suspected fraud.
14. `assessment`: Quantified loss appraisal.
15. `decision`: Formal managerial adjudication (`APPROVED` or `REJECTED`).
16. `payment`: Settlement disbursement records.
17. `rejection`: Repudiation notices with documented denial reasons.
18. `claim_status_history`: **[Phase 2]** Chronological audit trail of all state transitions.
19. `service_provider`: **[Phase 2]** Network partner repair garages, hospitals, and diagnostic centers.
20. `repair_estimate`: **[Phase 2]** Itemized repair quotes (parts + labor costs).
21. `app_user`: **[Phase 2]** Role-based platform stakeholder logins with SHA-256 digests.

### Enforced Triggers (PL/pgSQL)
- **T1 (`fn_check_beneficiary_shares`):** Sum of beneficiary shares per policy $\le 100\%$.
- **T2 (`fn_check_claim_filed_date`):** Claim `filed_date` $\ge$ incident `incident_date`.
- **T3 (`fn_check_assessment_claim_match`):** Assessment investigation and inspection must belong to the same claim.
- **T4 (`fn_check_decision_prerequisites`):** Adjudication blocked while an active investigation (`closed_date IS NULL`) remains open.
- **T5 (`fn_check_payment_decision`, `fn_check_rejection_decision`):** Payments only allowed for `APPROVED` decisions; rejections only for `REJECTED` decisions. Mutually exclusive.
- **T6 (`fn_check_payment_amount`):** Payment amount cannot exceed $\min(\text{assessed\_amount}, \text{sum\_insured})$.
- **T7 (`fn_sync_claim_status_*`):** Synchronizes `claim.status` across lifecycle states (`SUBMITTED` &rarr; `DOCUMENTS_PENDING` &rarr; `UNDER_INSPECTION` &rarr; `UNDER_INVESTIGATION` &rarr; `ASSESSED` &rarr; `APPROVED`/`REJECTED` &rarr; `SETTLED`).
- **T8 [Phase 2] (`fn_log_claim_status_change`):** Automatically appends transition events to `claim_status_history`.
- **T9 [Phase 2] (`fn_check_assessment_estimate_match`):** Validates linked garage estimates and enforces `assessed_amount <= total_estimate`.

---

## 6. Analytical SQL Reports & Phase 2 Views

| Report | View / Function Name | Technical SQL Concept | Description |
|--------|----------------------|-----------------------|-------------|
| **R1** | `v_claim_eligibility` | 4-Way Join + `CASE` | Evaluates coverage validity period and indemnity limit flags |
| **R2** | `v_rejected_claim_analysis` | Common Table Expression (CTE) | Groups rejected claims by claims officer and denial grounds |
| **R3** | `v_agent_performance` | `LEFT JOIN` + `DENSE_RANK()` Window Function | Agent sales and collections ranking (retains agents with 0 sales) |
| **R4** | `v_premium_collection` | Multi-dimensional aggregation | Monthly collections by calendar month, product, and payment channel |
| **R5** | `v_claims_pending_documents` | Correlated Nested Subqueries | Locates claims pending verification or missing records |
| **R6** | `fn_claims_awaiting_inspection(N)` | Parameterized Function + `NOT EXISTS` | SLA aging backlog of uninspected claims older than $N$ days |
| **R7** | `v_investigation_vs_decision` | Multi-table outer joins | Cross-tabulates fraud investigation findings with final decision |
| **R8** | `v_expired_policy_claims`, `v_claims_exceeding_coverage` | View-on-View filtering | Specialized audit views isolating high-risk ineligible claims |
| **R9** | `v_policy_status_derived` + `refresh_policy_status()` | Batch `UPDATE ... FROM` | Derives active/lapsed/expired policy health and synchronizes database |
| **Phase 2 SLA** | `v_claim_turnaround_sla` | Date arithmetic + Conditional flags | Tracks milestone elapsed days & flags SLA breaches |
| **Phase 2 Durations** | `v_stage_duration_analysis` | `LEAD()` Window Function | Computes average days spent in each lifecycle workflow stage |
| **Phase 2 Fraud** | `v_fraud_scoring` | Multi-CTE quantitative scoring | Evaluates early loss, severity, frequency, and document integrity |

---

## 7. Frontend Interface

1. **React Phase 2 Enterprise Application (`http://localhost:8000/`):**
   - Built with React 18, Vite, Lucide Icons, and Chart.js.
   - **Role Switcher**: Instant switching between Customer, Agent, Claims Officer, and Manager.
   - **Officer Workbench**: Pipeline triage board with one-click document verification, inspection entry, and managerial settlement decisions.
   - **Interactive Charts**: Real-time visual donut charts, milestone SLA bars, and fraud risk distributions.
   - **Claim Filing Wizard**: Multi-step interactive claim submission.
   - **Service Network Explorer**: Directory of cashless network garages with estimate submissions.
2. **Phase 1 Legacy Minimal UI (`http://localhost:8000/legacy`):**
   - Available for backwards compatibility and digital assignment grading comparison.

---

## 8. Documentation References

For exhaustive project details, refer to the documentation files in `/docs`:
- [`docs/PROJECT_REPORT.md`](file:///d:/db%20pro/docs/PROJECT_REPORT.md): Academic digital assignment report formatted for VIT submission.
- [`docs/PRESENTATION_GUIDE.md`](file:///d:/db%20pro/docs/PRESENTATION_GUIDE.md): Slide-by-slide presentation deck outline and viva defense guide.
- [`docs/PERFORMANCE_BENCHMARK.md`](file:///d:/db%20pro/docs/PERFORMANCE_BENCHMARK.md): `EXPLAIN (ANALYZE, BUFFERS)` execution plans on all 13 reports (< 3.6 ms).
- [`docs/ER_DIAGRAM.md`](file:///d:/db%20pro/docs/ER_DIAGRAM.md): Mermaid ER diagram with all 21 entities and cardinalities.
- [`docs/DATA_DICTIONARY.md`](file:///d:/db%20pro/docs/DATA_DICTIONARY.md): Comprehensive schema specifications, constraints, triggers, and indexes.
- [`docs/ASSUMPTIONS.md`](file:///d:/db%20pro/docs/ASSUMPTIONS.md): Architectural decisions, column additions, and portability notes.
- [`docs/QUERIES.md`](file:///d:/db%20pro/docs/QUERIES.md): Full query definitions and real terminal outputs executed against `insurance_db`.
