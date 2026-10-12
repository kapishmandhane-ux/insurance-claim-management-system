# Architecture Assumptions & Design Rationale

**Project**: Insurance Claim Management System (DBMS Digital Assignment)  
**Institution**: Vellore Institute of Technology  
**Database**: PostgreSQL 16 (Relational Engine enforcing 3NF and business rules)  

---

## 1. Explicit Column Additions (`[ADDED]`)
As noted in the assignment brief, certain entity attributes were implied by the claim lifecycle or reports but omitted from the raw entity list. These columns have been incorporated and are documented below:

| Entity | Column Added | Data Type | Business Justification & Rationale |
| :--- | :--- | :--- | :--- |
| `customer` | `created_at` | `TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP` | Tracks customer onboarding history and chronological audit trail. |
| `document` | `verification_status` | `VARCHAR(20) DEFAULT 'PENDING'` | Required to implement the document verification workflow state transition (`PENDING` &rarr; `VERIFIED` / `REJECTED`) and drives view `v_claims_pending_documents`. |
| `document` | `verified_by` | `INT NULL REFERENCES employee(employee_id)` | Identifies the Claims Officer responsible for validating document authenticity and admissibility. |
| `inspection` | `inspection_date` | `DATE DEFAULT CURRENT_DATE` | Tracks when the physical damage assessment was executed; required for aging metrics. |
| `investigation`| `opened_date` | `DATE DEFAULT CURRENT_DATE` | Establishes when a suspected fraud inquiry began. |
| `investigation`| `closed_date` | `DATE NULL` | Explicit flag for ongoing vs. concluded investigations. Used by Trigger T4 to block adjudication decisions while `closed_date IS NULL`. |
| `assessment` | `assessment_date` | `DATE DEFAULT CURRENT_DATE` | Records the timestamp when quantified appraisal was finalized. |

---

## 2. Business Rules & Trigger Design Assumptions

### T1: Beneficiary Shares Allocation Cap
- **Rule**: Sum of `share_percent` for any single `policy_no` must not exceed `100.00%`.
- **Implementation**: Trigger `fn_check_beneficiary_shares` runs `BEFORE INSERT OR UPDATE ON beneficiary`. It sums all existing share percentages for the policy (excluding the current row if updating) and raises an exception if the resulting sum exceeds `100.00`.
- **Assumption**: A policy may have an allocated beneficiary sum of less than 100% while additional nominees are being added, but can never exceed 100.00%.

### T2: Claim Filing Chronology Rule
- **Rule**: A claim's `filed_date` must be `>=` its associated incident's `incident_date`.
- **Implementation**: Trigger `fn_check_claim_filed_date` runs `BEFORE INSERT OR UPDATE ON claim`. It queries `incident.incident_date` and blocks filing if `filed_date < incident_date`.

### T3: Assessment Cross-Entity Coherence Rule
- **Rule**: If `assessment.investigation_id` is set, it must belong to the exact same claim as `assessment.inspection_id`.
- **Implementation**: Trigger `fn_check_assessment_claim_match` queries both `inspection.claim_id` and `investigation.claim_id`, ensuring referential consistency across parallel inspection and fraud investigation branches.

### T4: Decision Prerequisite & Open Investigation Guard
- **Rule**: A decision cannot exist without an assessment (guaranteed by `NOT NULL` FK), and decisions for claims with open investigations (`closed_date IS NULL`) must be blocked.
- **Implementation**: Trigger `fn_check_decision_investigation_closed` runs `BEFORE INSERT OR UPDATE ON decision`. It looks up the claim via the linked assessment/inspection and raises an exception if any investigation on that claim has `closed_date IS NULL`.

### T5: Payment & Rejection Mutual Exclusivity and Outcome Verification
- **Rule**: `payment` can only reference an `APPROVED` decision; `rejection` can only reference a `REJECTED` decision. A single decision can never have both.
- **Implementation**:
  - `fn_check_payment_decision`: Verifies decision `outcome = 'APPROVED'` and checks `NOT EXISTS (SELECT 1 FROM rejection WHERE decision_id = NEW.decision_id)`.
  - `fn_check_rejection_decision`: Verifies decision `outcome = 'REJECTED'` and checks `NOT EXISTS (SELECT 1 FROM payment WHERE decision_id = NEW.decision_id)`.
  - Both tables enforce a `UNIQUE` foreign key on `decision_id`, ensuring a 1:0..1 relationship.

### T6: Payment Ceiling Rule
- **Rule**: `payment.amount_paid` must be `<= LEAST(assessed_amount, policy.sum_insured)`.
- **Implementation**: Trigger `fn_check_payment_amount` runs `BEFORE INSERT OR UPDATE ON payment`. It traverses `decision` &rarr; `assessment` &rarr; `inspection` &rarr; `claim` &rarr; `incident` &rarr; `asset` &rarr; `policy` to compare `amount_paid` against `LEAST(assessed_amount, sum_insured)`.

### T7: Automated Claim Status Synchronization
- **Rule**: Claim status automatically reflects progress in the workflow:
  - Document inserted with `PENDING` &rarr; status updates to `DOCUMENTS_PENDING` (if currently `SUBMITTED`).
  - Inspection inserted &rarr; status updates to `UNDER_INSPECTION`.
  - Investigation inserted &rarr; status updates to `UNDER_INVESTIGATION`.
  - Assessment inserted &rarr; status updates to `ASSESSED`.
  - Decision inserted with `APPROVED` &rarr; status updates to `APPROVED`; `REJECTED` &rarr; updates to `REJECTED`.
  - Payment inserted &rarr; status updates to `SETTLED`.
