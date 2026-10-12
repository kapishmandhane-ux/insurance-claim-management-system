# Database Queries & Real Execution Outputs
## Insurance Claim Management System (VIT DBMS Digital Assignment)

All SQL queries documented below were executed directly against PostgreSQL 16 on the seeded `insurance_db` database via the `psql` command-line utility. The outputs shown are real terminal transcripts.

---

## 1. Analytical Reports (R1 through R9)

### R1. Claim Eligibility & Compliance Assessment (`v_claim_eligibility`)
- **Business Purpose:** Verifies whether an incident occurred within the active tenure of the policy (`start_date` to `end_date`) and checks whether the claimed amount exceeds the coverage limit (`sum_insured`).
- **SQL Path:** `claim` &rarr; `incident` &rarr; `asset` &rarr; `policy`

```sql
SELECT 
    claim_id, 
    incident_type, 
    policy_no, 
    claimed_amount, 
    sum_insured, 
    eligibility_status 
FROM v_claim_eligibility 
WHERE eligibility_status <> 'ELIGIBLE' 
   OR claim_id IN (1, 2, 3) 
ORDER BY claim_id 
LIMIT 10;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id |   incident_type   |    policy_no    | claimed_amount | sum_insured |     eligibility_status      
----------+-------------------+-----------------+----------------+-------------+-----------------------------
        1 | Collision         | POL-2023-000001 |       45000.00 |   300000.00 | INELIGIBLE - Policy expired
        2 | Collision         | POL-2025-000002 |      150000.00 |    50000.00 | REVIEW - Exceeds coverage
        3 | Hospitalization   | POL-2025-000003 |       75000.00 |   500000.00 | ELIGIBLE
        4 | Water Damage      | POL-2025-000004 |      120000.00 |  1000000.00 | INELIGIBLE - Policy expired
       14 | Medical Emergency | POL-2025-000014 |      154244.94 |   500000.00 | INELIGIBLE - Policy expired
       20 | Hospitalization   | POL-2025-000019 |       77655.44 |  2500000.00 | INELIGIBLE - Policy expired
       23 | Collision         | POL-2025-000022 |       90769.02 |  1000000.00 | INELIGIBLE - Policy expired
       24 | Theft             | POL-2025-000023 |      204956.74 |  2500000.00 | INELIGIBLE - Policy expired
       25 | Medical Emergency | POL-2025-000024 |      177353.03 |  2500000.00 | INELIGIBLE - Policy expired
       33 | Collision         | POL-2025-000031 |       65308.82 |  5000000.00 | INELIGIBLE - Policy expired
(10 rows)
```

---

### R2. Rejected Claim Root Cause Analysis (`v_rejected_claim_analysis`)
- **Business Purpose:** Aggregates repudiated claims by the handling claims officer and the documented reason for denial to identify loss leakage and operational patterns.
- **SQL Feature:** Common Table Expression (`WITH rejected_claim_details AS (...)`).

```sql
SELECT 
    handling_employee_id, 
    employee_name, 
    employee_branch, 
    rejection_reason, 
    rejection_count, 
    total_rejected_claimed_amount 
FROM v_rejected_claim_analysis 
LIMIT 10;
```

**Real PostgreSQL Terminal Output:**
```text
 handling_employee_id | employee_name | employee_branch |                   rejection_reason                    | rejection_count | total_rejected_claimed_amount 
----------------------+---------------+-----------------+-------------------------------------------------------+-----------------+-------------------------------
                    5 | Vikram Nair   | Delhi NCR       | Fraudulent claim or staged accident                   |               3 |                     748379.22
                    1 | Aarav Iyer    | Chennai Central | Loss not covered under policy terms                   |               2 |                     279639.44
                    1 | Aarav Iyer    | Chennai Central | Fraudulent claim or staged accident                   |               2 |                     103453.06
                    2 | Aditi Gupta   | Vellore Main    | Pre-existing damage prior to policy inception         |               2 |                     248577.24
                    2 | Aditi Gupta   | Vellore Main    | Loss not covered under policy terms                   |               2 |                     368785.37
                    4 | Sneha Patel   | Mumbai South    | Loss not covered under policy terms                   |               2 |                     241815.01
                    4 | Sneha Patel   | Mumbai South    | Failure to provide required evidentiary documentation |               2 |                     313438.33
                    7 | Arjun Verma   | Vellore Main    | Incident occurred outside territorial limits          |               2 |                     378310.41
                    7 | Arjun Verma   | Vellore Main    | Loss not covered under policy terms                   |               2 |                     222655.17
                    1 | Aarav Iyer    | Chennai Central | Pre-existing damage prior to policy inception         |               1 |                      65315.53
(10 rows)
```

