# Database Data Dictionary
## Insurance Claim Management System (VIT DBMS Digital Assignment)

- **Database System:** PostgreSQL 16.x (Relational, 3NF Normalized)
- **Database Names:** `insurance_db` (Production / Development), `insurance_test_db` (Automated pytest suite)
- **Access Driver:** `psycopg` 3 (`dict_row`), RAW SQL Execution (No ORM)
- **Total Tables:** 17 Entities
- **Foreign Key Behavior:** Explicit `ON DELETE RESTRICT` on all 20 foreign key relationships to prevent orphan records.

---

## 1. Table Catalog

| # | Table Name | Primary Key | Description | Cardinality |
|---|------------|-------------|-------------|-------------|
| 1 | `customer` | `customer_id` | Policyholders and insured individuals | 1-M with `policy` |
| 2 | `agent` | `agent_id` | Certified insurance brokers/agents | 1-M with `policy` |
| 3 | `policy_type` | `type_id` | Insurance product categories (Motor, Health, Home, Life) | 1-M with `policy` |
| 4 | `policy` | `policy_no` | Underwritten policy contracts | 1-M with `beneficiary`, `premium_payment`, `asset` |
| 5 | `beneficiary` | `beneficiary_id` | Designated policy settlement nominees | M-1 with `policy` |
| 6 | `premium_payment`| `premium_id` | Inward premium installment transactions | M-1 with `policy` |
| 7 | `asset` | `asset_id` | Insurable subject matter (vehicle, home, life) | 1-M with `incident` |
| 8 | `incident` | `incident_id` | Accident, damage, or loss peril event | 1-M with `claim` |
| 9 | `employee` | `employee_id` | Claims department staff (Officer, Adjuster, Investigator, Manager) | 1-M with `claim`, `inspection` |
| 10| `claim` | `claim_id` | Indemnity claims filed for incident damage | 1-M with `document`, `inspection`, `investigation` |
| 11| `document` | `document_id`| Evidentiary records (FIR, bills, medical reports) | M-1 with `claim`, `employee` |
| 12| `inspection` | `inspection_id`| Technical damage appraisal by claims adjuster | 1-M with `assessment` |
| 13| `investigation`| `investigation_id`| Forensic fraud investigation reports | 1-M with `assessment` (optional) |
| 14| `assessment` | `assessment_id`| Quantified payable loss appraisal | 1-1 with `decision` |
| 15| `decision` | `decision_id`| Final adjudication outcome (APPROVED / REJECTED) | 1-0..1 with `payment`, `rejection` |
| 16| `payment` | `payment_id` | Settlement disbursement record for approved claims | M-1/1-1 with `decision` |
| 17| `rejection` | `rejection_id`| Repudiation notice and documented denial grounds | M-1/1-1 with `decision` |
| 18| `claim_status_history` | `history_id` | Phase 2: Chronological status audit trail | M-1 with `claim`, `employee` |
| 19| `service_provider` | `provider_id` | Phase 2: Authorized cashless network repairers/hospitals | 1-M with `repair_estimate` |
| 20| `repair_estimate` | `estimate_id` | Phase 2: Itemized motor/property damage quotes | M-1 with `claim`, `service_provider` |
| 21| `app_user` | `user_id` | Phase 2: Role-based platform stakeholder logins | 1-1 with `customer`, `agent`, `employee` |

---

## 2. Entity Specifications

### 2.1 `customer`
Represents policyholders and insured clients.
- **Primary Key:** `customer_id` (`SERIAL`)
- **Foreign Keys:** None

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `customer_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique customer surrogate identifier |
| `name` | `VARCHAR(100)` | `NO` | None | None | Full legal name of customer |
| `phone` | `VARCHAR(20)` | `NO` | None | None | Contact telephone number |
| `email` | `VARCHAR(100)` | `NO` | None | `UNIQUE` | Unique email address for notifications and policy communication |
| `address` | `TEXT` | `NO` | None | None | Residential / billing address |
| `created_at` | `TIMESTAMPTZ` | `NO` | `CURRENT_TIMESTAMP` | `[ADDED]` | Audit timestamp tracking customer account onboarding |

---

### 2.2 `agent`
Certified insurance sales agents authorized to distribute policies.
- **Primary Key:** `agent_id` (`SERIAL`)
- **Foreign Keys:** None

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `agent_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique agent identifier |
| `name` | `VARCHAR(100)` | `NO` | None | None | Full name of certified agent |
| `license_no` | `VARCHAR(50)` | `NO` | None | `UNIQUE` | Regulatory insurance agent broker license number |
| `contact` | `VARCHAR(50)` | `NO` | None | None | Official agent phone or email |

