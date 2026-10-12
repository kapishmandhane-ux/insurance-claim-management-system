# Entity-Relationship (ER) Diagram

**Project**: Insurance Claim Management System  
**Engine**: PostgreSQL 16 (Normalized 3NF Relational Architecture)  

```mermaid
erDiagram
    CUSTOMER ||--o{ POLICY : "holds / owns"
    AGENT ||--o{ POLICY : "sells / brokers"
    POLICY_TYPE ||--o{ POLICY : "categorizes"
    POLICY ||--o{ BENEFICIARY : "designates"
    POLICY ||--o{ PREMIUM_PAYMENT : "receives"
    POLICY ||--o{ ASSET : "insures"
    ASSET ||--o{ INCIDENT : "suffers"
    INCIDENT ||--o{ CLAIM : "originates"
    EMPLOYEE ||--o{ CLAIM : "manages"
    CLAIM ||--o{ DOCUMENT : "evidenced by"
    EMPLOYEE ||--o{ DOCUMENT : "verifies"
    CLAIM ||--o{ INSPECTION : "undergoes"
    EMPLOYEE ||--o{ INSPECTION : "conducts"
    CLAIM ||--o{ INVESTIGATION : "subjects to"
    INSPECTION ||--o{ ASSESSMENT : "informs"
    INVESTIGATION ||--o{ ASSESSMENT : "informs (optional)"
    ASSESSMENT ||--|| DECISION : "adjudicates"
    DECISION ||--o| PAYMENT : "disburses (if APPROVED)"
    DECISION ||--o| REJECTION : "issues (if REJECTED)"
    CLAIM ||--o{ CLAIM_STATUS_HISTORY : "audits transition"
    EMPLOYEE ||--o{ CLAIM_STATUS_HISTORY : "triggers"
    SERVICE_PROVIDER ||--o{ REPAIR_ESTIMATE : "quotes repairs"
    CLAIM ||--o{ REPAIR_ESTIMATE : "receives quote"
    REPAIR_ESTIMATE ||--o| ASSESSMENT : "substantiates"
    CUSTOMER ||--o| APP_USER : "logs in as"
    AGENT ||--o| APP_USER : "logs in as"
    EMPLOYEE ||--o| APP_USER : "logs in as"

    CUSTOMER {
        int customer_id PK
        string name
        string phone
        string email UK
        string address
        timestamptz created_at
    }

    AGENT {
        int agent_id PK
        string name
        string license_no UK
        string contact
    }

    POLICY_TYPE {
        int type_id PK
        string type_name UK
        numeric base_premium_rate
    }

    POLICY {
        string policy_no PK
        int customer_id FK
        int agent_id FK
        int type_id FK
        date start_date
        date end_date
        numeric sum_insured
        string status
    }

    BENEFICIARY {
        int beneficiary_id PK
        string policy_no FK
        string name
        string relationship
        numeric share_percent
    }

    PREMIUM_PAYMENT {
        int premium_id PK
        string policy_no FK
        date payment_date
        numeric amount
        string mode
    }

    ASSET {
        int asset_id PK
        string policy_no FK
        string asset_type
        string description
        numeric value
    }

    INCIDENT {
        int incident_id PK
        int asset_id FK
        date incident_date
        string incident_type
        string location
    }

    EMPLOYEE {
        int employee_id PK
        string name
        string role
        string branch
    }

    CLAIM {
        int claim_id PK
        int incident_id FK
        int employee_id FK
        date filed_date
        numeric claimed_amount
        string status
    }

    DOCUMENT {
        int document_id PK
        int claim_id FK
        string doc_type
        date upload_date
        string verification_status
        int verified_by FK
    }

    INSPECTION {
        int inspection_id PK
        int claim_id FK
        int employee_id FK
        string findings
        date inspection_date
    }

    INVESTIGATION {
        int investigation_id PK
        int claim_id FK
        string reason
        string outcome
        date opened_date
        date closed_date
    }

    ASSESSMENT {
        int assessment_id PK
        int inspection_id FK
        int investigation_id FK
        numeric assessed_amount
        date assessment_date
    }

    DECISION {
        int decision_id PK
        int assessment_id FK, UK
        string outcome
        date decision_date
    }

    PAYMENT {
        int payment_id PK
        int decision_id FK, UK
        numeric amount_paid
        date payment_date
    }

    REJECTION {
        int rejection_id PK
        int decision_id FK, UK
        string reason
    }

    CLAIM_STATUS_HISTORY {
        int history_id PK
        int claim_id FK
        string old_status
        string new_status
        timestamptz changed_at
        int changed_by FK
        string remarks
    }

    SERVICE_PROVIDER {
        int provider_id PK
        string name
        string provider_type
        string license_no UK
        string city
        string contact
        boolean is_network_partner
    }

    REPAIR_ESTIMATE {
        int estimate_id PK
        int claim_id FK
        int provider_id FK
        numeric parts_cost
        numeric labor_cost
        numeric total_estimate
        date estimate_date
        string status
    }

    APP_USER {
        int user_id PK
        string username UK
        string password_hash
        string role
        int customer_id FK
        int agent_id FK
        int employee_id FK
        timestamptz created_at
    }
```