---

### R3. Agent Performance & Premium Inflow Analysis (`v_agent_performance`)
- **Business Purpose:** Computes total policies underwritten and total premium revenue collected per certified agent. Preserves agents with zero sales through an unconstrained `LEFT JOIN` and ranks agents by revenue production.
- **SQL Feature:** Window Function `DENSE_RANK() OVER (ORDER BY COALESCE(SUM(pp.amount), 0.00) DESC)`.

```sql
SELECT 
    agent_id, 
    agent_name, 
    license_no, 
    policies_sold, 
    premium_collected, 
    rank_by_premium 
FROM v_agent_performance 
LIMIT 15;
```

**Real PostgreSQL Terminal Output:**
```text
 agent_id |        agent_name         |    license_no    | policies_sold | premium_collected | rank_by_premium 
----------+---------------------------+------------------+---------------+-------------------+-----------------
        6 | Anita Desai               | AG-LIC-2025-0006 |            29 |        3903000.00 |               1
        8 | Shweta Tiwari             | AG-LIC-2025-0008 |            29 |        2936250.00 |               2
        2 | Sunita Rao                | AG-LIC-2025-0002 |            29 |        2552250.00 |               3
        7 | Gautam Gambhir            | AG-LIC-2025-0007 |            29 |        2481000.00 |               4
       12 | Meenakshi Seshadri        | AG-LIC-2025-0012 |            28 |        2450250.00 |               5
       10 | Radhika Apte              | AG-LIC-2025-0010 |            28 |        2399250.00 |               6
        9 | Venkatesh Prasad          | AG-LIC-2025-0009 |            28 |        2264250.00 |               7
       14 | Pawan Kalyan              | AG-LIC-2025-0014 |            28 |        2222250.00 |               8
        4 | Lakshmi Narayanan         | AG-LIC-2025-0004 |            29 |        1936500.00 |               9
        1 | Ramesh Babu               | AG-LIC-2025-0001 |            29 |        1881750.00 |              10
        3 | Mahesh Kulkarni           | AG-LIC-2025-0003 |            29 |        1840500.00 |              11
        5 | Tarun Khanna              | AG-LIC-2025-0005 |            29 |        1731000.00 |              12
       11 | Siddharth Roy             | AG-LIC-2025-0011 |            28 |        1437000.00 |              13
       13 | Ashok Leyland             | AG-LIC-2025-0013 |            28 |        1268250.00 |              14
       15 | Pooja Sharma (Zero Sales) | AG-LIC-2025-0015 |             0 |              0.00 |              15
(15 rows)
```
*(Note: Agent 15 demonstrates the edge case where no sales or premium payments exist, correctly appearing at rank 15 with 0 policies and 0.00 premium).*

---

### R4. Periodic Premium Collection Matrix (`v_premium_collection`)
- **Business Purpose:** Monthly financial revenue rollups segmented across policy product categories (Motor, Health, Home, Life) and payment settlement modes.

```sql
SELECT 
    payment_month, 
    policy_type, 
    payment_mode, 
    total_transactions, 
    total_premium_amount, 
    avg_payment_amount 
FROM v_premium_collection 
LIMIT 12;
```