---

### 2.3 `policy_type`
Product lines of insurance offering standardized coverage terms.
- **Primary Key:** `type_id` (`SERIAL`)
- **Foreign Keys:** None

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `type_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique policy type identifier |
| `type_name` | `VARCHAR(50)` | `NO` | None | `UNIQUE` | Product line name (`Motor`, `Health`, `Home`, `Life`) |
| `base_premium_rate` | `NUMERIC(6,4)` | `NO` | None | `CHECK (>= 0)` | Standard baseline rate multiplier for premium calculation |

---

### 2.4 `policy`
Contract between the insured customer and insurance company.
- **Primary Key:** `policy_no` (`TEXT`) (Formatted as `'POL-YYYY-XXXXXX'`)
- **Foreign Keys:**
  - `customer_id` &rarr; `customer(customer_id)` (`ON DELETE RESTRICT`)
  - `agent_id` &rarr; `agent(agent_id)` (`ON DELETE RESTRICT`)
  - `type_id` &rarr; `policy_type(type_id)` (`ON DELETE RESTRICT`)

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `policy_no` | `TEXT` | `NO` | None | `PK` | Unique structured policy contract number (e.g. `POL-2025-000001`) |
| `customer_id` | `INT` | `NO` | None | `FK` | Reference to policyholder |
| `agent_id` | `INT` | `NO` | None | `FK` | Reference to selling agent |
| `type_id` | `INT` | `NO` | None | `FK` | Reference to insurance product category |
| `start_date` | `DATE` | `NO` | None | None | Coverage policy inception date |
| `end_date` | `DATE` | `NO` | None | `CHECK (end_date > start_date)` | Coverage policy expiration date |
| `sum_insured` | `NUMERIC(12,2)` | `NO` | None | `CHECK (sum_insured > 0)` | Maximum insurance indemnification limit |
| `status` | `VARCHAR(20)` | `NO` | `'ACTIVE'` | `CHECK (status IN ('ACTIVE', 'EXPIRED', 'LAPSED', 'CANCELLED'))` | Contract lifecycle status |

---

### 2.5 `beneficiary`
Nominated individuals entitled to receive policy payouts upon claim settlement.
- **Primary Key:** `beneficiary_id` (`SERIAL`)
- **Foreign Keys:**
  - `policy_no` &rarr; `policy(policy_no)` (`ON DELETE RESTRICT`)
- **Trigger Enforced:** Trigger **T1** guarantees $\sum \text{share\_percent} \le 100.00\%$ per policy.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `beneficiary_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique beneficiary surrogate key |
| `policy_no` | `TEXT` | `NO` | None | `FK` | Associated policy number |
| `name` | `VARCHAR(100)` | `NO` | None | None | Beneficiary legal name |
| `relationship` | `VARCHAR(50)` | `NO` | None | None | Relationship to policyholder (Spouse, Child, Parent, etc.) |
| `share_percent` | `NUMERIC(5,2)` | `NO` | None | `CHECK (> 0 AND <= 100.00)` | Entitlement share percentage |

---

