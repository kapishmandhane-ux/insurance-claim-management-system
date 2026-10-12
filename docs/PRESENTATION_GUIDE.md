# Project Presentation & Viva Defense Guide
## Insurance Claim Management System (VIT DBMS Digital Assignment)

This guide provides a slide-by-slide project presentation structure, live demonstration script, and technical viva defense preparation for the college database evaluation.

---

## 1. Slide-by-Slide Presentation Deck Outline

### Slide 1: Title & Introduction
- **Project Title**: Enterprise Insurance Claim Management System (ICMS)
- **Course**: Database Systems (CSE3001 Digital Assignment)
- **Core Focus**: High-Integrity 3NF PostgreSQL 16 Architecture with Pure RAW SQL Backend, PL/pgSQL Business Triggers, Forensic Views, and Enterprise React Workbench.
- **Team / Student Details**: Vellore Institute of Technology (VIT).

### Slide 2: Problem Statement & Motivation
- **The Challenge**: Traditional claim systems suffer from data corruption, illegal state transitions, and fraud leakage due to application-level validations that can be bypassed.
- **Our Solution**: Enforce all domain invariants and business policies **inside the database engine** using relational normalization (3NF), PL/pgSQL triggers, and foreign key cascades.
- **Scope**: Complete claim lifecycle from policy onboarding & incident recording to adjuster inspection, forensic investigation, loss appraisal, and single-transaction settlement disbursement.

### Slide 3: Relational Architecture & 3NF Normalization
- **Total Entities**: 21 Normalized Relations (17 Core Phase 1 Entities + 4 Phase 2 Enterprise Entities).
- **1NF**: Atomic scalar domains; array and multi-value fields decomposed into normalized relations (`beneficiary`, `repair_estimate`).
- **2NF**: No partial dependencies; all non-key columns strictly dependent on candidate keys.
- **3NF**: Elimination of transitive dependencies; all calculated indicators (turnaround days, eligibility, fraud scores, policy health) are computed dynamically via SQL Views.

### Slide 4: Business Rules & PL/pgSQL Trigger Engine
- **T1: Beneficiary Share Allocation**: Total nominee shares &le; 100.00%.
- **T2: Filing Chronology**: Claim filing date cannot precede incident date.
- **T3: Coherence Guard**: Assessment investigation must match inspection claim.
- **T4: Adjudication Lock**: Decisions blocked if an investigation is open (`closed_date IS NULL`).
- **T5: Mutual Exclusivity**: Payment restricted to `APPROVED`; rejection restricted to `REJECTED`.
- **T6: Settlement Ceiling**: Payment amount &le; `LEAST(assessed_amount, policy.sum_insured)`.
- **T7: Workflow Auto-Sync**: Auto-advances `claim.status` upon lifecycle events.
- **T8 [Phase 2]**: Automatic chronological logging into `claim_status_history`.
- **T9 [Phase 2]**: Garage estimate match and appraisal ceiling guard (`assessed <= estimate`).

### Slide 5: Advanced SQL Features & Analytical Reports
- **CTE Usage**: Common Table Expression in `v_rejected_claim_analysis` for hierarchical officer grouping.
- **Window Functions**:
  - `DENSE_RANK() OVER (ORDER BY SUM(amount) DESC)` for agent revenue ranking (`v_agent_performance`).
  - `LEAD(changed_at) OVER (PARTITION BY claim_id ORDER BY changed_at)` for stage duration statistics (`v_stage_duration_analysis`).
- **Dynamic Date Arithmetic**: Interval offsets, aging backlogs, and dynamic status derivation in `v_policy_status_derived`.
- **Multi-Factor Fraud Risk Engine**: Multi-variable quantitative fraud scoring in `v_fraud_scoring`.

### Slide 6: Phase 2 Enterprise Innovations
- **Role-Based Access Control (RBAC)**: Domain accounts mapped to Customer, Agent, Claims Officer, and Manager.
- **Authorized Service Provider Network**: Garages, body shops, hospitals, and contractors linked to itemized damage estimates.
- **Turnaround SLA Monitoring**: Tracking milestones and surfacing SLA violations.
- **Modern React Single-Page Application**: Interactive glassmorphic dashboard with live Chart.js analytics, triage workbench, and claim filing wizard.

### Slide 7: Performance Benchmarking (`EXPLAIN ANALYZE`)
- **Query Latencies**: Every analytical report executes in **under 3.6 ms** (0.36 ms to 3.56 ms).
- **Buffer Efficiency**: **100% Shared Buffer Hit Ratio** across all 13 benchmarks.
- **Indexing Strategy**: B-Tree composite indexes eliminate sequential scans on high-cardinality foreign keys.

### Slide 8: Verification & Conclusion
- **Pytest Suite**: 39 Automated Test Cases with 100% Pass Rate in 2.9s.
- **Takeaway**: Relational databases excel when treated as active computing engines rather than passive object dumps.

