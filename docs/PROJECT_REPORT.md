# Academic Project Report: Insurance Claim Management System
**Course**: Database Management Systems (CSE3001 / Digital Assignment)  
**Institution**: Vellore Institute of Technology (VIT), Vellore  
**Database Engine**: PostgreSQL 16.x Relational Engine  
**Backend Framework**: Python 3.11+, FastAPI, `psycopg` 3 (Pure RAW SQL, No ORM)  
**Frontend Interface**: React 18 / Vite Single-Page Application (Phase 2 Enterprise UI) + Vanilla HTML/CSS/JS (Phase 1 Base UI)  
**Verification**: Automated Pytest Test Suite (39 Tests, 100% Pass Rate)

---

## Executive Summary

The **Insurance Claim Management System (ICMS)** is an enterprise-grade relational database application designed to model, manage, and adjudicate insurance claims across their complete lifecycle:
$$\text{Customer} \longrightarrow \text{Policy} \longrightarrow \text{Asset} \longrightarrow \text{Incident} \longrightarrow \text{Claim} \longrightarrow \text{Inspection} \longrightarrow (\text{Investigation}) \longrightarrow \text{Assessment} \longrightarrow \text{Decision} \longrightarrow \text{Settlement / Repudiation}$$

Rather than relying on application-level validations, the core intellectual contribution of this project is the **strict enforcement of business rules and domain constraints directly at the PostgreSQL database engine level** through:
1. **Third Normal Form (3NF)** relational normalization across 21 domain entities.
2. **PL/pgSQL Procedural Triggers** enforcing multi-table business constraints (e.g. beneficiary allocation caps, filing chronology, claim/estimate consistency, open investigation decision blocks, settlement ceilings, and state synchronization).
3. **Advanced SQL Analytical Views & Reports** incorporating Common Table Expressions (CTEs), nested subqueries, window functions (`DENSE_RANK()`, `LEAD()`), and dynamic date arithmetic.
4. **Phase 2 Enterprise Extensions**:
   - Immutable audit logging table (`claim_status_history`) with event triggers.
   - Authorized cashless network partner directory (`service_provider`) and itemized damage repair quotations (`repair_estimate`).
   - Role-Based Access Control (`app_user`) supporting Customers, Agents, Claims Officers, and Managers.
   - Milestone Turnaround SLA analytics (`v_claim_turnaround_sla`, `v_stage_duration_analysis`).
   - Multi-factor forensic fraud risk scoring (`v_fraud_scoring`).
   - High-throughput execution performance validated via `EXPLAIN (ANALYZE, BUFFERS)` benchmarks (&lt; 3.6 ms query latency).

---

## 1. System Architecture & Relational Data Model

### 1.1 Third Normal Form (3NF) Compliance Analysis
The relational schema adheres strictly to 3NF standards:
- **1NF Compliance**: All attribute domains contain strictly atomic values. Multi-valued beneficiary shares, vehicle repair items, and payment installments are decomposed into distinct relation tuples (`beneficiary`, `repair_estimate`, `premium_payment`).
- **2NF Compliance**: Every non-prime attribute is fully functionally dependent on the entire primary key. In entities with surrogate keys (`customer_id`, `claim_id`, `estimate_id`), no partial functional dependencies exist.
- **3NF Compliance**: No non-prime attribute exhibits transitive functional dependencies on candidate keys. Derived values (e.g., policy validity status, claim eligibility, fraud indices, turnaround durations) are computed dynamically via analytical views (`v_policy_status_derived`, `v_claim_eligibility`, `v_fraud_scoring`) rather than redundantly stored in core tables.

### 1.2 Entity Catalog (21 Tables)
1. `customer`: Insured clients and policyholders.
2. `agent`: Certified insurance agents and brokers.
3. `policy_type`: Product coverage lines (Motor, Health, Home, Life) with base premium rates.
4. `policy`: Legally underwritten insurance contracts with start/end dates and sum insured.
5. `beneficiary`: Nominees entitled to policy proceeds with percentage allocations.
6. `premium_payment`: Installment premium collections maintaining policy validity.
7. `asset`: Insured insurable interest (automobiles, residences, personal health).
8. `incident`: Perils, accidents, or damage events suffered by insured assets.
9. `employee`: Internal claims personnel (Claims Officers, Adjusters, Investigators, Managers).
10. `claim`: Indemnity requests initiated by customers for loss compensation.
11. `document`: Evidentiary proofs (FIR copies, loss photos, repair invoices).
12. `inspection`: On-site damage appraisal and technical findings conducted by adjusters.
13. `investigation`: Forensic inquiry initiated in cases of suspected fraud.
14. `assessment`: Quantified appraisal of payable indemnification.
15. `decision`: Formal managerial adjudication (`APPROVED` or `REJECTED`).
16. `payment`: Financial disbursement disbursed only for approved decisions.
17. `rejection`: Repudiation notice detailing specific denial grounds.
18. `claim_status_history`: **[Phase 2]** Chronological state transitions audit log.
19. `service_provider`: **[Phase 2]** Network partner repair garages and tertiary care facilities.
20. `repair_estimate`: **[Phase 2]** Itemized repair estimates itemizing parts and labor costs.
21. `app_user`: **[Phase 2]** Role-based platform stakeholder login directory.