---

## Relational Cardinalities Summary

| Primary Entity | Foreign Entity | Cardinality | Business Description |
| :--- | :--- | :--- | :--- |
| `customer` | `policy` | 1 : 0..* | A customer can purchase and own multiple insurance policies. |
| `agent` | `policy` | 1 : 0..* | An agent brokers multiple policies. |
| `policy_type` | `policy` | 1 : 0..* | Each policy is classified under one policy line (Motor, Health, Home, Life). |
| `policy` | `beneficiary` | 1 : 0..* | A policy can designate one or more nominees (sum of shares &le; 100%). |
| `policy` | `premium_payment`| 1 : 0..* | Installment premium transactions received to maintain policy in force. |
| `policy` | `asset` | 1 : 1..* | Underwritten property or insurable interest covered under the policy. |
| `asset` | `incident` | 1 : 0..* | Accidental perils or losses suffered by an asset. |
| `incident` | `claim` | 1 : 0..* | Claims filed on damages arising from a reported incident. |
| `employee` | `claim` | 1 : 0..* | Claims officer assigned to handle the claim lifecycle. |
| `claim` | `document` | 1 : 0..* | Evidentiary files uploaded in support of indemnification. |
| `employee` | `document` | 1 : 0..* | Claims officer validating evidentiary proof authenticity. |
| `claim` | `inspection` | 1 : 0..* | Technical damage appraisals conducted by adjusters. |
| `employee` | `inspection` | 1 : 0..* | Loss adjuster executing physical site/vehicle examination. |
| `claim` | `investigation` | 1 : 0..* | Forensic inquiries initiated in cases of suspected fraud. |
| `inspection` | `assessment` | 1 : 0..* | Formal quantification of loss based on an inspection. |
| `investigation` | `assessment` | 1 : 0..* | (Optional) Fraud inquiry outcome incorporated into assessment. |
| `assessment` | `decision` | 1 : 1 | Exactly one final decision per loss assessment. |
| `decision` | `payment` | 1 : 0..1 | Settlement payout disbursed only for APPROVED decisions. |
| `decision` | `rejection` | 1 : 0..1 | Repudiation notice issued only for REJECTED decisions. |
| `claim` | `claim_status_history` | 1 : 1..* | Chronological state transitions recorded upon every claim lifecycle event. |
| `service_provider` | `repair_estimate` | 1 : 0..* | Itemized repair estimates submitted by authorized partner garages/centers. |
| `claim` | `repair_estimate` | 1 : 0..* | Repair quotations submitted in support of motor/property damage appraisal. |
| `repair_estimate` | `assessment` | 1 : 0..1 | (Optional) Estimate justifying loss quantification; ceiling enforced by trigger. |
| `customer`/`agent`/`employee` | `app_user` | 1 : 0..1 | Role-based authentication account mapped to stakeholder domain. |