---

## 2. Live Viva Demonstration Script (3-Minute Walkthrough)

1. **Step 1: Open the React Enterprise Dashboard (`http://localhost:8000`)**
   - Point out top KPI cards (Total Claims, Settled Indemnity, SLA Breaches, Critical Fraud Alerts).
   - Demonstrate interactive Chart.js charts: Lifecycle status distribution donut, milestone SLA adherence bar chart, and fraud risk breakdown.
2. **Step 2: Demonstrate Role Switching**
   - Click the top role switcher buttons: `CUSTOMER` &rarr; `AGENT` &rarr; `CLAIMS_OFFICER` &rarr; `MANAGER`.
   - Explain how stakeholder views and permissions adjust dynamically.
3. **Step 3: Officer Workbench Pipeline**
   - Click `Officer Workbench` to display the kanban triage board.
   - Show how claims naturally segment into `Awaiting Documents`, `Under Inspection`, and `Ready for Decision`.
4. **Step 4: Claim Detail Inspector & Database Rules in Action**
   - Open Claim #1 in the Claims Directory.
   - Highlight the **Fraud Risk Scorecard** (70/100, High Risk) with exact risk indicators.
   - Show the **Evidentiary Documents** section with instant one-click verification.
   - Show the **Authorized Garage Repair Estimates** section.
   - Show the **Lifecycle Status Audit Trail** powered by Trigger T8.
5. **Step 5: Prove Database Enforcement (Error Handling)**
   - Attempt to adjudicate a payment exceeding sum insured or assess loss higher than a garage estimate.
   - Show the clean HTTP 400 error message returned directly from PostgreSQL's PL/pgSQL `RAISE EXCEPTION`.

---

## 3. High-Frequency Viva Questions & Technical Answers

### Q1: Why use PL/pgSQL triggers instead of validating business rules in FastAPI/Python?
> **Answer**: Application-level validations fail when multiple microservices, background scripts, or direct SQL administration tools (`psql`, pgAdmin, bulk loaders) insert data. By placing constraints into PostgreSQL via PL/pgSQL triggers, data invariants are **enforced universally and atomically at the storage layer**, making corrupt states mathematically impossible.

### Q2: Why did you not use an ORM like SQLAlchemy or Hibernate?
> **Answer**: The focus of this digital assignment is advanced relational database design and SQL mastery. ORMs generate opaque, often unoptimized SQL queries, abstract away advanced PostgreSQL features like Window Functions, CTEs, and procedural triggers, and add needless abstraction overhead. Using raw SQL with `psycopg 3` gives us total visibility, predictable execution plans, and sub-4ms response times.

### Q3: Why are claims with expired policies or claims exceeding coverage stored in the database instead of blocked by constraints?
> **Answer**: In real insurance operations, an insurer must document every claim filing, even fraudulent or ineligible ones, for legal compliance, regulatory reporting, and forensic fraud analytics. Blocking them at the `INSERT` level would hide insurance fraud from audit view. Instead, our design accepts the claim and evaluates compliance through analytical views (`v_claim_eligibility`, `v_fraud_scoring`), allowing claims officers to formally repudiate the claim with documented grounds.

### Q4: How does Trigger T6 prevent overpayment?
> **Answer**: Trigger `fn_check_payment_amount` runs `BEFORE INSERT OR UPDATE ON payment`. It navigates the foreign key relationship chain `payment` &rarr; `decision` &rarr; `assessment` &rarr; `inspection` &rarr; `claim` &rarr; `incident` &rarr; `asset` &rarr; `policy`, computes `LEAST(assessment.assessed_amount, policy.sum_insured)`, and raises a PL/pgSQL exception if `NEW.amount_paid` exceeds this ceiling.

### Q5: What is the purpose of the `claim_status_history` table in Phase 2?
> **Answer**: The main `claim` table only preserves the current status (`status`). In regulated financial systems, insurers must demonstrate a complete, tamper-evident chronological audit trail of when every state change occurred and who authorized it. Trigger `fn_log_claim_status_change` fires `AFTER INSERT OR UPDATE OF status ON claim`, automatically writing historical state records used by our SLA and turnaround duration reports.

### Q6: How does the fraud scoring view (`v_fraud_scoring`) compute risk?
> **Answer**: It combines 5 risk indicators:
> 1. Early loss within 30 days of policy start (+30)
> 2. High severity ratio &ge; 85% sum insured (+25)
> 3. Repeat claimant with &ge; 2 claims in past 365 days (+25)
> 4. Unverified/rejected document anomalies (+15)
> 5. Claimed amount exceeding sum insured (+20)
> The composite score (0-100) automatically categorizes claims into `LOW`, `MEDIUM`, `HIGH`, or `CRITICAL` risk tiers.