### 2.6 `premium_payment`
Financial premium inflows received for an active policy.
- **Primary Key:** `premium_id` (`SERIAL`)
- **Foreign Keys:**
  - `policy_no` &rarr; `policy(policy_no)` (`ON DELETE RESTRICT`)

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `premium_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique payment transaction identifier |
| `policy_no` | `TEXT` | `NO` | None | `FK` | Target policy number |
| `payment_date` | `DATE` | `NO` | `CURRENT_DATE` | None | Date premium installment was received |
| `amount` | `NUMERIC(12,2)` | `NO` | None | `CHECK (amount > 0)` | Monetary premium installment amount |
| `mode` | `VARCHAR(20)` | `NO` | None | `CHECK (mode IN ('CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE'))` | Remittance payment channel |

---

### 2.7 `asset`
Tangible or insurable entity covered under an insurance policy.
- **Primary Key:** `asset_id` (`SERIAL`)
- **Foreign Keys:**
  - `policy_no` &rarr; `policy(policy_no)` (`ON DELETE RESTRICT`)

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `asset_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique asset record identifier |
| `policy_no` | `TEXT` | `NO` | None | `FK` | Associated policy schedule contract |
| `asset_type` | `VARCHAR(50)` | `NO` | None | None | Classification (`Vehicle`, `Property`, `Individual Life`, `Electronics`) |
| `description` | `TEXT` | `NO` | None | None | Detailed specifications (VIN, registration, property address) |
| `value` | `NUMERIC(12,2)` | `NO` | None | `CHECK (value >= 0)` | Declared asset market/replacement valuation |

---

### 2.8 `incident`
The physical peril, accident, or casualty event that befell an insured asset.
- **Primary Key:** `incident_id` (`SERIAL`)
- **Foreign Keys:**
  - `asset_id` &rarr; `asset(asset_id)` (`ON DELETE RESTRICT`)

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `incident_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique incident identifier |
| `asset_id` | `INT` | `NO` | None | `FK` | Asset that incurred damage or peril |
| `incident_date` | `DATE` | `NO` | None | None | Exact date accident or loss event occurred |
| `incident_type` | `VARCHAR(50)` | `NO` | None | None | Peril classification (`Collision`, `Theft`, `Water Damage`, `Hospitalization`) |
| `location` | `VARCHAR(200)` | `NO` | None | None | Physical location or city where incident transpired |

---

### 2.9 `employee`
Company staff members operating across the claims management lifecycle.
- **Primary Key:** `employee_id` (`SERIAL`)
- **Foreign Keys:** None

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `employee_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique internal employee staff identifier |
| `name` | `VARCHAR(100)` | `NO` | None | None | Employee full name |
| `role` | `VARCHAR(30)` | `NO` | None | `CHECK (role IN ('CLAIMS_OFFICER', 'ADJUSTER', 'INVESTIGATOR', 'MANAGER'))` | Workflow role specialization |
| `branch` | `VARCHAR(100)` | `NO` | None | None | Regional claims branch office |

---

### 2.10 `claim`
Formal indemnification claim initiated by a policyholder.
- **Primary Key:** `claim_id` (`SERIAL`)
- **Foreign Keys:**
  - `incident_id` &rarr; `incident(incident_id)` (`ON DELETE RESTRICT`)
  - `employee_id` &rarr; `employee(employee_id)` (`ON DELETE RESTRICT`)
- **Trigger Enforced:**
  - **T2:** `filed_date >= incident.incident_date`
  - **T7:** Automatic status synchronization from downstream events

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `claim_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique claim file number |
| `incident_id` | `INT` | `NO` | None | `FK` | Incurred incident record |
| `employee_id` | `INT` | `NO` | None | `FK` | Primary handling claims officer (`NOT NULL`) |
| `filed_date` | `DATE` | `NO` | `CURRENT_DATE` | None | Formal date claim was lodged |
| `claimed_amount` | `NUMERIC(12,2)` | `NO` | None | `CHECK (claimed_amount > 0)` | Amount requested by claimant |
| `status` | `VARCHAR(30)` | `NO` | `'SUBMITTED'` | `CHECK (status IN ('SUBMITTED', 'DOCUMENTS_PENDING', 'UNDER_INSPECTION', 'UNDER_INVESTIGATION', 'ASSESSED', 'APPROVED', 'REJECTED', 'SETTLED'))` | Current lifecycle state |

---

### 2.11 `document`
Evidentiary files uploaded in support of a filed claim.
- **Primary Key:** `document_id` (`SERIAL`)
- **Foreign Keys:**
  - `claim_id` &rarr; `claim(claim_id)` (`ON DELETE RESTRICT`)
  - `verified_by` &rarr; `employee(employee_id)` (`ON DELETE RESTRICT`, `NULLABLE`)
- **Trigger Enforced:** **T7** transitions claim status to `DOCUMENTS_PENDING` upon inserting unverified records.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `document_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique document identifier |
| `claim_id` | `INT` | `NO` | None | `FK` | Parent claim record |
| `doc_type` | `VARCHAR(50)` | `NO` | None | None | Document category (`FIR`, `Repair Estimate`, `Medical Bill`, `Death Certificate`, `Photo`) |
| `upload_date` | `DATE` | `NO` | `CURRENT_DATE` | None | Date document was uploaded |
| `verification_status`| `VARCHAR(20)`| `NO` | `'PENDING'` | `[ADDED] CHECK IN ('PENDING', 'VERIFIED', 'REJECTED')` | Verification stage |
| `verified_by` | `INT` | `YES`| `NULL` | `[ADDED] FK` | Employee who audited and validated the document |