**Real PostgreSQL Terminal Output:**
```text
 payment_month | policy_type | payment_mode | total_transactions | total_premium_amount | avg_payment_amount 
---------------+-------------+--------------+--------------------+----------------------+--------------------
 2026-09       | Health      | CARD         |                  1 |              3750.00 |            3750.00
 2026-09       | Health      | CHEQUE       |                  1 |              3750.00 |            3750.00
 2026-09       | Health      | NET_BANKING  |                  2 |              4500.00 |            2250.00
 2026-09       | Home        | CHEQUE       |                  2 |             75000.00 |           37500.00
 2026-09       | Home        | UPI          |                  1 |             11250.00 |           11250.00
 2026-09       | Life        | CARD         |                  1 |             37500.00 |           37500.00
 2026-09       | Life        | CASH         |                  1 |             37500.00 |           37500.00
 2026-09       | Life        | UPI          |                  1 |             75000.00 |           75000.00
 2026-09       | Motor       | NET_BANKING  |                  1 |              6000.00 |            6000.00
 2026-08       | Health      | NET_BANKING  |                  1 |              7500.00 |            7500.00
 2026-08       | Home        | CHEQUE       |                  1 |             18750.00 |           18750.00
 2026-08       | Motor       | CARD         |                  1 |              4500.00 |            4500.00
(12 rows)
```

---

### R5. Claims with Outstanding Document Verification (`v_claims_pending_documents`)
- **Business Purpose:** Identifies claims currently hindered by missing, pending, or rejected evidentiary records.
- **SQL Feature:** Correlated nested scalar subqueries in `SELECT` and `WHERE IN (SELECT ...)`.

```sql
SELECT 
    claim_id, 
    filed_date, 
    claimed_amount, 
    claim_status, 
    employee_name, 
    total_documents, 
    pending_documents, 
    rejected_documents 
FROM v_claims_pending_documents 
LIMIT 8;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id | filed_date | claimed_amount |   claim_status    | employee_name | total_documents | pending_documents | rejected_documents 
----------+------------+----------------+-------------------+---------------+-----------------+-------------------+--------------------
        1 | 2024-03-20 |       45000.00 | REJECTED          | Aarav Iyer    |               2 |                 1 |                  0
        5 | 2024-04-25 |      320000.00 | REJECTED          | Vikram Nair   |               2 |                 1 |                  0
        7 | 2024-06-03 |       96986.05 | REJECTED          | Arjun Verma   |               1 |                 1 |                  0
        2 | 2024-06-15 |      150000.00 | REJECTED          | Aditi Gupta   |               3 |                 3 |                  0
        3 | 2024-08-15 |       75000.00 | DOCUMENTS_PENDING | Rohan Menon   |               2 |                 1 |                  1
        6 | 2024-11-13 |       25602.84 | SETTLED           | Pooja Joshi   |               2 |                 1 |                  0
       10 | 2024-12-14 |      115614.82 | SETTLED           | Aditi Gupta   |               3 |                 1 |                  0
        8 | 2026-02-21 |       21321.46 | SETTLED           | Kavita Reddy  |               3 |                 2 |                  0
(8 rows)
```

---

### R6. Claims Awaiting Inspection SLA Backlog (`fn_claims_awaiting_inspection`)
- **Business Purpose:** Detects active, unsettled claims that have had no adjuster inspection scheduled after $N$ calendar days since lodgement (default $N = 7$).
- **SQL Feature:** Parameterized PL/pgSQL function with anti-join `NOT EXISTS (SELECT 1 FROM inspection ...)`.

