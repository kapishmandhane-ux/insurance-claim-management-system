"""
Deterministic Seed Generator for Insurance Claim Management System.
Uses random.Random(42) to produce deterministic seed data for 17 entities
plus explicit edge cases guaranteeing all analytical reports return rows.
Outputs to db/05_seed.sql.
"""

import random
from datetime import date, timedelta

rng = random.Random(42)

def escape_str(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"

def format_date(d: date) -> str:
    return f"'{d.isoformat()}'"

def generate_seed_sql() -> str:
    sql = []
    sql.append("-- ============================================================================")
    sql.append("-- Insurance Claim Management System - 05_seed.sql")
    sql.append("-- Deterministic Seed Data (Seed: 42) for 17 Entities & Guaranteed Report Edge Cases")
    sql.append("-- ============================================================================")
    sql.append("BEGIN;")
    sql.append("")

    # 1. EMPLOYEES (20 employees)
    roles = ["CLAIMS_OFFICER", "ADJUSTER", "INVESTIGATOR", "MANAGER"]
    branches = ["Chennai Central", "Vellore Main", "Bangalore Tech Hub", "Mumbai South", "Delhi NCR"]
    first_names = [
        "Aarav", "Aditi", "Rohan", "Sneha", "Vikram", "Pooja", "Arjun", "Kavita", "Sanjay", "Ananya",
        "Rahul", "Deepa", "Karthik", "Meera", "Naveen", "Swati", "Rajesh", "Divya", "Manoj", "Priya"
    ]
    last_names = ["Sharma", "Verma", "Patel", "Iyer", "Reddy", "Nair", "Gupta", "Singh", "Joshi", "Menon"]

    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 1. EMPLOYEES (20 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    emp_ids = list(range(1, 21))
    for i in emp_ids:
        # Guarantee balanced roles: 8 CLAIMS_OFFICER, 5 ADJUSTER, 4 INVESTIGATOR, 3 MANAGER
        if i <= 8:
            role = "CLAIMS_OFFICER"
        elif i <= 13:
            role = "ADJUSTER"
        elif i <= 17:
            role = "INVESTIGATOR"
        else:
            role = "MANAGER"
        name = f"{first_names[(i - 1) % len(first_names)]} {last_names[(i * 3) % len(last_names)]}"
        branch = branches[(i - 1) % len(branches)]
        sql.append(f"INSERT INTO employee (employee_id, name, role, branch) VALUES ({i}, {escape_str(name)}, '{role}', {escape_str(branch)});")

    # 2. CUSTOMERS (200 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 2. CUSTOMERS (200 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    cities = ["Vellore", "Chennai", "Coimbatore", "Bangalore", "Hyderabad", "Mumbai", "Pune", "Delhi", "Kochi", "Madurai"]
    cust_first = ["Amit", "Sunil", "Ravi", "Preeti", "Kiran", "Suresh", "Geeta", "Harish", "Neelam", "Alok",
                  "Bhavna", "Chetan", "Dinesh", "Ekta", "Farhan", "Girish", "Hemant", "Ishaan", "Jaya", "Kamal"]
    cust_last = ["Kumar", "Prasad", "Rao", "Das", "Bose", "Pillai", "Choudhury", "Bhatt", "Saxena", "Kapoor"]
    base_date = date(2023, 1, 1)

    for i in range(1, 201):
        c_name = f"{cust_first[rng.randint(0, len(cust_first)-1)]} {cust_last[rng.randint(0, len(cust_last)-1)]}_{i}"
        phone = f"+91 {rng.randint(70000, 99999)} {rng.randint(10000, 99999)}"
        email = f"customer_{i}@insuretrack.com"
        city = cities[rng.randint(0, len(cities)-1)]
        address = f"#{rng.randint(1, 400)}, {rng.choice(['Gandhi Road', 'Anna Salai', 'MG Road', 'Nehru Street', 'Brigade Rd'])}, {city}"
        created_at_date = base_date + timedelta(days=rng.randint(0, 300))
        sql.append(f"INSERT INTO customer (customer_id, name, phone, email, address, created_at) VALUES ({i}, {escape_str(c_name)}, '{phone}', '{email}', {escape_str(address)}, '{created_at_date.isoformat()} 09:00:00+00');")

    # 3. AGENTS (15 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 3. AGENTS (15 rows - Agent 15 has 0 policies to fulfill R3 edge case)")
    sql.append("-- ----------------------------------------------------------------------------")
    agent_names = [
        "Ramesh Babu", "Sunita Rao", "Mahesh Kulkarni", "Lakshmi Narayanan", "Tarun Khanna",
        "Anita Desai", "Gautam Gambhir", "Shweta Tiwari", "Venkatesh Prasad", "Radhika Apte",
        "Siddharth Roy", "Meenakshi Seshadri", "Ashok Leyland", "Pawan Kalyan", "Pooja Sharma (Zero Sales)"
    ]
    for i in range(1, 16):
        a_name = agent_names[i - 1]
        lic = f"AG-LIC-2025-{i:04d}"
        contact = f"+91 9884{i:06d}"
        sql.append(f"INSERT INTO agent (agent_id, name, license_no, contact) VALUES ({i}, {escape_str(a_name)}, '{lic}', '{contact}');")

    # 4. POLICY_TYPE (4 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 4. POLICY_TYPE (4 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("INSERT INTO policy_type (type_id, type_name, base_premium_rate) VALUES (1, 'Motor', 0.0350);")
    sql.append("INSERT INTO policy_type (type_id, type_name, base_premium_rate) VALUES (2, 'Health', 0.0250);")
    sql.append("INSERT INTO policy_type (type_id, type_name, base_premium_rate) VALUES (3, 'Home', 0.0150);")
    sql.append("INSERT INTO policy_type (type_id, type_name, base_premium_rate) VALUES (4, 'Life', 0.0400);")

    # 5. POLICIES (400 policies)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 5. POLICIES (400 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    # Policies 1 to 400
    # Agent 15 will have ZERO policies sold to satisfy R3 requirement! Agents 1 to 14 sell policies.
    policy_records = []
    
    # Hand-written edge case 1: Expired policy
    # POL-2023-000001: started 2023-01-01, ended 2024-01-01, status EXPIRED
    policy_records.append((
        "POL-2023-000001", 1, 1, 1, date(2023, 1, 1), date(2024, 1, 1), 300000.00, "EXPIRED"
    ))
    # Hand-written edge case 2: Low coverage policy for claim exceeding sum_insured
    policy_records.append((
        "POL-2025-000002", 2, 2, 1, date(2024, 1, 1), date(2026, 1, 1), 50000.00, "ACTIVE"
    ))
    # Hand-written edge case 3: Policy for pending document inspection
    policy_records.append((
        "POL-2025-000003", 3, 3, 2, date(2024, 3, 1), date(2026, 3, 1), 500000.00, "ACTIVE"
    ))
    # Hand-written edge case 4: Policy for aging inspection (>7 days)
    policy_records.append((
        "POL-2025-000004", 4, 4, 3, date(2024, 5, 1), date(2026, 5, 1), 1000000.00, "ACTIVE"
    ))
    # Hand-written edge case 5: Policy for fraud investigation
    policy_records.append((
        "POL-2025-000005", 5, 5, 1, date(2024, 2, 1), date(2026, 2, 1), 400000.00, "ACTIVE"
    ))
    # Hand-written edge case 6: Lapsed policy (ended in future, but no recent premium)
    policy_records.append((
        "POL-2025-000006", 6, 6, 4, date(2023, 6, 1), date(2027, 6, 1), 2000000.00, "LAPSED"
    ))

    # Remaining 394 policies
    for idx in range(7, 401):
        pol_no = f"POL-2025-{idx:06d}"
        cust_id = ((idx - 1) % 200) + 1
        agent_id = ((idx - 1) % 14) + 1  # Exclude agent 15
        type_id = ((idx - 1) % 4) + 1
        
        # Stagger start dates between 2023 and 2025
        st_offset = rng.randint(0, 500)
        st_date = date(2023, 6, 1) + timedelta(days=st_offset)
        duration_years = rng.choice([1, 2, 3, 5])
        en_date = st_date + timedelta(days=365 * duration_years)
        
        # Coverage amounts
        if type_id == 1: # Motor
            sum_ins = rng.choice([200000.00, 400000.00, 600000.00, 800000.00, 1200000.00])
        elif type_id == 2: # Health
            sum_ins = rng.choice([300000.00, 500000.00, 1000000.00, 1500000.00])
        elif type_id == 3: # Home
            sum_ins = rng.choice([1500000.00, 2500000.00, 5000000.00, 7500000.00])
        else: # Life
            sum_ins = rng.choice([2500000.00, 5000000.00, 10000000.00])

        status = "EXPIRED" if en_date < date(2026, 10, 1) else "ACTIVE"
        policy_records.append((pol_no, cust_id, agent_id, type_id, st_date, en_date, sum_ins, status))

    for p in policy_records:
        sql.append(
            f"INSERT INTO policy (policy_no, customer_id, agent_id, type_id, start_date, end_date, sum_insured, status) "
            f"VALUES ('{p[0]}', {p[1]}, {p[2]}, {p[3]}, {format_date(p[4])}, {format_date(p[5])}, {p[6]:.2f}, '{p[7]}');"
        )

    # Advance sequence past 400
    sql.append("SELECT setval('policy_no_seq', 400, true);")

    # 6. BENEFICIARY (1-2 per policy, sum <= 100)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 6. BENEFICIARY (~600 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    b_id = 1
    rel_types = ["Spouse", "Child", "Parent", "Sibling"]
    for p in policy_records:
        pol_no = p[0]
        num_b = rng.choice([1, 2])
        if num_b == 1:
            sql.append(f"INSERT INTO beneficiary (beneficiary_id, policy_no, name, relationship, share_percent) VALUES ({b_id}, '{pol_no}', 'Nominee Primary', '{rng.choice(rel_types)}', 100.00);")
            b_id += 1
        else:
            sql.append(f"INSERT INTO beneficiary (beneficiary_id, policy_no, name, relationship, share_percent) VALUES ({b_id}, '{pol_no}', 'Nominee First', '{rng.choice(rel_types)}', 60.00);")
            b_id += 1
            sql.append(f"INSERT INTO beneficiary (beneficiary_id, policy_no, name, relationship, share_percent) VALUES ({b_id}, '{pol_no}', 'Nominee Second', '{rng.choice(rel_types)}', 40.00);")
            b_id += 1

    # 7. PREMIUM PAYMENTS (~1500 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 7. PREMIUM_PAYMENTS (~1500 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    modes = ["CASH", "CARD", "UPI", "NET_BANKING", "CHEQUE"]
    pay_id = 1
    # POL-2025-000006 is specifically LAPSED (no recent payments: only 1 payment on 2023-06-05)
    sql.append(f"INSERT INTO premium_payment (premium_id, policy_no, payment_date, amount, mode) VALUES ({pay_id}, 'POL-2025-000006', '2023-06-05', 15000.00, 'NET_BANKING');")
    pay_id += 1

    # For other policies, generate 2 to 5 installment payments
    for p in policy_records:
        pol_no = p[0]
        if pol_no == "POL-2025-000006":
            continue
        p_st = p[4]
        p_en = p[5]
        # payment amount roughly 2% of sum insured
        inst_amt = round(float(p[6]) * 0.015 / 2, 2)
        inst_amt = max(inst_amt, 1500.00)
        num_payments = rng.randint(2, 5)
        for k in range(num_payments):
            pay_date = p_st + timedelta(days=k * 180 + rng.randint(0, 30))
            if pay_date > date(2026, 10, 1):
                pay_date = date(2026, 9, rng.randint(1, 28))
            mode = rng.choice(modes)
            sql.append(f"INSERT INTO premium_payment (premium_id, policy_no, payment_date, amount, mode) VALUES ({pay_id}, '{pol_no}', {format_date(pay_date)}, {inst_amt:.2f}, '{mode}');")
            pay_id += 1

    # 8. ASSETS (~600 assets)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 8. ASSET (600 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    asset_id = 1
    asset_records = [] # (asset_id, policy_no, type, desc, value)
    
    # Edge case assets:
    # Asset 1 for POL-2023-000001 (expired policy)
    asset_records.append((1, "POL-2023-000001", "Vehicle", "Honda City 2021 TN-23-AB-1234", 300000.00))
    # Asset 2 for POL-2025-000002 (low coverage policy, sum insured 50k)
    asset_records.append((2, "POL-2025-000002", "Vehicle", "Maruti Swift 2019 TN-09-CD-5678", 50000.00))
    # Asset 3 for POL-2025-000003 (document pending)
    asset_records.append((3, "POL-2025-000003", "Health", "Insured Member Health Cover", 500000.00))
    # Asset 4 for POL-2025-000004 (awaiting inspection >7 days)
    asset_records.append((4, "POL-2025-000004", "Building", "Residential Villa, Anna Nagar, Chennai", 1000000.00))
    # Asset 5 for POL-2025-000005 (fraud investigation)
    asset_records.append((5, "POL-2025-000005", "Vehicle", "Hyundai Creta 2022 KA-01-EF-9012", 400000.00))
    # Asset 6 for POL-2025-000006 (lapsed policy)
    asset_records.append((6, "POL-2025-000006", "Life", "Primary Insured Life Assured", 2000000.00))
    asset_id = 7

    for p in policy_records:
        pol_no = p[0]
        type_id = p[3]
        if pol_no in ["POL-2023-000001", "POL-2025-000002", "POL-2025-000003", "POL-2025-000004", "POL-2025-000005", "POL-2025-000006"]:
            continue
        
        # 1 or 2 assets per policy
        num_a = 2 if (type_id == 1 and asset_id % 3 == 0) else 1
        for _ in range(num_a):
            if type_id == 1:
                atype = "Vehicle"
                adesc = f"Automobile Model-{asset_id} Reg TN-{rng.randint(10, 99)}-XX-{asset_id:04d}"
            elif type_id == 2:
                atype = "Health"
                adesc = f"Individual Health Schedule #{asset_id}"
            elif type_id == 3:
                atype = "Building"
                adesc = f"Property Structure Asset #{asset_id}, Plot #{rng.randint(1, 200)}"
            else:
                atype = "Life"
                adesc = f"Life Assured Portfolio Unit #{asset_id}"
            
            asset_records.append((asset_id, pol_no, atype, adesc, float(p[6])))
            asset_id += 1

    for a in asset_records:
        sql.append(f"INSERT INTO asset (asset_id, policy_no, asset_type, description, value) VALUES ({a[0]}, '{a[1]}', '{a[2]}', {escape_str(a[3])}, {a[4]:.2f});")

    # 9. INCIDENTS (~250 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 9. INCIDENT (~250 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    inc_types = ["Collision", "Theft", "Water Damage", "Fire", "Hospitalization", "Medical Emergency", "Vandalism"]
    inc_records = []
    
    # Edge case 1: Incident date AFTER policy end_date (Expired policy claim)
    # POL-2023-000001 ended on 2024-01-01. Incident occurred on 2024-03-15!
    inc_records.append((1, 1, date(2024, 3, 15), "Collision", "Vellore Bypass Road"))
    # Edge case 2: Incident for claim exceeding coverage
    inc_records.append((2, 2, date(2024, 6, 10), "Collision", "Anna Salai, Chennai"))
    # Edge case 3: Incident for pending documents
    inc_records.append((3, 3, date(2024, 8, 12), "Hospitalization", "Apollo Hospitals, Chennai"))
    # Edge case 4: Incident for aging inspection (>7 days waiting)
    inc_records.append((4, 4, date(2026, 9, 1), "Water Damage", "Anna Nagar West, Chennai"))
    # Edge case 5: Incident for fraud investigation
    inc_records.append((5, 5, date(2024, 4, 18), "Theft", "Indiranagar, Bangalore"))

    inc_id = 6
    # Create incidents across first 250 assets
    for a in asset_records[6:251]:
        # lookup policy start date
        pol = next(p for p in policy_records if p[0] == a[1])
        st_date = pol[4]
        # incident date between start_date and today
        delta_days = max(10, (date(2026, 9, 1) - st_date).days)
        inc_date = st_date + timedelta(days=rng.randint(5, delta_days))
        if inc_date > date(2026, 9, 20):
            inc_date = date(2026, 9, rng.randint(1, 20))
        itype = rng.choice(inc_types)
        loc = f"{rng.choice(cities)} Sector-{rng.randint(1, 25)}"
        inc_records.append((inc_id, a[0], inc_date, itype, loc))
        inc_id += 1

    for inc in inc_records:
        sql.append(f"INSERT INTO incident (incident_id, asset_id, incident_date, incident_type, location) VALUES ({inc[0]}, {inc[1]}, {format_date(inc[2])}, '{inc[3]}', {escape_str(inc[4])});")

    # 10. CLAIMS (~250 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 10. CLAIM (~250 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    claim_records = []
    # Edge case 1: Expired policy claim
    # filed_date >= incident_date (2024-03-20 >= 2024-03-15)
    claim_records.append((1, 1, 1, date(2024, 3, 20), 45000.00, "SUBMITTED"))
    
    # Edge case 2: Claim exceeding coverage (Policy sum insured is 50,000; claim is 150,000!)
    claim_records.append((2, 2, 2, date(2024, 6, 15), 150000.00, "SUBMITTED"))
    
    # Edge case 3: Claim for pending documents
    claim_records.append((3, 3, 3, date(2024, 8, 15), 75000.00, "SUBMITTED"))
    
    # Edge case 4: Claim awaiting inspection >7 days (filed on 2026-09-05, today is 2026-10-08 -> ~33 days waiting!)
    claim_records.append((4, 4, 4, date(2026, 9, 5), 120000.00, "SUBMITTED"))
    
    # Edge case 5: Claim for fraud investigation
    claim_records.append((5, 5, 5, date(2024, 4, 25), 320000.00, "SUBMITTED"))

    # Remaining claims
    for inc in inc_records[5:]:
        c_id = inc[0]
        # claims officer from employee 1..8
        officer_id = ((c_id - 1) % 8) + 1
        f_date = inc[2] + timedelta(days=rng.randint(0, 10))
        amt = round(rng.uniform(15000.00, 250000.00), 2)
        claim_records.append((c_id, inc[0], officer_id, f_date, amt, "SUBMITTED"))

    for c in claim_records:
        sql.append(f"INSERT INTO claim (claim_id, incident_id, employee_id, filed_date, claimed_amount, status) VALUES ({c[0]}, {c[1]}, {c[2]}, {format_date(c[3])}, {c[4]:.2f}, '{c[5]}');")

    # 11. DOCUMENTS
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 11. DOCUMENT (~500 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    doc_types = ["FIR Copy", "Repair Estimate", "Medical Bill", "Identity Proof", "Photographs of Damage", "Discharge Summary"]
    doc_id = 1

    # Edge cases:
    # Claim 3 has 1 PENDING document and 1 REJECTED document (fulfills R5)
    sql.append(f"INSERT INTO document (document_id, claim_id, doc_type, upload_date, verification_status, verified_by) VALUES ({doc_id}, 3, 'Medical Bill', '2024-08-16', 'PENDING', NULL);")
    doc_id += 1
    sql.append(f"INSERT INTO document (document_id, claim_id, doc_type, upload_date, verification_status, verified_by) VALUES ({doc_id}, 3, 'Discharge Summary', '2024-08-16', 'REJECTED', 1);")
    doc_id += 1

    # Documents for other claims
    for c in claim_records:
        if c[0] == 3:
            continue
        # Claim 4 (awaiting inspection) will have 1 VERIFIED document
        if c[0] == 4:
            sql.append(f"INSERT INTO document (document_id, claim_id, doc_type, upload_date, verification_status, verified_by) VALUES ({doc_id}, 4, 'Photographs of Damage', '2026-09-06', 'VERIFIED', 1);")
            doc_id += 1
            continue

        num_docs = rng.choice([1, 2, 3])
        for _ in range(num_docs):
            dtype = rng.choice(doc_types)
            udate = c[3] + timedelta(days=rng.randint(0, 3))
            v_stat = "VERIFIED" if c[0] > 10 else rng.choice(["VERIFIED", "PENDING"])
            v_by = c[2] if v_stat == "VERIFIED" else None
            v_by_str = str(v_by) if v_by is not None else "NULL"
            sql.append(f"INSERT INTO document (document_id, claim_id, doc_type, upload_date, verification_status, verified_by) VALUES ({doc_id}, {c[0]}, '{dtype}', {format_date(udate)}, '{v_stat}', {v_by_str});")
            doc_id += 1

    # 12. INSPECTIONS (for claims progressing past document verification)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 12. INSPECTION (~220 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    # Note: Claim 3 (pending docs) and Claim 4 (waiting >7 days) do NOT have inspections!
    # Adjusters: employee_id 9 to 13
    insp_id = 1
    insp_records = [] # (insp_id, claim_id, emp_id, findings, date)
    
    # Inspection for Claim 1 (Expired policy)
    insp_records.append((1, 1, 9, "Front bumper damage verified. Loss assessed.", date(2024, 3, 25)))
    # Inspection for Claim 2 (Exceeds coverage)
    insp_records.append((2, 2, 10, "Extensive engine damage from accident.", date(2024, 6, 20)))
    # Inspection for Claim 5 (Fraud claim)
    insp_records.append((3, 5, 11, "Suspected inconsistent dent patterns. Forwarded to investigation.", date(2024, 4, 28)))
    insp_id = 4

    for c in claim_records:
        c_id = c[0]
        if c_id in [1, 2, 3, 4, 5]:
            continue
        # Progress ~85% of claims to inspection
        if c_id <= 220:
            adj_id = 9 + ((c_id - 1) % 5)
            idate = c[3] + timedelta(days=rng.randint(1, 5))
            findings = f"Technical inspection completed for Claim #{c_id}. Loss parameters substantiated."
            insp_records.append((insp_id, c_id, adj_id, findings, idate))
            insp_id += 1

    for insp in insp_records:
        sql.append(f"INSERT INTO inspection (inspection_id, claim_id, employee_id, findings, inspection_date) VALUES ({insp[0]}, {insp[1]}, {insp[2]}, {escape_str(insp[3])}, {format_date(insp[4])});")

    # 13. INVESTIGATION (~40 rows)
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 13. INVESTIGATION (~40 rows - 1 confirms fraud, others mixed, some ongoing)")
    sql.append("-- ----------------------------------------------------------------------------")
    inv_records = []
    # Edge case: Fraud confirmed for Claim 5
    inv_records.append((
        1, 5, 
        "Suspicious duplicate claim history and vehicle damage mismatch",
        "Fraud confirmed: staged accident and forged repair bills",
        date(2024, 5, 1), date(2024, 5, 20)
    ))
    inv_id = 2

    # Investigators: employee 14 to 17
    # Allocate investigations across some inspected claims
    # Also create a few OPEN investigations (closed_date IS NULL) for claims that haven't reached decision!
    investigated_claim_ids = [5]
    for insp in insp_records:
        c_id = insp[1]
        if c_id in [1, 2, 5]:
            continue
        if len(inv_records) < 40 and c_id % 5 == 0:
            investigated_claim_ids.append(c_id)
            odate = insp[4] + timedelta(days=2)
            # Make the last 5 investigations OPEN (closed_date NULL) to test trigger T4 and ongoing state
            if len(inv_records) >= 35:
                inv_records.append((
                    inv_id, c_id,
                    f"Routine forensic review for high-value claim #{c_id}",
                    None,
                    odate, None
                ))
            else:
                cdate = odate + timedelta(days=rng.randint(5, 15))
                outcome = rng.choice([
                    "Inquiry cleared: legitimate accidental loss",
                    "No evidence of fraud detected; minor discrepancy corrected",
                    "Policyholder provided verified purchase receipt; claim substantiated"
                ])
                inv_records.append((
                    inv_id, c_id,
                    f"Independent damage assessment inquiry for claim #{c_id}",
                    outcome,
                    odate, cdate
                ))
            inv_id += 1

    for inv in inv_records:
        cdate_str = format_date(inv[5]) if inv[5] is not None else "NULL"
        outcome_str = escape_str(inv[3]) if inv[3] is not None else "NULL"
        sql.append(f"INSERT INTO investigation (investigation_id, claim_id, reason, outcome, opened_date, closed_date) VALUES ({inv[0]}, {inv[1]}, {escape_str(inv[2])}, {outcome_str}, {format_date(inv[4])}, {cdate_str});")

    # 14. ASSESSMENTS
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 14. ASSESSMENT (~190 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    asm_records = []
    # Assessment 1 for Claim 1 (Expired policy)
    asm_records.append((1, 1, None, 35000.00, date(2024, 3, 28)))
    # Assessment 2 for Claim 2 (Exceeds coverage)
    asm_records.append((2, 2, None, 140000.00, date(2024, 6, 25)))
    # Assessment 3 for Claim 5 (Fraud claim - links to Investigation 1)
    asm_records.append((3, 3, 1, 0.00, date(2024, 5, 22)))
    asm_id = 4

    # Map claim_id to closed investigation id
    closed_inv_by_claim = {inv[1]: inv[0] for inv in inv_records if inv[5] is not None}
    open_inv_claims = {inv[1] for inv in inv_records if inv[5] is None}

    for insp in insp_records[3:]:
        c_id = insp[1]
        # Skip claims with open investigations because decision cannot be made and we want them to remain under investigation
        if c_id in open_inv_claims:
            continue
        
        linked_inv = closed_inv_by_claim.get(c_id, None)
        adate = insp[4] + timedelta(days=rng.randint(1, 4))
        # Find claim amount
        c_rec = next(c for c in claim_records if c[0] == c_id)
        # Assessed amount between 70% and 95% of claimed amount
        assessed_val = round(c_rec[4] * rng.uniform(0.70, 0.95), 2)
        asm_records.append((asm_id, insp[0], linked_inv, assessed_val, adate))
        asm_id += 1

    for a in asm_records:
        inv_str = str(a[2]) if a[2] is not None else "NULL"
        sql.append(f"INSERT INTO assessment (assessment_id, inspection_id, investigation_id, assessed_amount, assessment_date) VALUES ({a[0]}, {a[1]}, {inv_str}, {a[3]:.2f}, {format_date(a[4])});")

    # 15. DECISIONS
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 15. DECISION (~180 rows)")
    sql.append("-- ----------------------------------------------------------------------------")
    rejection_reasons = [
        "Loss not covered under policy terms",
        "Fraudulent claim or staged accident",
        "Failure to provide required evidentiary documentation",
        "Pre-existing damage prior to policy inception",
        "Incident occurred outside territorial limits"
    ]
    dec_records = []
    # Decision 1 for Claim 1 (Expired policy) -> REJECTED
    dec_records.append((1, 1, "REJECTED", date(2024, 3, 30), "Loss not covered under policy terms"))
    # Decision 2 for Claim 2 (Exceeds coverage) -> REJECTED or APPROVED? Let's REJECT:
    dec_records.append((2, 2, "REJECTED", date(2024, 6, 28), "Loss not covered under policy terms"))
    # Decision 3 for Claim 5 (Fraud claim) -> REJECTED
    dec_records.append((3, 3, "REJECTED", date(2024, 5, 25), "Fraudulent claim or staged accident"))
    dec_id = 4

    # Ensure every rejection reason is represented at least 3 times across different officers!
    reason_cycle = 0
    for a in asm_records[3:]:
        adate = a[4] + timedelta(days=rng.randint(1, 3))
        # 80% APPROVED, 20% REJECTED
        if dec_id % 5 == 0:
            outcome = "REJECTED"
            reason = rejection_reasons[reason_cycle % len(rejection_reasons)]
            reason_cycle += 1
        else:
            outcome = "APPROVED"
            reason = None
        dec_records.append((dec_id, a[0], outcome, adate, reason))
        dec_id += 1

    for d in dec_records:
        sql.append(f"INSERT INTO decision (decision_id, assessment_id, outcome, decision_date) VALUES ({d[0]}, {d[1]}, '{d[2]}', {format_date(d[3])});")

    # 16. PAYMENTS & REJECTIONS
    sql.append("")
    sql.append("-- ----------------------------------------------------------------------------")
    sql.append("-- 16. PAYMENT & REJECTION (~180 rows respecting mutual exclusivity)")
    sql.append("-- ----------------------------------------------------------------------------")
    pay_id = 1
    rej_id = 1

    # Build relational maps to look up policy sum_insured for every assessment
    insp_to_claim = {insp[0]: insp[1] for insp in insp_records}
    claim_to_inc = {c[0]: c[1] for c in claim_records}
    inc_to_asset = {inc[0]: inc[1] for inc in inc_records}
    asset_to_pol = {a[0]: a[1] for a in asset_records}
    pol_to_sum = {p[0]: float(p[6]) for p in policy_records}

    asm_policy_sum = {}
    for a in asm_records:
        cid = insp_to_claim[a[1]]
        incid = claim_to_inc[cid]
        aid = inc_to_asset[incid]
        pno = asset_to_pol[aid]
        asm_policy_sum[a[0]] = pol_to_sum[pno]

    # Map assessment_id to assessed amount
    asm_dict = {a[0]: a[3] for a in asm_records}

    for d in dec_records:
        dec_id_val = d[0]
        outcome = d[2]
        ddate = d[3]
        if outcome == "APPROVED":
            assessed_amt = asm_dict[d[1]]
            pol_sum = asm_policy_sum[d[1]]
            ceiling = min(assessed_amt, pol_sum)
            # Pay within ceiling
            p_amt = max(100.00, round(ceiling * 0.95, 2))
            p_date = ddate + timedelta(days=rng.randint(1, 5))
            sql.append(f"INSERT INTO payment (payment_id, decision_id, amount_paid, payment_date) VALUES ({pay_id}, {dec_id_val}, {p_amt:.2f}, {format_date(p_date)});")
            pay_id += 1
        else:
            reason = d[4]
            sql.append(f"INSERT INTO rejection (rejection_id, decision_id, reason) VALUES ({rej_id}, {dec_id_val}, {escape_str(reason)});")
            rej_id += 1

    # Synchronize all serial sequences to their current max value
    sql.append("")
    sql.append("-- Synchronize sequences")
    tables = [
        ("customer", "customer_id"),
        ("agent", "agent_id"),
        ("policy_type", "type_id"),
        ("beneficiary", "beneficiary_id"),
        ("premium_payment", "premium_id"),
        ("asset", "asset_id"),
        ("incident", "incident_id"),
        ("employee", "employee_id"),
        ("claim", "claim_id"),
        ("document", "document_id"),
        ("inspection", "inspection_id"),
        ("investigation", "investigation_id"),
        ("assessment", "assessment_id"),
        ("decision", "decision_id"),
        ("payment", "payment_id"),
        ("rejection", "rejection_id"),
    ]
    for tbl, col in tables:
        sql.append(f"SELECT setval(pg_get_serial_sequence('{tbl}', '{col}'), COALESCE((SELECT MAX({col}) FROM {tbl}), 1), true);")

    sql.append("")
    sql.append("COMMIT;")
    sql.append("-- End of seed script")
    return "\n".join(sql)

if __name__ == "__main__":
    content = generate_seed_sql()
    with open("db/05_seed.sql", "w", encoding="utf-8") as f:
        f.write(content)
    print("Successfully generated db/05_seed.sql!")