---

### 2.12 `inspection`
Technical loss appraisal conducted on-site or remotely by a licensed loss adjuster.
- **Primary Key:** `inspection_id` (`SERIAL`)
- **Foreign Keys:**
  - `claim_id` &rarr; `claim(claim_id)` (`ON DELETE RESTRICT`)
  - `employee_id` &rarr; `employee(employee_id)` (`ON DELETE RESTRICT`)
- **Trigger Enforced:** **T7** transitions claim status to `UNDER_INSPECTION` upon inspection creation.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `inspection_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique inspection report identifier |
| `claim_id` | `INT` | `NO` | None | `FK` | Parent claim record |
| `employee_id` | `INT` | `NO` | None | `FK` | Loss adjuster who surveyed the damages |
| `findings` | `TEXT` | `NO` | None | None | Technical narrative and physical damage findings |
| `inspection_date`| `DATE` | `NO` | `CURRENT_DATE` | `[ADDED]` | Date survey was conducted |

---

### 2.13 `investigation`
Forensic inquiry conducted by specialized claims investigators when fraud or misrepresentation is suspected.
- **Primary Key:** `investigation_id` (`SERIAL`)
- **Foreign Keys:**
  - `claim_id` &rarr; `claim(claim_id)` (`ON DELETE RESTRICT`)
- **Trigger Enforced:**
  - **T4:** Blocks any decision from being rendered on a claim while `closed_date IS NULL`.
  - **T7:** Transitions claim status to `UNDER_INVESTIGATION` when opened.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `investigation_id`| `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique investigation case identifier |
| `claim_id` | `INT` | `NO` | None | `FK` | Target claim record |
| `reason` | `TEXT` | `NO` | None | None | Specific grounds or red flags prompting fraud inquiry |
| `outcome` | `TEXT` | `YES`| `NULL` | None | Concluding findings (`CLEARED`, `CONFIRMED_FRAUD`, `INCONCLUSIVE`) |
| `opened_date` | `DATE` | `NO` | `CURRENT_DATE` | `[ADDED]` | Date fraud case was initiated |
| `closed_date` | `DATE` | `YES`| `NULL` | `[ADDED]` | Date investigation concluded (NULL while active) |

---

### 2.14 `assessment`
Quantified appraisal of admissible financial loss formulated from inspection and investigation findings.
- **Primary Key:** `assessment_id` (`SERIAL`)
- **Foreign Keys:**
  - `inspection_id` &rarr; `inspection(inspection_id)` (`ON DELETE RESTRICT`, `NOT NULL`)
  - `investigation_id` &rarr; `investigation(investigation_id)` (`ON DELETE RESTRICT`, `NULLABLE`)