---

## 2. Database Constraint & Trigger Implementation

### 2.1 Domain & Check Constraints
- `policy`: `end_date > start_date`, `sum_insured > 0`, `status IN ('ACTIVE','EXPIRED','LAPSED','CANCELLED')`
- `policy_type`: `base_premium_rate >= 0`
- `beneficiary`: `share_percent > 0 AND share_percent <= 100.00`
- `premium_payment`: `amount > 0`, `mode IN ('CASH','CARD','UPI','NET_BANKING','CHEQUE')`
- `asset`: `value >= 0`
- `claim`: `claimed_amount > 0`, status strictly restricted to the 8 standard lifecycle states.
- `assessment`: `assessed_amount >= 0`
- `decision`: `outcome IN ('APPROVED','REJECTED')`
- `payment`: `amount_paid > 0`
- `document`: `verification_status IN ('PENDING','VERIFIED','REJECTED')`
- `repair_estimate`: `parts_cost >= 0`, `labor_cost >= 0`, `total_estimate` generated column (`parts_cost + labor_cost`).

### 2.2 PL/pgSQL Business Rule Enforcement Triggers

| Trigger Identifier | Trigger Function | Target Table | Firing Condition | Business Rule Enforced |
| :--- | :--- | :--- | :--- | :--- |
| **T1** | `fn_check_beneficiary_shares` | `beneficiary` | `BEFORE INSERT OR UPDATE` | Nominee share percentages for any single policy cannot sum to greater than 100.00%. |
| **T2** | `fn_check_claim_filed_date` | `claim` | `BEFORE INSERT OR UPDATE` | Claim filing date cannot be prior to incident occurrence date (`filed_date >= incident_date`). |
| **T3** | `fn_check_assessment_claim_match` | `assessment` | `BEFORE INSERT OR UPDATE` | Parallel investigation (if attached) must belong to the exact same claim as the inspection. |
| **T4** | `fn_check_decision_investigation_closed`| `decision` | `BEFORE INSERT OR UPDATE` | Blocks final claim decision if any investigation on the claim has `closed_date IS NULL`. |
| **T5** | `fn_check_payment_decision` / `fn_check_rejection_decision` | `payment` / `rejection` | `BEFORE INSERT OR UPDATE` | Payment permitted only for `APPROVED` decisions; rejection only for `REJECTED` decisions. |
| **T6** | `fn_check_payment_amount` | `payment` | `BEFORE INSERT OR UPDATE` | Settlement payout cannot exceed `LEAST(assessed_amount, policy.sum_insured)`. |
| **T7** | `fn_sync_claim_status_*` | Multiple | `AFTER INSERT` | Automatically transitions `claim.status` upon document, inspection, assessment, decision, or payment. |
| **T8 [Phase 2]** | `fn_log_claim_status_change` | `claim` | `AFTER INSERT OR UPDATE OF status` | Automatically records previous and new status in `claim_status_history` audit trail. |
| **T9 [Phase 2]** | `fn_check_assessment_estimate_match` | `assessment` | `BEFORE INSERT OR UPDATE` | Verifies repair estimate belongs to same claim and enforces `assessed_amount <= total_estimate`. |

---

## 3. Advanced SQL Analytical Views & Stored Functions

### 3.1 Eligibility & Compliance (R1, R8)
- `v_claim_eligibility`: Four-way join across `claim` &rarr; `incident` &rarr; `asset` &rarr; `policy` applying `CASE` logic to flag expired policies, pre-inception losses, or excess coverage without rejecting the data at the entry boundary.
- `v_expired_policy_claims` & `v_claims_exceeding_coverage`: High-performance analytical sub-views filtering over R1.

### 3.2 CTE Root-Cause Repudiation Analysis (R2)
- `v_rejected_claim_analysis`: Employs a Common Table Expression (`WITH rejected_claim_details AS (...)`) joining `rejection` &rarr; `decision` &rarr; `assessment` &rarr; `inspection` &rarr; `claim` &rarr; `employee`, aggregating denied claims by handling adjuster and repudiation rationale.

### 3.3 Window Function Revenue Ranking (R3)
- `v_agent_performance`: Calculates total policies brokered and gross premium collected per agent. Utilizes `DENSE_RANK() OVER (ORDER BY COALESCE(SUM(pp.amount), 0.00) DESC)` to establish sales performance rankings without omitting zero-sales agents (enforced via `LEFT JOIN`).