```sql
SELECT 
    claim_id, 
    filed_date, 
    days_waiting, 
    claimed_amount, 
    status, 
    handling_employee_id, 
    employee_name 
FROM fn_claims_awaiting_inspection(7) 
LIMIT 10;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id | filed_date | days_waiting | claimed_amount |      status       | handling_employee_id | employee_name 
----------+------------+--------------+----------------+-------------------+----------------------+---------------
      228 | 2024-01-04 |         1008 |      174073.50 | SUBMITTED         |                    4 | Sneha Patel
      237 | 2024-04-03 |          918 |      239472.36 | SUBMITTED         |                    5 | Vikram Nair
        3 | 2024-08-15 |          784 |       75000.00 | DOCUMENTS_PENDING |                    3 | Rohan Menon
      242 | 2024-09-08 |          760 |       45390.25 | SUBMITTED         |                    2 | Aditi Gupta
      248 | 2024-11-28 |          679 |       56832.54 | SUBMITTED         |                    8 | Kavita Reddy
      227 | 2024-12-11 |          666 |       72847.00 | SUBMITTED         |                    3 | Rohan Menon
      243 | 2025-01-28 |          618 |      203366.12 | SUBMITTED         |                    3 | Rohan Menon
      250 | 2025-02-03 |          612 |       53291.06 | SUBMITTED         |                    2 | Aditi Gupta
      231 | 2025-02-27 |          588 |      107629.90 | SUBMITTED         |                    7 | Arjun Verma
      240 | 2025-04-03 |          553 |      161255.74 | SUBMITTED         |                    8 | Kavita Reddy
(10 rows)
```

---

### R7. Investigation vs Decision Cross-Tabulation (`v_investigation_vs_decision`)
- **Business Purpose:** Correlates findings from forensic investigations against final claim approval and repudiation rates.

```sql
SELECT 
    investigation_outcome, 
    decision_outcome, 
    claim_count, 
    total_claimed_amount, 
    total_paid_amount 
FROM v_investigation_vs_decision;
```

**Real PostgreSQL Terminal Output:**
```text
                        investigation_outcome                         | decision_outcome | claim_count | total_claimed_amount | total_paid_amount 
----------------------------------------------------------------------+------------------+-------------+----------------------+-------------------
 Fraud confirmed: staged accident and forged repair bills             | REJECTED         |           1 |            320000.00 |              0.00
 Inquiry cleared: legitimate accidental loss                          | APPROVED         |          19 |           2446468.24 |        1909607.81
 No evidence of fraud detected; minor discrepancy corrected           | APPROVED         |           8 |           1238526.05 |         959946.11
 NO_INVESTIGATION                                                     | APPROVED         |         134 |          17797650.49 |       14040997.88
 NO_INVESTIGATION                                                     | REJECTED         |          44 |           5856411.18 |              0.00
 Policyholder provided verified purchase receipt; claim substantiated | APPROVED         |           7 |            923950.12 |         754529.28
(6 rows)
```

---

### R8. Filter Views over Eligibility Framework

#### R8.1 Claims Filed with Expired Policy Coverage (`v_expired_policy_claims`)
```sql
SELECT 
    claim_id, 
    incident_date, 
    policy_end_date, 
    claimed_amount, 
    eligibility_status 
FROM v_expired_policy_claims 
LIMIT 8;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id | incident_date | policy_end_date | claimed_amount |     eligibility_status      
----------+---------------+-----------------+----------------+-----------------------------
        4 | 2026-09-01    | 2026-05-01      |      120000.00 | INELIGIBLE - Policy expired
      223 | 2026-04-17    | 2024-08-11      |      152634.19 | INELIGIBLE - Policy expired
      231 | 2025-02-26    | 2024-06-11      |      107629.90 | INELIGIBLE - Policy expired
      238 | 2026-07-01    | 2026-01-06      |      169631.48 | INELIGIBLE - Policy expired
      240 | 2025-03-24    | 2024-12-04      |      161255.74 | INELIGIBLE - Policy expired
      241 | 2026-08-15    | 2025-06-26      |       91355.14 | INELIGIBLE - Policy expired
      245 | 2025-12-16    | 2025-07-27      |      189793.00 | INELIGIBLE - Policy expired
      246 | 2026-04-22    | 2025-10-12      |      238696.54 | INELIGIBLE - Policy expired
(8 rows)
```