- **Trigger Enforced:**
  - **T3:** Enforces that `investigation_id` (if specified) belongs to the exact same `claim_id` as `inspection_id`.
  - **T7:** Transitions claim status to `ASSESSED`.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `assessment_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique loss assessment identifier |
| `inspection_id` | `INT` | `NO` | None | `FK` | Primary inspection report |
| `investigation_id`| `INT` | `YES`| `NULL` | `FK` | Optional corroborating investigation record |
| `assessed_amount`| `NUMERIC(12,2)` | `NO` | None | `CHECK (assessed_amount >= 0)` | Net recommended payable indemnification |
| `assessment_date`| `DATE` | `NO` | `CURRENT_DATE` | `[ADDED]` | Date assessment was completed |

---

### 2.15 `decision`
Managerial adjudication determining whether to approve or reject the assessed claim.
- **Primary Key:** `decision_id` (`SERIAL`)
- **Foreign Keys:**
  - `assessment_id` &rarr; `assessment(assessment_id)` (`ON DELETE RESTRICT`, `UNIQUE`, `NOT NULL`)
- **Trigger Enforced:**
  - **T4:** Blocks decisions if an open investigation (`closed_date IS NULL`) exists on the claim.
  - **T7:** Transitions claim status to `APPROVED` or `REJECTED`.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `decision_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique decision adjudication identifier |
| `assessment_id` | `INT` | `NO` | None | `FK`, `UNIQUE` | 1-to-1 relationship with assessment |
| `outcome` | `VARCHAR(20)` | `NO` | None | `CHECK (outcome IN ('APPROVED', 'REJECTED'))` | Managerial adjudication outcome |
| `decision_date` | `DATE` | `NO` | `CURRENT_DATE` | None | Date adjudication was finalized |

---

### 2.16 `payment`
Disbursement record documenting financial compensation settled to the claimant or beneficiary.
- **Primary Key:** `payment_id` (`SERIAL`)
- **Foreign Keys:**
  - `decision_id` &rarr; `decision(decision_id)` (`ON DELETE RESTRICT`, `UNIQUE`)
- **Trigger Enforced:**
  - **T5:** Requires `decision.outcome = 'APPROVED'` and forbids existence of `rejection`.
  - **T6:** Enforces that `amount_paid <= LEAST(assessed_amount, policy.sum_insured)`.
  - **T7:** Transitions claim status to `SETTLED`.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `payment_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique payment remittance record identifier |
| `decision_id` | `INT` | `NO` | None | `FK`, `UNIQUE` | Approved decision record |
| `amount_paid` | `NUMERIC(12,2)` | `NO` | None | `CHECK (amount_paid > 0)` | Net indemnification amount disbursed |
| `payment_date` | `DATE` | `NO` | `CURRENT_DATE` | None | Date funds were transferred |

---

### 2.17 `rejection`
Repudiation notice documenting explicit business and legal reasons for claim denial.
- **Primary Key:** `rejection_id` (`SERIAL`)
- **Foreign Keys:**
  - `decision_id` &rarr; `decision(decision_id)` (`ON DELETE RESTRICT`, `UNIQUE`)
- **Trigger Enforced:**
  - **T5:** Requires `decision.outcome = 'REJECTED'` and forbids existence of `payment`.

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `rejection_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Unique rejection notice identifier |
| `decision_id` | `INT` | `NO` | None | `FK`, `UNIQUE` | Rejected decision record |
| `reason` | `TEXT` | `NO` | None | None | Explicit denial rationale |

---

## 3. Database Triggers (PL/pgSQL Business Rule Enforcement)

