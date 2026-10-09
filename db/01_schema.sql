-- ============================================================================
-- Insurance Claim Management System - 01_schema.sql
-- Normalized (3NF) relational schema with 17 core entities
-- Enforces domain integrity, foreign key references, and business check constraints
-- ============================================================================

-- Custom sequence for formatted policy number generation ('POL-YYYY-XXXXXX')
CREATE SEQUENCE IF NOT EXISTS policy_no_seq START WITH 1 INCREMENT BY 1;

-- ----------------------------------------------------------------------------
-- 1. CUSTOMER
-- Represents policyholders and insured individuals.
-- Business rule: Email must be unique; creation timestamp tracks onboarding.
-- ----------------------------------------------------------------------------
CREATE TABLE customer (
    customer_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    address TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP -- [ADDED] Audit column for customer onboarding
);
COMMENT ON TABLE customer IS 'Insured customers/policyholders with verified contact details';
COMMENT ON COLUMN customer.created_at IS '[ADDED] Audit timestamp tracking when customer joined';

-- ----------------------------------------------------------------------------
-- 2. AGENT
-- Insurance agents authorized to sell insurance policies.
-- Business rule: License number must be globally unique per regulatory compliance.
-- ----------------------------------------------------------------------------
CREATE TABLE agent (
    agent_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    license_no VARCHAR(50) NOT NULL UNIQUE,
    contact VARCHAR(50) NOT NULL
);
COMMENT ON TABLE agent IS 'Certified insurance agents selling policies';

-- ----------------------------------------------------------------------------
-- 3. POLICY_TYPE
-- Insurance lines/categories (Motor, Health, Home, Life).
-- Business rule: Base premium rate cannot be negative.
-- ----------------------------------------------------------------------------
CREATE TABLE policy_type (
    type_id SERIAL PRIMARY KEY,
    type_name VARCHAR(50) NOT NULL UNIQUE,
    base_premium_rate NUMERIC(6,4) NOT NULL,
    CONSTRAINT chk_policy_type_rate CHECK (base_premium_rate >= 0)
);
COMMENT ON TABLE policy_type IS 'Categories of insurance coverage with standard base premium rate';