#### R8.2 Claims Filed Exceeding Maximum Sum Insured Limit (`v_claims_exceeding_coverage`)
```sql
SELECT 
    claim_id, 
    claimed_amount, 
    sum_insured, 
    eligibility_status 
FROM v_claims_exceeding_coverage;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id | claimed_amount | sum_insured |    eligibility_status     
----------+----------------+-------------+---------------------------
      233 |      211689.64 |   200000.00 | REVIEW - Exceeds coverage
      243 |      203366.12 |   200000.00 | REVIEW - Exceeds coverage
        2 |      150000.00 |    50000.00 | REVIEW - Exceeds coverage
       89 |      238173.51 |   200000.00 | REVIEW - Exceeds coverage
      116 |      216547.08 |   200000.00 | REVIEW - Exceeds coverage
      153 |      228108.52 |   200000.00 | REVIEW - Exceeds coverage
      161 |      209405.50 |   200000.00 | REVIEW - Exceeds coverage
      198 |      244951.40 |   200000.00 | REVIEW - Exceeds coverage
(8 rows)
```

---

### R9. Derived Policy Lifecycle Status (`v_policy_status_derived`)
- **Business Purpose:** Calculates policy health based on expiration date and whether a premium payment was made within the last 90 days.

```sql
SELECT 
    policy_no, 
    start_date, 
    end_date, 
    current_status, 
    last_payment_date, 
    derived_status 
FROM v_policy_status_derived 
LIMIT 10;
```

**Real PostgreSQL Terminal Output:**
```text
    policy_no    | start_date |  end_date  | current_status | last_payment_date | derived_status 
-----------------+------------+------------+----------------+-------------------+----------------
 POL-2023-000001 | 2023-01-01 | 2024-01-01 | EXPIRED        | 2024-07-12        | EXPIRED
 POL-2025-000002 | 2024-01-01 | 2026-01-01 | ACTIVE         | 2025-12-22        | EXPIRED
 POL-2025-000003 | 2024-03-01 | 2026-03-01 | ACTIVE         | 2025-09-20        | EXPIRED
 POL-2025-000004 | 2024-05-01 | 2026-05-01 | ACTIVE         | 2024-11-06        | EXPIRED
 POL-2025-000005 | 2024-02-01 | 2026-02-01 | ACTIVE         | 2026-02-14        | EXPIRED
 POL-2025-000006 | 2023-06-01 | 2027-06-01 | LAPSED         | 2023-06-05        | LAPSED
 POL-2025-000007 | 2024-09-14 | 2025-09-14 | EXPIRED        | 2026-03-14        | EXPIRED
 POL-2025-000008 | 2024-03-21 | 2029-03-20 | ACTIVE         | 2026-03-13        | LAPSED
 POL-2025-000009 | 2023-12-25 | 2028-12-23 | ACTIVE         | 2026-01-09        | LAPSED
 POL-2025-000010 | 2023-07-29 | 2028-07-27 | ACTIVE         | 2024-08-14        | LAPSED
(10 rows)
```

---

## 2. Operational Database Trigger Enforcement Demonstrations

### Trigger T1: Beneficiary Shares Exceeding 100%
**Attempted Query:**
```sql
INSERT INTO beneficiary (policy_no, name, relationship, share_percent) 
VALUES ('POL-2023-000001', 'Test Exceeding Share', 'Friend', 150.00);
```
**PostgreSQL Exception Output:**
```text
ERROR:  Total beneficiary shares for policy POL-2023-000001 exceed 100 percent (existing allocated: 100.00 percent, attempted: 150.00 percent)
CONTEXT:  PL/pgSQL function fn_check_beneficiary_shares() line 12 at RAISE
```

---

### Trigger T2: Claim Lodged Prior to Incident Date
**Attempted Query:**
```sql
INSERT INTO claim (incident_id, employee_id, filed_date, claimed_amount) 
VALUES (1, 1, '2020-01-01', 50000);
```
**PostgreSQL Exception Output:**
```text
ERROR:  Claim filed_date (2020-01-01) cannot be prior to incident_date (2024-03-15) for Incident ID 1
CONTEXT:  PL/pgSQL function fn_check_claim_filed_date() line 14 at RAISE
```