| Trigger Name | Target Table | Timing & Event | Trigger Function | Business Rule Enforced |
|--------------|--------------|----------------|------------------|-------------------------|
| `trg_check_beneficiary_shares` | `beneficiary` | `BEFORE INSERT OR UPDATE` | `fn_check_beneficiary_shares()` | **T1:** Beneficiary share allocation percentages for any single policy contract must never sum to greater than 100.00%. |
| `trg_check_claim_filed_date` | `claim` | `BEFORE INSERT OR UPDATE` | `fn_check_claim_filed_date()` | **T2:** A claim's `filed_date` cannot precede its associated `incident_date`. Retroactive filings are rejected. |
| `trg_check_assessment_claim_match` | `assessment` | `BEFORE INSERT OR UPDATE` | `fn_check_assessment_claim_match()` | **T3:** If `assessment.investigation_id` is supplied, it must belong to the exact same `claim_id` as `assessment.inspection_id`. |
| `trg_check_decision_prerequisites` | `decision` | `BEFORE INSERT OR UPDATE` | `fn_check_decision_prerequisites()` | **T4:** Prevents rendering any decision on a claim while an active investigation (`closed_date IS NULL`) remains open. |
| `trg_check_payment_decision` | `payment` | `BEFORE INSERT OR UPDATE` | `fn_check_payment_decision()` | **T5A:** Payout may only reference a decision where `outcome = 'APPROVED'`. Forbids payout if a rejection row exists. |
| `trg_check_rejection_decision` | `rejection` | `BEFORE INSERT OR UPDATE` | `fn_check_rejection_decision()` | **T5B:** Repudiation may only reference a decision where `outcome = 'REJECTED'`. Forbids rejection if a payment row exists. |
| `trg_check_payment_amount_limit` | `payment` | `BEFORE INSERT OR UPDATE` | `fn_check_payment_amount_limit()` | **T6:** Payout amount cannot exceed $\min(\text{assessed\_amount}, \text{sum\_insured})$. Overpayment is blocked at database level. |
| `trg_sync_claim_status_document` | `document` | `AFTER INSERT` | `fn_sync_claim_status_from_document()` | **T7A:** If a document is inserted with `verification_status = 'PENDING'`, advances claim status to `DOCUMENTS_PENDING` (if previously `SUBMITTED`). |
| `trg_sync_claim_status_inspection` | `inspection` | `AFTER INSERT` | `fn_sync_claim_status_from_inspection()` | **T7B:** Auto-synchronizes claim status to `UNDER_INSPECTION`. |
| `trg_sync_claim_status_investigation` | `investigation` | `AFTER INSERT` | `fn_sync_claim_status_from_investigation()` | **T7C:** Auto-synchronizes claim status to `UNDER_INVESTIGATION`. |
| `trg_sync_claim_status_assessment` | `assessment` | `AFTER INSERT` | `fn_sync_claim_status_from_assessment()` | **T7D:** Auto-synchronizes claim status to `ASSESSED`. |
| `trg_sync_claim_status_decision` | `decision` | `AFTER INSERT` | `fn_sync_claim_status_from_decision()` | **T7E:** Auto-synchronizes claim status to `APPROVED` or `REJECTED` depending on decision outcome. |
| `trg_sync_claim_status_payment` | `payment` | `AFTER INSERT` | `fn_sync_claim_status_from_payment()` | **T7F:** Auto-synchronizes claim status to `SETTLED`. |

---

## 4. Database Indexes (Performance Optimization)

### 4.1 Foreign Key Reference Indexes
Every foreign key column in the schema is backed by a dedicated B-Tree index:
- `idx_policy_customer_id` on `policy(customer_id)`
- `idx_policy_agent_id` on `policy(agent_id)`
- `idx_policy_type_id` on `policy(type_id)`
- `idx_beneficiary_policy_no` on `beneficiary(policy_no)`
- `idx_premium_payment_policy_no` on `premium_payment(policy_no)`
- `idx_asset_policy_no` on `asset(policy_no)`
- `idx_incident_asset_id` on `incident(asset_id)`
- `idx_claim_incident_id` on `claim(incident_id)`
- `idx_claim_employee_id` on `claim(employee_id)`
- `idx_document_claim_id` on `document(claim_id)`
- `idx_document_verified_by` on `document(verified_by)`
- `idx_inspection_claim_id` on `inspection(claim_id)`
- `idx_inspection_employee_id` on `inspection(employee_id)`
- `idx_investigation_claim_id` on `investigation(claim_id)`
- `idx_assessment_inspection_id` on `assessment(inspection_id)`
- `idx_assessment_investigation_id` on `assessment(investigation_id)`
- `idx_decision_assessment_id` on `decision(assessment_id)`
- `idx_payment_decision_id` on `payment(decision_id)`
- `idx_rejection_decision_id` on `rejection(decision_id)`

### 4.2 Workflow & High-Frequency Filter Indexes
- `idx_claim_status` on `claim(status)`: Speeds up dashboard aggregation and workflow queue filtering.
- `idx_claim_filed_date` on `claim(filed_date)`: Accelerates SLA aging queries in `fn_claims_awaiting_inspection`.
- `idx_policy_status` on `policy(status)`: Optimizes policy inventory filters and status refresh routines.
- `idx_policy_end_date` on `policy(end_date)`: Accelerates temporal expiration scans in `v_claim_eligibility`.
- `idx_premium_payment_payment_date` on `premium_payment(payment_date)`: Optimizes monthly financial rollups in `v_premium_collection`.