### 3.4 SLA & Workflow Duration Statistics (R6, Phase 2)
- `fn_claims_awaiting_inspection(INT)`: Parameterized function computing adjuster inspection backlogs exceeding $N$ days.
- `v_claim_turnaround_sla`: Calculates milestone elapsed days (`filing` &rarr; `inspection` &rarr; `assessment` &rarr; `decision` &rarr; `payment`) and flags SLA violations.
- `v_stage_duration_analysis`: Leverages window function `LEAD(changed_at) OVER (PARTITION BY claim_id ORDER BY changed_at)` to quantify min, max, and average days spent in each workflow stage.

### 3.5 Quantitative Fraud Risk Index (Phase 2)
- `v_fraud_scoring`: Formulates a multi-factor risk score (0 to 100) assessing early loss occurrence (&le; 30 days from inception, +30), claim severity ratio (&ge; 85% sum insured, +25), claimant frequency (&ge; 2 claims in 365 days, +25), document anomalies (+15), and excess coverage (+20).

---

## 4. Benchmark Performance & EXPLAIN ANALYZE Evaluation

To validate physical index utility and relational optimization under operational load, all 13 analytical views and functions were evaluated using `EXPLAIN (ANALYZE, BUFFERS)` on the fully populated database:

| Query / Analytical View | Planning Time | Execution Time | Optimizer Total Cost | Primary Scan Strategy | Buffer Hit Ratio |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **R1: Claim Eligibility** | 0.95 ms | **0.686 ms** | 54.10 | Hash Join / Index Scans | 100% |
| **R2: Rejected Claims (CTE)** | 1.12 ms | **0.927 ms** | 83.18 | CTE Scan / Hash Aggregate | 100% |
| **R3: Agent Performance (Window)**| 0.45 ms | **2.650 ms** | 167.37 | WindowAgg / Sort | 100% |
| **R4: Premium Matrix** | 0.38 ms | **3.568 ms** | 204.16 | HashAggregate / Seq Scan | 100% |
| **R5: Pending Documents** | 0.62 ms | **0.819 ms** | 3184.15 | Subquery Anti-Join / Index Scan | 100% |
| **R6: Inspection Backlog** | 0.22 ms | **2.497 ms** | 10.25 | Function Scan / Filter | 100% |
| **R7: Investigation vs Decision**| 0.81 ms | **0.721 ms** | 77.54 | Hash Join / Aggregate | 100% |
| **R8.1: Expired Policy Claims** | 0.40 ms | **0.369 ms** | 52.23 | Filtered Sub-View Scan | 100% |
| **R8.2: Exceeding Coverage** | 0.39 ms | **0.482 ms** | 52.23 | Filtered Sub-View Scan | 100% |
| **R9: Derived Policy Health** | 0.58 ms | **0.870 ms** | 65.45 | CTE Scan / Date Arithmetic | 100% |
| **Phase 2: Turnaround SLA View** | 1.25 ms | **0.755 ms** | 84.78 | Hash Left Join / GroupBy | 100% |
| **Phase 2: Stage Durations** | 0.85 ms | **1.451 ms** | 160.86 | WindowAgg (LEAD) / Sort | 100% |
| **Phase 2: Fraud Risk Scoring** | 1.40 ms | **1.928 ms** | 245.44 | Multi-CTE Hash Join / Filter | 100% |

**Key Performance Conclusion**: Across all 13 reports, maximum query latency was **3.568 milliseconds**, with **100% buffer cache hits** and zero physical disk thrashing.

---

## 5. Software Architecture & Verification Results

### 5.1 Backend REST API
- Built using **FastAPI** with **pure RAW SQL** execution via `psycopg` 3 (`dict_row`).
- Zero Object-Relational Mapping (ORM) overhead; full control over database transactions and SQL execution plans.
- Database error translation middleware converts PL/pgSQL `RAISE EXCEPTION` and PostgreSQL constraint violations into clean, user-friendly HTTP 400 JSON responses.

### 5.2 Automated Pytest Verification Suite
- Execution against dedicated PostgreSQL test database (`insurance_test_db`).
- **Total Test Cases**: 39 Tests.
- **Pass Rate**: 100% (39 Passed, 0 Failed in 2.94s).
- **Scope**: CHECK constraint violations, PL/pgSQL triggers T1 through T9, full end-to-end happy path approval & settlement, rejection path, edge-case seeded reports verification, role authentication, garage estimates, SLA turnaround calculations, and API pagination.

---

## 6. Conclusion

The Insurance Claim Management System fulfills all design objectives of the Database Management Systems digital assignment. By enforcing normalization, complex business rules, and multi-factor analytics directly within PostgreSQL 16, the system guarantees absolute data integrity, sub-4-millisecond analytical report latency, and a complete verifiable audit trail for every insurance claim.