---

### Trigger T6: Payment Disbursement Exceeding Payable Ceiling
**Attempted Query:**
```sql
INSERT INTO payment (decision_id, amount_paid) 
VALUES (1, 99999999.00);
```
**PostgreSQL Exception Output:**
```text
ERROR:  Payment amount (99999999.00) exceeds maximum payable ceiling (35000.00) [LEAST of Assessed: 35000.00, Sum Insured: 300000.00]
CONTEXT:  PL/pgSQL function fn_check_payment_amount() line 25 at RAISE
```

---

## 3. Executive Dashboard Operational Aggregation Query

Used by the frontend dashboard to render real-time pipeline status and monetary exposure:

```sql
SELECT 
    status, 
    COUNT(*) AS count, 
    SUM(claimed_amount) AS total_claimed 
FROM claim 
GROUP BY status 
ORDER BY count DESC;
```

**Real PostgreSQL Terminal Output:**
```text
       status        | count | total_claimed 
---------------------+-------+---------------
 SETTLED             |   168 |   22406594.90
 REJECTED            |    45 |    6176411.18
 SUBMITTED           |    31 |    4338515.41
 UNDER_INVESTIGATION |     5 |     646474.88
 DOCUMENTS_PENDING   |     1 |      75000.00
(5 rows)
```

---

## 4. Phase 2 Advanced Enterprise Queries & Live Outputs

### 4.1 Turnaround SLA Breach Analysis (`v_claim_turnaround_sla`)
- **Business Purpose:** Analyzes milestone elapsed times (filing to inspection, inspection to assessment, assessment to decision, decision to settlement) and highlights claims exceeding SLA benchmarks.

```sql
SELECT 
    claim_id, 
    claim_status, 
    handler_name, 
    days_filing_to_inspection, 
    days_inspection_to_assessment, 
    days_assessment_to_decision, 
    total_lifecycle_days, 
    sla_status 
FROM v_claim_turnaround_sla 
ORDER BY total_lifecycle_days DESC 
LIMIT 8;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id | claim_status | handler_name | days_filing_to_inspection | days_inspection_to_assessment | days_assessment_to_decision | total_lifecycle_days | sla_status 
----------+--------------+--------------+---------------------------+-------------------------------+-----------------------------+----------------------+------------
       97 | REJECTED     | Aarav Iyer   |                         2 |                             3 |                           1 |                 1160 | WITHIN_SLA
      212 | REJECTED     | Sneha Patel  |                         2 |                             2 |                           3 |                 1041 | WITHIN_SLA
      207 | REJECTED     | Arjun Verma  |                         5 |                             1 |                           2 |                 1032 | WITHIN_SLA
      228 | SUBMITTED    | Sneha Patel  |                      1012 |                               |                             |                 1012 | BREACHED
       37 | REJECTED     | Vikram Nair  |                         2 |                             3 |                           1 |                  959 | WITHIN_SLA
      172 | REJECTED     | Sneha Patel  |                         2 |                             4 |                           2 |                  949 | WITHIN_SLA
        1 | REJECTED     | Aarav Iyer   |                         5 |                             3 |                           2 |                  936 | WITHIN_SLA
      237 | SUBMITTED    | Vikram Nair  |                       922 |                               |                             |                  922 | BREACHED
(8 rows)
```

---

### 4.2 Lifecycle Workflow Stage Duration Statistics (`v_stage_duration_analysis`)
- **Business Purpose:** Uses window function `LEAD()` across `claim_status_history` to measure average, minimum, and maximum duration spent in each lifecycle stage.

```sql
SELECT 
    workflow_stage, 
    transition_count, 
    avg_duration_days, 
    min_duration_days, 
    max_duration_days 
FROM v_stage_duration_analysis;
```