---

## 5. Analytical Views and Stored Functions

| Object Name | Type | Purpose | Advanced SQL Features Employed |
|-------------|------|---------|--------------------------------|
| `v_claim_eligibility` | `VIEW` | R1: Evaluates claim temporal coverage validity and sum insured limits. | Four-way join (`claim` &rarr; `incident` &rarr; `asset` &rarr; `policy`), `CASE` expressions |
| `v_rejected_claim_analysis` | `VIEW` | R2: Groups repudiated claims by handling claims officer and denial rationale. | Common Table Expression (`WITH rejected_claim_details AS (...)`), multiple aggregations |
| `v_agent_performance` | `VIEW` | R3: Computes total policies sold and premium collected per agent. | `LEFT JOIN` with `COALESCE`, Window Function `DENSE_RANK() OVER (ORDER BY ...)` |
| `v_premium_collection` | `VIEW` | R4: Revenue collection matrix aggregated by calendar month, product, and payment channel. | `TO_CHAR(payment_date, 'YYYY-MM')`, multi-dimensional grouping |
| `v_claims_pending_documents` | `VIEW` | R5: Identifies claims delayed due to unverified or missing documents. | Correlated nested scalar subqueries in `SELECT`, subquery in `WHERE` clause |
| `fn_claims_awaiting_inspection(INT)` | `FUNCTION` | R6: Parameterized table function retrieving uninspected claims older than $N$ days. | Dynamic date arithmetic `(CURRENT_DATE - filed_date)`, `NOT EXISTS` anti-join |
| `v_claims_awaiting_inspection` | `VIEW` | R6: Default 7-day SLA aging backlog view over `fn_claims_awaiting_inspection(7)`. | Function wrapping view |
| `v_investigation_vs_decision` | `VIEW` | R7: Cross-tabulates fraud investigation outcomes against final adjudication decisions. | Multi-table outer joins, two-dimensional aggregation |
| `v_expired_policy_claims` | `VIEW` | R8.1: Filters claims where incident date was after policy expiration. | Sub-view filtering over `v_claim_eligibility` |
| `v_claims_exceeding_coverage` | `VIEW` | R8.2: Filters claims where claimed amount exceeded policy sum insured. | Sub-view filtering over `v_claim_eligibility` |
| `v_policy_status_derived` | `VIEW` | R9: Derives policy health based on expiration date and 90-day premium payment recency. | Common Table Expression, `INTERVAL '90 days'` date arithmetic |
| `refresh_policy_status()` | `FUNCTION` | R9: Executes batch synchronization updating `policy.status` to match derived health. | `UPDATE ... FROM ... WHERE ...` with row count return |
| `v_claim_turnaround_sla` | `VIEW` | Phase 2: Analyzes milestone elapsed times and detects SLA target breaches. | Common Table Expression, date arithmetic, multi-level conditional flags |
| `v_stage_duration_analysis` | `VIEW` | Phase 2: Calculates average, min, and max days claims spend in each lifecycle workflow stage. | Window Function `LEAD() OVER (...)`, epoch conversion and duration aggregation |
| `v_fraud_scoring` | `VIEW` | Phase 2: Multi-factor quantitative fraud risk scoring algorithm (0 to 100). | Multiple CTEs, self-joins on historical policyholder claims, composite scoring |

---

## 6. Phase 2 Entity Specifications