-- ----------------------------------------------------------------------------
-- 4. POLICY
-- Contract between an insured customer and the company, sold via an agent.
-- Business rule: end_date must be after start_date, sum_insured must be positive,
-- status restricted to standard lifecycle states.
-- ----------------------------------------------------------------------------
CREATE TABLE policy (
    policy_no TEXT PRIMARY KEY,
    customer_id INT NOT NULL REFERENCES customer(customer_id) ON DELETE RESTRICT,
    agent_id INT NOT NULL REFERENCES agent(agent_id) ON DELETE RESTRICT,
    type_id INT NOT NULL REFERENCES policy_type(type_id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    sum_insured NUMERIC(12,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    CONSTRAINT chk_policy_dates CHECK (end_date > start_date),
    CONSTRAINT chk_policy_sum_insured CHECK (sum_insured > 0),
    CONSTRAINT chk_policy_status CHECK (status IN ('ACTIVE', 'EXPIRED', 'LAPSED', 'CANCELLED'))
);
COMMENT ON TABLE policy IS 'Underwritten insurance policy contracts';
COMMENT ON COLUMN policy.policy_no IS 'Structured policy identifier (e.g., POL-2025-000001)';

-- ----------------------------------------------------------------------------
-- 5. BENEFICIARY
-- Nominated beneficiary who receives policy payouts (especially life/health).
-- Business rule: Individual share must be > 0 and <= 100%. Total shares per policy
-- are constrained to <= 100% via trigger T1.
-- ----------------------------------------------------------------------------
CREATE TABLE beneficiary (
    beneficiary_id SERIAL PRIMARY KEY,
    policy_no TEXT NOT NULL REFERENCES policy(policy_no) ON DELETE RESTRICT,
    name VARCHAR(100) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    share_percent NUMERIC(5,2) NOT NULL,
    CONSTRAINT chk_beneficiary_share CHECK (share_percent > 0 AND share_percent <= 100.00)
);
COMMENT ON TABLE beneficiary IS 'Designated policy beneficiaries and allocation percentages';

-- ----------------------------------------------------------------------------
-- 6. PREMIUM_PAYMENT
-- Financial premium installments received for an active policy.
-- Business rule: Payment amount must be positive; payment mode must be authorized.
-- ----------------------------------------------------------------------------
CREATE TABLE premium_payment (
    premium_id SERIAL PRIMARY KEY,
    policy_no TEXT NOT NULL REFERENCES policy(policy_no) ON DELETE RESTRICT,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12,2) NOT NULL,
    mode VARCHAR(20) NOT NULL,
    CONSTRAINT chk_premium_amount CHECK (amount > 0),
    CONSTRAINT chk_premium_mode CHECK (mode IN ('CASH', 'CARD', 'UPI', 'NET_BANKING', 'CHEQUE'))
);
COMMENT ON TABLE premium_payment IS 'Periodic premium payments received to keep policies in force';

-- ----------------------------------------------------------------------------
-- 7. ASSET
-- Physical or insurable entity tied to a policy (vehicle, building, life, etc.).
-- Business rule: Asset valuation cannot be negative.
-- ----------------------------------------------------------------------------
CREATE TABLE asset (
    asset_id SERIAL PRIMARY KEY,
    policy_no TEXT NOT NULL REFERENCES policy(policy_no) ON DELETE RESTRICT,
    asset_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    value NUMERIC(12,2) NOT NULL,
    CONSTRAINT chk_asset_value CHECK (value >= 0)
);
COMMENT ON TABLE asset IS 'Insurable asset covered under a specific policy';

-- ----------------------------------------------------------------------------
-- 8. INCIDENT
-- Adverse event or peril occurring to an insured asset.
-- Business rule: Links asset to date, peril type, and geographical location.
-- ----------------------------------------------------------------------------
CREATE TABLE incident (
    incident_id SERIAL PRIMARY KEY,
    asset_id INT NOT NULL REFERENCES asset(asset_id) ON DELETE RESTRICT,
    incident_date DATE NOT NULL,
    incident_type VARCHAR(50) NOT NULL,
    location VARCHAR(200) NOT NULL
);
COMMENT ON TABLE incident IS 'Accident, loss, damage, or peril event suffered by an asset';

-- ----------------------------------------------------------------------------
-- 9. EMPLOYEE
-- Staff members who process, adjust, investigate, and approve claims.
-- Business rule: Role must match authorized internal roles.
-- ----------------------------------------------------------------------------
CREATE TABLE employee (
    employee_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(30) NOT NULL,
    branch VARCHAR(100) NOT NULL,
    CONSTRAINT chk_employee_role CHECK (role IN ('CLAIMS_OFFICER', 'ADJUSTER', 'INVESTIGATOR', 'MANAGER'))
);
COMMENT ON TABLE employee IS 'Internal claims department personnel handling claims workflow';

-- ----------------------------------------------------------------------------
-- 10. CLAIM
-- Formal request for indemnification filed against an incident.
-- Business rule: Claimed amount must be > 0. Status follows prescribed workflow.
-- Note: Claims outside coverage or policy dates are stored but flagged via eligibility logic.
-- ----------------------------------------------------------------------------
CREATE TABLE claim (
    claim_id SERIAL PRIMARY KEY,
    incident_id INT NOT NULL REFERENCES incident(incident_id) ON DELETE RESTRICT,
    employee_id INT NOT NULL REFERENCES employee(employee_id) ON DELETE RESTRICT,
    filed_date DATE NOT NULL DEFAULT CURRENT_DATE,
    claimed_amount NUMERIC(12,2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    CONSTRAINT chk_claim_amount CHECK (claimed_amount > 0),
    CONSTRAINT chk_claim_status CHECK (status IN (
        'SUBMITTED',
        'DOCUMENTS_PENDING',
        'UNDER_INSPECTION',
        'UNDER_INVESTIGATION',
        'ASSESSED',
        'APPROVED',
        'REJECTED',
        'SETTLED'
    ))
);
COMMENT ON TABLE claim IS 'Insurance claims initiated by policyholder for incident loss';

-- ----------------------------------------------------------------------------
-- 11. DOCUMENT
-- Supporting records (FIR, bills, medical reports, photographs) for a claim.
-- Business rule: Document status must be PENDING, VERIFIED, or REJECTED.
-- ----------------------------------------------------------------------------
CREATE TABLE document (
    document_id SERIAL PRIMARY KEY,
    claim_id INT NOT NULL REFERENCES claim(claim_id) ON DELETE RESTRICT,
    doc_type VARCHAR(50) NOT NULL,
    upload_date DATE NOT NULL DEFAULT CURRENT_DATE,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- [ADDED] Required for document verification workflow
    verified_by INT NULL REFERENCES employee(employee_id) ON DELETE RESTRICT, -- [ADDED] Claims officer who verified
    CONSTRAINT chk_document_status CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED'))
);
COMMENT ON TABLE document IS 'Evidentiary documents supporting claim adjudication';
COMMENT ON COLUMN document.verification_status IS '[ADDED] Document verification status (PENDING/VERIFIED/REJECTED)';
COMMENT ON COLUMN document.verified_by IS '[ADDED] Claims officer responsible for verifying document authenticity';

-- ----------------------------------------------------------------------------
-- 12. INSPECTION
-- Physical or technical loss examination conducted by an adjuster.
-- Business rule: Carries findings and date of inspection.
-- ----------------------------------------------------------------------------
CREATE TABLE inspection (
    inspection_id SERIAL PRIMARY KEY,
    claim_id INT NOT NULL REFERENCES claim(claim_id) ON DELETE RESTRICT,
    employee_id INT NOT NULL REFERENCES employee(employee_id) ON DELETE RESTRICT,
    findings TEXT NOT NULL,
    inspection_date DATE NOT NULL DEFAULT CURRENT_DATE -- [ADDED] Date inspection took place
);
COMMENT ON TABLE inspection IS 'Technical damage assessment and on-site inspection report';
COMMENT ON COLUMN inspection.inspection_date IS '[ADDED] Date when inspection was carried out';

-- ----------------------------------------------------------------------------
-- 13. INVESTIGATION
-- Forensic fraud or irregularity investigation (optional workflow step).
-- Business rule: Opened date recorded; outcome is recorded upon closure.
-- ----------------------------------------------------------------------------
CREATE TABLE investigation (
    investigation_id SERIAL PRIMARY KEY,
    claim_id INT NOT NULL REFERENCES claim(claim_id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    outcome TEXT NULL,
    opened_date DATE NOT NULL DEFAULT CURRENT_DATE, -- [ADDED] Timestamp when investigation began
    closed_date DATE NULL -- [ADDED] Timestamp when investigation was formally concluded
);
COMMENT ON TABLE investigation IS 'In-depth fraud or dispute inquiries conducted by specialized investigators';
COMMENT ON COLUMN investigation.opened_date IS '[ADDED] Date investigation started';
COMMENT ON COLUMN investigation.closed_date IS '[ADDED] Date investigation closed; NULL while ongoing';

-- ----------------------------------------------------------------------------
-- 14. ASSESSMENT
-- Quantified appraisal of admissible loss based on inspection (and investigation if any).
-- Business rule: Assessed amount cannot be negative. Must link to an inspection.
-- ----------------------------------------------------------------------------
CREATE TABLE assessment (
    assessment_id SERIAL PRIMARY KEY,
    inspection_id INT NOT NULL REFERENCES inspection(inspection_id) ON DELETE RESTRICT,
    investigation_id INT NULL REFERENCES investigation(investigation_id) ON DELETE RESTRICT,
    assessed_amount NUMERIC(12,2) NOT NULL,
    assessment_date DATE NOT NULL DEFAULT CURRENT_DATE, -- [ADDED] Date appraisal was finalized
    CONSTRAINT chk_assessment_amount CHECK (assessed_amount >= 0)
);
COMMENT ON TABLE assessment IS 'Loss quantification report determining eligible payable amount';
COMMENT ON COLUMN assessment.assessment_date IS '[ADDED] Date when loss amount was determined';

-- ----------------------------------------------------------------------------
-- 15. DECISION
-- Final adjudication on the claim assessment (APPROVED or REJECTED).
-- Business rule: Exactly one decision per assessment. Cannot approve while investigation open.
-- ----------------------------------------------------------------------------
CREATE TABLE decision (
    decision_id SERIAL PRIMARY KEY,
    assessment_id INT NOT NULL UNIQUE REFERENCES assessment(assessment_id) ON DELETE RESTRICT,
    outcome VARCHAR(20) NOT NULL,
    decision_date DATE NOT NULL DEFAULT CURRENT_DATE,
    CONSTRAINT chk_decision_outcome CHECK (outcome IN ('APPROVED', 'REJECTED'))
);
COMMENT ON TABLE decision IS 'Formal managerial adjudication of an assessed claim';

-- ----------------------------------------------------------------------------
-- 16. PAYMENT
-- Financial settlement disbursement for an APPROVED claim decision.
-- Business rule: Amount paid must be > 0. Decision must be APPROVED and cannot have rejection.
-- ----------------------------------------------------------------------------
CREATE TABLE payment (
    payment_id SERIAL PRIMARY KEY,
    decision_id INT NOT NULL UNIQUE REFERENCES decision(decision_id) ON DELETE RESTRICT,
    amount_paid NUMERIC(12,2) NOT NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    CONSTRAINT chk_payment_amount CHECK (amount_paid > 0)
);
COMMENT ON TABLE payment IS 'Settlement payout disbursed for approved claim decision';

-- ----------------------------------------------------------------------------
-- 17. REJECTION
-- Formal rejection notice and reason for a REJECTED claim decision.
-- Business rule: Decision must be REJECTED and cannot have payment.
-- ----------------------------------------------------------------------------
CREATE TABLE rejection (
    rejection_id SERIAL PRIMARY KEY,
    decision_id INT NOT NULL UNIQUE REFERENCES decision(decision_id) ON DELETE RESTRICT,
    reason TEXT NOT NULL
);
COMMENT ON TABLE rejection IS 'Official repudiation record with documented grounds for denial';