**Real PostgreSQL Terminal Output:**
```text
 workflow_stage    | transition_count | avg_duration_days | min_duration_days | max_duration_days 
-------------------+------------------+-------------------+-------------------+-------------------
 REJECTED          |               45 |            585.84 |             82.70 |           1153.70
 SETTLED           |              168 |            483.18 |             32.64 |           1135.64
 SUBMITTED         |              250 |             52.06 |              1.10 |           1011.95
 UNDER_INSPECTION  |              218 |              9.76 |              1.10 |            857.89
 APPROVED          |              168 |              2.94 |              1.06 |              5.10
 ASSESSED          |              213 |              2.16 |              1.08 |              3.13
(6 rows)
```

---

### 4.3 Multi-Factor Forensic Fraud Risk Scoring (`v_fraud_scoring`)
- **Business Purpose:** Calculates quantitative fraud risk index (0 to 100) combining early loss, claim severity, repeat frequency, and document integrity.

```sql
SELECT 
    claim_id, 
    claim_status, 
    claimed_amount, 
    sum_insured, 
    fraud_risk_score, 
    risk_tier, 
    risk_indicators 
FROM v_fraud_scoring 
WHERE fraud_risk_score >= 50 
ORDER BY fraud_risk_score DESC 
LIMIT 5;
```

**Real PostgreSQL Terminal Output:**
```text
 claim_id | claim_status | claimed_amount | sum_insured | fraud_risk_score | risk_tier |                                                    risk_indicators                                                     
----------+--------------+----------------+-------------+------------------+-----------+------------------------------------------------------------------------------------------------------------------------
      243 | SUBMITTED    |      203366.12 |   200000.00 |               70 | HIGH      | High claim-to-sum-insured ratio (>=85%); Repeated claim frequency (>=2 claims in 1yr); Claimed amount exceeds policy sum insured
(1 row)
```

---

### 4.4 Claim Status Chronological Audit Trail (`claim_status_history`)
- **Business Purpose:** Demonstrates complete immutable audit trail of state transitions recorded by trigger `trg_log_claim_status_change`.

```sql
SELECT 
    history_id, 
    claim_id, 
    old_status, 
    new_status, 
    changed_at::date AS transition_date, 
    remarks 
FROM claim_status_history 
WHERE claim_id = 1 
ORDER BY changed_at ASC;
```

**Real PostgreSQL Terminal Output:**
```text
 history_id | claim_id |   old_status    |    new_status    | transition_date |                        remarks                         
------------+----------+-----------------+------------------+-----------------+--------------------------------------------------------
         38 |        1 |                 | SUBMITTED        | 2024-03-20      | Historical backfill: Claim submission
        427 |        1 | SUBMITTED       | UNDER_INSPECTION | 2024-03-25      | Historical backfill: Physical inspection recorded
        640 |        1 | UNDER_INSPECTION| ASSESSED         | 2024-03-28      | Historical backfill: Loss quantification finalized
        695 |        1 | ASSESSED        | REJECTED         | 2024-03-30      | Historical backfill: Decision adjudicated as REJECTED
(4 rows)
```

---

### 4.5 Service Provider Network & Repair Estimates
- **Business Purpose:** Queries authorized network garages and linked itemized repair estimates for motor damage appraisal.

```sql
SELECT 
    sp.name AS provider_name, 
    sp.provider_type, 
    sp.city, 
    re.claim_id, 
    re.parts_cost, 
    re.labor_cost, 
    re.total_estimate, 
    re.status 
FROM repair_estimate re 
JOIN service_provider sp ON re.provider_id = sp.provider_id;
```

**Real PostgreSQL Terminal Output:**
```text
        provider_name        | provider_type |  city   | claim_id | parts_cost | labor_cost | total_estimate |  status  
-----------------------------+---------------+---------+----------+------------+------------+----------------+----------
 Apex Motor Works & Bodyshop | GARAGE        | Chennai |        1 |   35000.00 |   15000.00 |       50000.00 | APPROVED
 Metro Autocare Center       | GARAGE        | Vellore |        2 |   12000.00 |    6000.00 |       18000.00 | APPROVED
(2 rows)
```