### 6.1 `claim_status_history`
Chronological audit log tracking state transitions across claim lifecycle.
- **Primary Key:** `history_id` (`SERIAL`)
- **Foreign Keys:** `claim_id` REFERENCES `claim(claim_id)` ON DELETE CASCADE, `changed_by` REFERENCES `employee(employee_id)` ON DELETE SET NULL

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `history_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Audit entry unique surrogate identifier |
| `claim_id` | `INT` | `NO` | None | `FK` | Associated claim being tracked |
| `old_status` | `VARCHAR(30)` | `YES` | None | None | Previous status (`NULL` upon initial filing) |
| `new_status` | `VARCHAR(30)` | `NO` | None | None | New status transition target |
| `changed_at` | `TIMESTAMPTZ` | `NO` | `CURRENT_TIMESTAMP` | None | Exact timestamp transition occurred |
| `changed_by` | `INT` | `YES` | None | `FK` | Claims personnel authorizing or logging transition |
| `remarks` | `TEXT` | `YES` | None | None | Contextual audit notes |

---

### 6.2 `service_provider`
Authorized network partner garages, body shops, hospitals, and repairers.
- **Primary Key:** `provider_id` (`SERIAL`)
- **Foreign Keys:** None

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `provider_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Provider surrogate identifier |
| `name` | `VARCHAR(150)` | `NO` | None | None | Registered legal facility name |
| `provider_type`| `VARCHAR(50)` | `NO` | None | `CHECK` | Category: `GARAGE`, `HOSPITAL`, `DIAGNOSTIC_CENTER`, `CONTRACTOR` |
| `license_no` | `VARCHAR(50)` | `NO` | None | `UNIQUE` | State trade / operating license identifier |
| `city` | `VARCHAR(100)` | `NO` | None | None | Operational municipal location |
| `contact` | `VARCHAR(50)` | `NO` | None | None | Official dispatch contact phone |
| `is_network_partner` | `BOOLEAN` | `NO` | `TRUE` | None | Cashless settlement eligibility indicator |

---

### 6.3 `repair_estimate`
Itemized repair quotes submitted by service providers for motor/property claims.
- **Primary Key:** `estimate_id` (`SERIAL`)
- **Foreign Keys:** `claim_id` REFERENCES `claim(claim_id)` ON DELETE CASCADE, `provider_id` REFERENCES `service_provider(provider_id)` ON DELETE RESTRICT

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `estimate_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | Estimate surrogate identifier |
| `claim_id` | `INT` | `NO` | None | `FK` | Subject claim |
| `provider_id` | `INT` | `NO` | None | `FK` | Facility issuing quotation |
| `parts_cost` | `NUMERIC(12,2)` | `NO` | None | `CHECK >= 0`| Replacement parts component cost |
| `labor_cost` | `NUMERIC(12,2)` | `NO` | None | `CHECK >= 0`| Fitting and service labor cost |
| `total_estimate` | `NUMERIC(12,2)` | `NO` | `GENERATED` | `STORED` | Computed total (`parts_cost + labor_cost`) |
| `estimate_date` | `DATE` | `NO` | `CURRENT_DATE` | None | Date quotation generated |
| `status` | `VARCHAR(20)` | `NO` | `'SUBMITTED'` | `CHECK` | State: `SUBMITTED`, `APPROVED`, `REJECTED`, `ADJUSTED` |

---

### 6.4 `app_user`
Role-based authentication entity mapping platform accounts to stakeholders.
- **Primary Key:** `user_id` (`SERIAL`)
- **Foreign Keys:** `customer_id` REFERENCES `customer`, `agent_id` REFERENCES `agent`, `employee_id` REFERENCES `employee`

| Column | Data Type | Nullable | Default | Constraints | Description |
|--------|-----------|----------|---------|-------------|-------------|
| `user_id` | `INT` (`SERIAL`) | `NO` | `nextval(...)` | `PK` | User surrogate identifier |
| `username` | `VARCHAR(50)` | `NO` | None | `UNIQUE` | Platform login identifier |
| `password_hash`| `VARCHAR(255)`| `NO` | None | None | Standard SHA-256 password digest |
| `role` | `VARCHAR(30)` | `NO` | None | `CHECK` | Role: `CUSTOMER`, `AGENT`, `CLAIMS_OFFICER`, `MANAGER` |
| `customer_id` | `INT` | `YES` | None | `FK` | Populated for `CUSTOMER` role |
| `agent_id` | `INT` | `YES` | None | `FK` | Populated for `AGENT` role |
| `employee_id` | `INT` | `YES` | None | `FK` | Populated for `CLAIMS_OFFICER` and `MANAGER` roles |
| `created_at` | `TIMESTAMPTZ` | `NO` | `CURRENT_TIMESTAMP` | None | Account creation timestamp |