- **Implementation**: Standard `AFTER INSERT` triggers on each respective workflow table update the parent `claim.status` column.

---

## 3. Coverage & Eligibility Handling
- **Critical Architectural Design**: As mandated by the digital assignment, claims with incident dates outside policy active periods or claimed amounts exceeding coverage are **NOT blocked at the schema constraint level**.
- Instead, claims are stored in the database and flagged via analytical views `v_claim_eligibility`, `v_expired_policy_claims`, and `v_claims_exceeding_coverage`. This preserves auditability and enables forensic reporting on fraudulent or non-compliant claims.

---

## 4. Policy Number Generation
- **Format**: `POL-YYYY-XXXXXX` (e.g., `POL-2025-000001`).
- **Implementation**: Backed by a dedicated PostgreSQL sequence `policy_no_seq`. When creating policies via the backend API, the sequence provides the numeric counter, prefixed by `POL-` and the issuance year.

---

## 5. PostgreSQL Portability Notes
The relational schema adheres closely to ANSI SQL standards. The few PostgreSQL-specific features utilized are:
1. **PL/pgSQL Trigger Engine**: Used for procedural constraint enforcement (T1-T7) where standard SQL `CHECK` subqueries are not supported.
2. **`TIMESTAMPTZ` Data Type**: Uses PostgreSQL `TIMESTAMP WITH TIME ZONE` for global audit timestamps (`customer.created_at`). In portable SQL-92, this maps to `TIMESTAMP`.
3. **Date Arithmetic & Interval Calculations**: `CURRENT_DATE - c.filed_date` and `+ INTERVAL '90 days'` used in aging views R6 and R9. In standard SQL, this corresponds to `DATEDIFF` or `INTERVAL` arithmetic.
4. **`pg_get_serial_sequence`**: Used in bulk seed synchronization to advance sequence counters to maximum primary keys. In other RDBMS (e.g., Oracle or MySQL), auto-increment columns or sequence updates vary.

---

## 6. Phase 2 Architecture & Entity Additions

To deliver enterprise capabilities (Audit trails, Motor repair network, RBAC security, Turnaround SLA, and Fraud analytics), the following tables and business rules were incorporated in Phase 2:

### 6.1 Entity Additions

| Entity | Purpose & Business Justification | Key Constraints & Integrity Rules |
| :--- | :--- | :--- |
| `claim_status_history` | Immutable chronological audit trail of all lifecycle status transitions (`SUBMITTED` &rarr; `SETTLED`). | Trigger `trg_log_claim_status_change` fires `AFTER INSERT OR UPDATE OF status ON claim`. References `claim` (ON DELETE CASCADE) and `employee` (ON DELETE SET NULL). |
| `service_provider` | Directory of authorized cashless network repair facilities, garages, and medical centers. | `license_no` UNIQUE, `provider_type` restricted to `('GARAGE', 'HOSPITAL', 'DIAGNOSTIC_CENTER', 'CONTRACTOR')`. |
| `repair_estimate` | Itemized repair quotes submitted by service providers for motor/property claims. | Generated column `total_estimate` (`parts_cost + labor_cost`), `parts_cost >= 0`, `labor_cost >= 0`. References `claim` and `service_provider`. |
| `app_user` | Role-based stakeholder authentication repository for Customers, Agents, Claims Officers, and Managers. | `username` UNIQUE, `password_hash` stores standard SHA-256 digests. Multi-tenant XOR constraint ensures customer role maps to `customer_id`, agent to `agent_id`, officer/manager to `employee_id`. |

### 6.2 Assessment Link to Motor Estimates & Ceiling Rule
- **Addition**: Added optional column `estimate_id INT NULL REFERENCES repair_estimate(estimate_id)` to `assessment`.
- **Trigger `fn_check_assessment_estimate_match`**:
  - Enforces that if `estimate_id` is supplied, the repair estimate's `claim_id` must match the assessment inspection's `claim_id`.
  - Enforces that `assessed_amount <= repair_estimate.total_estimate`, preventing adjusters from approving payouts higher than verified garage repair quotations.

### 6.3 SLA & Turnaround Design Assumptions
- **Target SLAs**:
  - Filing to Inspection: Target &le; 7 days (`days_filing_to_inspection > 7` &rarr; `inspection_sla_breached`).
  - Inspection to Assessment: Target &le; 5 days.
  - Assessment to Decision: Target &le; 3 days (`days_assessment_to_decision > 3` &rarr; `decision_sla_breached`).
  - Total Lifecycle Settlement: Target &le; 30 days (`total_lifecycle_days > 30` &rarr; `settlement_sla_breached`).
- Claims exceeding 20 days without resolution are designated `AT_RISK`; those exceeding 30 days or milestone targets are marked `BREACHED`.

### 6.4 Multi-Factor Fraud Risk Scoring Formula (`v_fraud_scoring`)
- Evaluates 5 orthogonal forensic dimensions:
  1. **Early Loss Flag (+30 pts)**: Incident occurs within 30 days of policy inception (`incident_date - start_date <= 30`).
  2. **High Severity Ratio (+25 pts)**: Claimed amount &ge; 85% of policy sum insured.
  3. **Frequent Claimant (+25 pts)**: Same policyholder filed &ge; 2 claims in the preceding 365 days.
  4. **Document Anomaly (+15 pts)**: Evidentiary document rejected during officer review.
  5. **Coverage Exceeded (+20 pts)**: Claimed amount exceeds policy sum insured.
- Total score is capped at `100` and categorized into tiers: `LOW` (<25), `MEDIUM` (25-49), `HIGH` (50-74), and `CRITICAL` (&ge;75).

