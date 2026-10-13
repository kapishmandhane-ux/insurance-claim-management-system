import React, { useState, useEffect } from 'react';
import {
  Shield, User, UserCheck, Users, Briefcase, FileText, CheckCircle,
  AlertTriangle, Clock, Activity, Search, Filter, Plus, ChevronRight,
  Eye, RefreshCw, BarChart2, PieChart, Wrench, ArrowUpRight, UploadCloud,
  AlertOctagon, CheckSquare, XCircle, Award, DollarSign, Calendar, MapPin,
  Building, Phone, Mail, FileCheck, Layers, FileCode
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
);

const API_BASE = ''; // Same host (FastAPI server)

export default function App() {
  // Navigation: 'customer', 'agent', 'officer', 'manager', 'directory', 'analytics'
  const [activePortal, setActivePortal] = useState('manager');

  // Directory Sub-tab: 'customers', 'agents', 'employees', 'policies', 'claims', 'providers'
  const [directoryTab, setDirectoryTab] = useState('customers');

  // Selected Entities
  const [selectedCustomerId, setSelectedCustomerId] = useState(1);
  const [selectedAgentId, setSelectedAgentId] = useState(1);
  const [selectedClaimId, setSelectedClaimId] = useState(null);
  const [claimDetail, setClaimDetail] = useState(null);

  // Data Collections
  const [customers, setCustomers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [claims, setClaims] = useState([]);
  const [serviceProviders, setServiceProviders] = useState([]);
  const [reportsData, setReportsData] = useState({});
  const [selectedReportKey, setSelectedReportKey] = useState('v_claim_turnaround_sla');

  // Portal-specific filtered data
  const [customerPolicies, setCustomerPolicies] = useState([]);
  const [customerClaims, setCustomerClaims] = useState([]);
  const [agentPolicies, setAgentPolicies] = useState([]);
  const [agentPerformance, setAgentPerformance] = useState(null);

  // Loading & Toast State
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Modal Control States
  const [modalType, setModalType] = useState(null);
  // 'add_customer', 'add_agent', 'add_employee', 'sell_policy', 'file_claim',
  // 'record_payment', 'inspect_claim', 'assess_claim', 'decide_claim', 'add_estimate'
  const [modalTarget, setModalTarget] = useState(null);

  // --------------------------------------------------------------------------
  // FORM STATES
  // --------------------------------------------------------------------------
  const [customerForm, setCustomerForm] = useState({ name: '', phone: '', email: '', address: '' });
  const [agentForm, setAgentForm] = useState({ name: '', license_no: '', contact: '' });
  const [employeeForm, setEmployeeForm] = useState({ name: '', role: 'CLAIMS_OFFICER', branch: 'Chennai Central' });
  const [policyForm, setPolicyForm] = useState({
    customer_id: 1, agent_id: 1, type_id: 1,
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date(Date.now() + 365*24*60*60*1000).toISOString().split('T')[0],
    sum_insured: 500000
  });
  const [claimForm, setClaimForm] = useState({
    policy_no: '',
    incident_type: 'Collision',
    location: 'Chennai Central',
    incident_date: new Date().toISOString().split('T')[0],
    claimed_amount: 35000,
    filed_date: new Date().toISOString().split('T')[0],
    employee_id: 1,
    incident_id: ''
  });
  const [incidentForm, setIncidentForm] = useState({
    asset_id: 1, incident_date: new Date().toISOString().split('T')[0],
    incident_type: 'Collision', location: 'Anna Salai, Chennai'
  });
  const [premiumForm, setPremiumForm] = useState({ policy_no: '', amount: 15000, mode: 'UPI' });
  const [inspectionForm, setInspectionForm] = useState({ employee_id: 2, findings: 'Vehicle physical inspection confirmed accidental impact on rear bumper and chassis alignment.' });
  const [investigationForm, setInvestigationForm] = useState({ reason: 'Suspicion of staged damage and inflated repair quote discrepancy.' });
  const [closeInvForm, setCloseInvForm] = useState({ outcome: 'Cleared: Forensic inspection confirmed authentic collision impact and legitimate loss.' });
  const [assessmentForm, setAssessmentForm] = useState({ inspection_id: 1, estimate_id: '', assessed_amount: 25000 });
  const [decisionForm, setDecisionForm] = useState({ outcome: 'APPROVED', amount_paid: 25000, reason: 'Loss verified under full comprehensive policy coverage terms.' });
  const [estimateForm, setEstimateForm] = useState({ provider_id: 1, parts_cost: 18000, labor_cost: 7000 });
  const [docUploadForm, setDocUploadForm] = useState({ doc_type: 'Damage Photograph', verification_status: 'PENDING' });

  // Filter & Search
  const [searchFilter, setSearchFilter] = useState('');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  // --------------------------------------------------------------------------
  // DATA FETCHING
  // --------------------------------------------------------------------------
  useEffect(() => {
    loadAllCoreData();
  }, []);

  const loadAllCoreData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchCustomers(),
        fetchAgents(),
        fetchEmployees(),
        fetchPolicies(),
        fetchClaims(),
        fetchServiceProviders(),
        fetchReport('v_claim_turnaround_sla'),
        fetchReport('v_fraud_scoring'),
        fetchReport('v_agent_performance'),
        fetchReport('v_premium_collection')
      ]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    const res = await fetch(`${API_BASE}/customers?limit=100`);
    if (res.ok) setCustomers(await res.json());
  };

  const fetchAgents = async () => {
    const res = await fetch(`${API_BASE}/agents?limit=100`);
    if (res.ok) setAgents(await res.json());
  };

  const fetchEmployees = async () => {
    const res = await fetch(`${API_BASE}/employees?limit=100`);
    if (res.ok) setEmployees(await res.json());
  };

  const fetchPolicies = async () => {
    const res = await fetch(`${API_BASE}/policies?limit=100`);
    if (res.ok) setPolicies(await res.json());
  };

  const fetchClaims = async () => {
    const res = await fetch(`${API_BASE}/claims?limit=100`);
    if (res.ok) setClaims(await res.json());
  };

  const fetchServiceProviders = async () => {
    const res = await fetch(`${API_BASE}/service-providers`);
    if (res.ok) setServiceProviders(await res.json());
  };

  const fetchReport = async (key) => {
    const res = await fetch(`${API_BASE}/reports/${key}`);
    if (res.ok) {
      const data = await res.json();
      setReportsData(prev => ({ ...prev, [key]: data }));
    }
  };

  const fetchClaimDetail = async (id) => {
    const res = await fetch(`${API_BASE}/claims/${id}`);
    if (res.ok) {
      const data = await res.json();
      setClaimDetail(data);
      setSelectedClaimId(id);
    }
  };

  // Update customer-specific data when selectedCustomerId changes
  useEffect(() => {
    if (selectedCustomerId) {
      fetch(`${API_BASE}/policies?customer_id=${selectedCustomerId}`)
        .then(r => r.ok ? r.json() : [])
        .then(data => setCustomerPolicies(data));
      fetch(`${API_BASE}/claims?customer_id=${selectedCustomerId}`)
        .then(r => r.ok ? r.json() : [])
        .then(data => setCustomerClaims(data));
    }
  }, [selectedCustomerId]);

  // Update agent-specific data when selectedAgentId changes
  useEffect(() => {
    if (selectedAgentId) {
      fetch(`${API_BASE}/policies?agent_id=${selectedAgentId}`)
        .then(r => r.ok ? r.json() : [])
        .then(data => setAgentPolicies(data));
      
      const perfList = reportsData['v_agent_performance']?.data || [];
      const myPerf = perfList.find(p => p.agent_id === Number(selectedAgentId));
      setAgentPerformance(myPerf || null);
    }
  }, [selectedAgentId, reportsData]);

  // --------------------------------------------------------------------------
  // FORM SUBMISSION HANDLERS (MUTATIONS)
  // --------------------------------------------------------------------------
  const handleAddCustomer = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customerForm)
      });
      if (res.ok) {
        const created = await res.json();
        showToast(`Customer #${created.customer_id} '${created.name}' registered!`);
        setModalType(null);
        setCustomerForm({ name: '', phone: '', email: '', address: '' });
        await fetchCustomers();
        setSelectedCustomerId(created.customer_id);
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to add customer', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleAddAgent = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/agents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(agentForm)
      });
      if (res.ok) {
        const created = await res.json();
        showToast(`Insurance Agent #${created.agent_id} '${created.name}' onboarded!`);
        setModalType(null);
        setAgentForm({ name: '', license_no: '', contact: '' });
        await fetchAgents();
        setSelectedAgentId(created.agent_id);
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to add agent', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/employees`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(employeeForm)
      });
      if (res.ok) {
        const created = await res.json();
        showToast(`Staff Member #${created.employee_id} '${created.name}' (${created.role}) enrolled!`);
        setModalType(null);
        setEmployeeForm({ name: '', role: 'CLAIMS_OFFICER', branch: 'Chennai Central' });
        await fetchEmployees();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to add employee', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleSellPolicy = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/policies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: Number(policyForm.customer_id),
          agent_id: Number(policyForm.agent_id),
          type_id: Number(policyForm.type_id),
          start_date: policyForm.start_date,
          end_date: policyForm.end_date,
          sum_insured: Number(policyForm.sum_insured),
          status: 'ACTIVE'
        })
      });
      if (res.ok) {
        const created = await res.json();
        showToast(`Policy '${created.policy_no}' issued successfully!`);
        setModalType(null);
        await fetchPolicies();
        if (selectedAgentId) {
          fetch(`${API_BASE}/policies?agent_id=${selectedAgentId}`)
            .then(r => r.json()).then(data => setAgentPolicies(data));
        }
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to issue policy', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleFileClaim = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        claimed_amount: Number(claimForm.claimed_amount),
        filed_date: claimForm.filed_date,
        employee_id: Number(claimForm.employee_id) || 1
      };
      if (claimForm.policy_no) {
        payload.policy_no = claimForm.policy_no;
        payload.incident_type = claimForm.incident_type || 'Collision';
        payload.location = claimForm.location || 'Chennai';
        payload.incident_date = claimForm.incident_date || claimForm.filed_date;
      } else if (claimForm.incident_id) {
        payload.incident_id = Number(claimForm.incident_id);
      } else {
        showToast('Please select or specify a policy number', 'error');
        return;
      }

      const res = await fetch(`${API_BASE}/claims`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const created = await res.json();
        showToast(`Claim #${created.claim_id} filed! Auto-synced to SUBMITTED by Trigger T7.`);
        setModalType(null);
        await fetchClaims();
        fetchClaimDetail(created.claim_id);
      } else {
        const err = await res.json();
        showToast(err.detail || 'Filing rejected by DB constraint', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/policies/${premiumForm.policy_no}/premium-payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(premiumForm.amount),
          mode: premiumForm.mode,
          payment_date: new Date().toISOString().split('T')[0]
        })
      });
      if (res.ok) {
        showToast(`Premium of ₹${Number(premiumForm.amount).toLocaleString()} credited for policy ${premiumForm.policy_no}!`);
        setModalType(null);
        fetchReport('v_agent_performance');
        fetchReport('v_premium_collection');
      } else {
        const err = await res.json();
        showToast(err.detail || 'Payment rejected', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleVerifyDocument = async (docId, status) => {
    try {
      const res = await fetch(`${API_BASE}/documents/${docId}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verification_status: status, verified_by: 1 })
      });
      if (res.ok) {
        showToast(`Document marked as ${status}!`);
        if (selectedClaimId) fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Action failed', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateInspection = async (e) => {
    e.preventDefault();
    if (!modalTarget) return;
    try {
      const res = await fetch(`${API_BASE}/claims/${modalTarget}/inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inspectionForm)
      });
      if (res.ok) {
        showToast('Damage inspection recorded! Claim status &rarr; UNDER_INSPECTION');
        setModalType(null);
        fetchClaimDetail(modalTarget);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Inspection failed', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    if (!modalTarget) return;
    try {
      const payload = {
        inspection_id: Number(assessmentForm.inspection_id),
        assessed_amount: Number(assessmentForm.assessed_amount)
      };
      if (assessmentForm.estimate_id) {
        payload.estimate_id = Number(assessmentForm.estimate_id);
      }
      const res = await fetch(`${API_BASE}/claims/${modalTarget}/assessments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Loss assessment quantified! Status &rarr; ASSESSED');
        setModalType(null);
        fetchClaimDetail(modalTarget);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Assessment failed', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateDecision = async (e) => {
    e.preventDefault();
    if (!modalTarget) return; // assessment_id
    try {
      const payload = { outcome: decisionForm.outcome };
      if (decisionForm.outcome === 'APPROVED') {
        payload.amount_paid = Number(decisionForm.amount_paid);
      } else {
        payload.reason = decisionForm.reason;
      }
      const res = await fetch(`${API_BASE}/assessments/${modalTarget}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast(`Adjudication finalized! Decision is ${decisionForm.outcome}`);
        setModalType(null);
        if (selectedClaimId) fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Decision rejected by DB constraint', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!selectedClaimId) return;
    try {
      const res = await fetch(`${API_BASE}/claims/${selectedClaimId}/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(docUploadForm)
      });
      if (res.ok) {
        showToast('Document uploaded successfully!');
        setDocUploadForm({ doc_type: 'Damage Photograph', verification_status: 'PENDING' });
        fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Upload failed', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateEstimate = async (e) => {
    e.preventDefault();
    if (!modalTarget) return; // claim_id
    try {
      const res = await fetch(`${API_BASE}/claims/${modalTarget}/estimates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: Number(estimateForm.provider_id) || (serviceProviders[0]?.provider_id || 1),
          parts_cost: Number(estimateForm.parts_cost),
          labor_cost: Number(estimateForm.labor_cost),
          status: 'APPROVED'
        })
      });
      if (res.ok) {
        showToast('Itemized repair estimate submitted successfully!');
        setModalType(null);
        if (selectedClaimId) fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Estimate rejected', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleOpenInvestigation = async (e) => {
    e.preventDefault();
    if (!modalTarget) return; // claim_id
    try {
      const res = await fetch(`${API_BASE}/claims/${modalTarget}/investigations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: investigationForm.reason })
      });
      if (res.ok) {
        showToast('Forensic investigation opened! Claim status → UNDER_INVESTIGATION');
        setModalType(null);
        if (selectedClaimId) fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to open inquiry', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCloseInvestigation = async (e) => {
    e.preventDefault();
    if (!modalTarget) return; // investigation_id
    try {
      const res = await fetch(`${API_BASE}/investigations/${modalTarget}/close`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outcome: closeInvForm.outcome })
      });
      if (res.ok) {
        showToast('Forensic inquiry concluded successfully!');
        setModalType(null);
        if (selectedClaimId) fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to close inquiry', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const openAssessmentModal = async (claimId) => {
    let detail = claimDetail;
    if (!detail || detail.claim?.claim_id !== claimId) {
      const res = await fetch(`${API_BASE}/claims/${claimId}`);
      if (res.ok) {
        detail = await res.json();
        setClaimDetail(detail);
      }
    }
    const defaultInspId = detail?.inspections?.[0]?.inspection_id || 1;
    const defaultEstId = detail?.repair_estimates?.[0]?.estimate_id || '';
    const defaultAmount = detail?.repair_estimates?.[0]?.total_estimate || detail?.claim?.claimed_amount || 25000;

    setAssessmentForm({
      inspection_id: defaultInspId,
      estimate_id: defaultEstId,
      assessed_amount: defaultAmount
    });
    setModalTarget(claimId);
    setModalType('assess_claim');
  };

  const openDecisionModal = async (claimId) => {
    let detail = claimDetail;
    if (!detail || detail.claim?.claim_id !== claimId) {
      const res = await fetch(`${API_BASE}/claims/${claimId}`);
      if (res.ok) {
        detail = await res.json();
        setClaimDetail(detail);
      }
    }
    const asm = detail?.assessments?.[0];
    if (!asm) {
      showToast(`Claim #${claimId} has no formulated assessment yet. Please quantify loss assessment first.`, 'error');
      return;
    }
    const maxPayable = Math.min(Number(asm.assessed_amount), Number(detail?.policy?.sum_insured || asm.assessed_amount));
    setModalTarget(asm.assessment_id);
    setDecisionForm({
      outcome: 'APPROVED',
      amount_paid: maxPayable,
      reason: 'Loss verified under full comprehensive policy coverage terms.'
    });
    setModalType('decide_claim');
  };

  // --------------------------------------------------------------------------
  // CHART CONFIGURATIONS
  // --------------------------------------------------------------------------
  const statusCounts = {
    SETTLED: claims.filter(c => c.status === 'SETTLED').length,
    APPROVED: claims.filter(c => c.status === 'APPROVED').length,
    ASSESSED: claims.filter(c => c.status === 'ASSESSED').length,
    UNDER_INSPECTION: claims.filter(c => c.status === 'UNDER_INSPECTION').length,
    DOCUMENTS_PENDING: claims.filter(c => ['SUBMITTED', 'DOCUMENTS_PENDING'].includes(c.status)).length,
    REJECTED: claims.filter(c => c.status === 'REJECTED').length
  };

  const statusDonutData = {
    labels: ['Settled', 'Approved', 'Assessed', 'Under Inspection', 'Pending Docs', 'Rejected'],
    datasets: [{
      data: Object.values(statusCounts),
      backgroundColor: ['#059669', '#10b981', '#2563eb', '#6366f1', '#f59e0b', '#ef4444'],
      borderWidth: 0
    }]
  };

  const slaRows = reportsData['v_claim_turnaround_sla']?.data || [];
  const slaChartData = {
    labels: ['Within SLA', 'At Risk (>20d)', 'Breached (>30d)'],
    datasets: [{
      label: 'Claims',
      data: [
        slaRows.filter(r => r.sla_status === 'WITHIN_SLA').length,
        slaRows.filter(r => r.sla_status === 'AT_RISK').length,
        slaRows.filter(r => r.sla_status === 'BREACHED').length
      ],
      backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
      borderRadius: 4
    }]
  };

  const activeCustomer = customers.find(c => c.customer_id === Number(selectedCustomerId)) || customers[0] || {};
  const activeAgent = agents.find(a => a.agent_id === Number(selectedAgentId)) || agents[0] || {};

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Toast Alert */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '24px',
          zIndex: 99999,
          background: toast.type === 'error' ? '#7f1d1d' : '#064e3b',
          color: '#ffffff',
          border: toast.type === 'error' ? '1px solid #b91c1c' : '1px solid #059669',
          padding: '10px 18px',
          borderRadius: '6px',
          fontWeight: 600,
          boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.875rem',
          animation: 'fadeIn 0.18s ease'
        }}>
          {toast.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle size={16} />}
          {toast.message}
        </div>
      )}

      {/* Top Navbar */}
      <header style={{
        background: '#0b1120',
        borderBottom: '1px solid #1e293b',
        padding: '12px 24px',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            background: '#1d4ed8',
            width: '36px',
            height: '36px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
          }}>
            <Shield size={20} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc', letterSpacing: '-0.015em' }}>
                CLAIMSPHERE ENTERPRISE
              </span>
              <span style={{
                background: 'rgba(16, 185, 129, 0.1)',
                color: '#34d399',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                padding: '2px 7px',
                borderRadius: '4px',
                fontSize: '0.6875rem',
                fontWeight: 600,
                letterSpacing: '0.03em',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} className="pulse-glow" />
                ONLINE • POSTGRESQL 16
              </span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
              Core Policy Underwriting & Claims Adjudication Infrastructure
            </p>
          </div>
        </div>

        {/* Dedicated Portals Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#090e1a', padding: '4px', borderRadius: '6px', border: '1px solid #1e293b', flexWrap: 'wrap' }}>
          {[
            { id: 'customer', label: 'Policyholder Portal', icon: User },
            { id: 'agent', label: 'Broker Distribution', icon: Briefcase },
            { id: 'officer', label: 'Adjuster Workbench', icon: CheckSquare },
            { id: 'manager', label: 'Executive Operations', icon: Award },
            { id: 'directory', label: 'Master Directory', icon: Layers },
            { id: 'analytics', label: 'Relational Analytics & SLAs', icon: BarChart2 }
          ].map(p => {
            const Icon = p.icon;
            const isActive = activePortal === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setActivePortal(p.id)}
                style={{
                  background: isActive ? '#2563eb' : 'transparent',
                  color: isActive ? '#ffffff' : '#94a3b8',
                  border: isActive ? '1px solid rgba(255, 255, 255, 0.15)' : '1px solid transparent',
                  padding: '6px 12px',
                  borderRadius: '4px',
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 600 : 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'background 0.15s ease, color 0.15s ease'
                }}
              >
                <Icon size={14} color={isActive ? '#ffffff' : '#64748b'} />
                {p.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Workspace Area */}
      <main style={{ flex: 1, padding: '24px', maxWidth: '1600px', margin: '0 auto', width: '100%' }}>
        
        {/* =================================================================== */}
        {/* PORTAL 1: CUSTOMER SELF-SERVICE PORTAL */}
        {/* =================================================================== */}
        {activePortal === 'customer' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            
            {/* Customer Banner & Selector */}
            <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', borderLeft: '4px solid #38bdf8' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User size={24} color="#38bdf8" />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>
                      {activeCustomer.name || 'Insured Customer'}
                    </h2>
                    <span className="badge badge-submitted">Customer #{activeCustomer.customer_id}</span>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Email: {activeCustomer.email} • Phone: {activeCustomer.phone} • Address: {activeCustomer.address}
                  </p>
                </div>
              </div>

              {/* Actions & Customer Switcher */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <select
                  value={selectedCustomerId}
                  onChange={e => setSelectedCustomerId(Number(e.target.value))}
                  className="glass-input"
                  style={{ width: '220px', fontSize: '0.82rem' }}
                >
                  {customers.map(c => (
                    <option key={c.customer_id} value={c.customer_id}>
                      #{c.customer_id}: {c.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => setModalType('add_customer')}
                  className="glass-button"
                  style={{ background: 'linear-gradient(135deg, #0284c7, #06b6d4)' }}
                >
                  <Plus size={15} /> Add New Customer
                </button>

                <button
                  onClick={() => setModalType('file_claim')}
                  className="glass-button"
                >
                  <FileText size={15} /> File a Claim
                </button>
              </div>
            </div>

            {/* Customer's Policies & Claims Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: '20px' }}>
              
              {/* Box 1: My Active Policies */}
              <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                    My Covered Insurance Policies ({customerPolicies.length})
                  </h3>
                  <button onClick={() => setModalType('sell_policy')} className="glass-button-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                    <Plus size={12} /> Buy/Add Policy
                  </button>
                </div>

                {customerPolicies.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', padding: '20px 0' }}>No active policies under this customer profile.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {customerPolicies.map(p => (
                      <div key={p.policy_no} style={{ background: 'rgba(15, 23, 42, 0.7)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem' }}>{p.policy_no}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Valid: {p.start_date} to {p.end_date}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>
                            ₹{Number(p.sum_insured).toLocaleString()}
                          </div>
                          <span className={`badge ${p.status === 'ACTIVE' ? 'badge-approved' : 'badge-rejected'}`} style={{ fontSize: '0.65rem' }}>
                            {p.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Box 2: My Claims History */}
              <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                    My Indemnity Claims ({customerClaims.length})
                  </h3>
                  <button onClick={() => setModalType('file_claim')} className="glass-button" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                    <Plus size={12} /> New Claim
                  </button>
                </div>

                {customerClaims.length === 0 ? (
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', padding: '20px 0' }}>No claims filed yet. Your coverage is completely intact!</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {customerClaims.map(c => (
                      <div
                        key={c.claim_id}
                        onClick={() => fetchClaimDetail(c.claim_id)}
                        style={{
                          background: 'rgba(15, 23, 42, 0.7)',
                          padding: '14px',
                          borderRadius: '10px',
                          border: '1px solid var(--border-color)',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem' }}>Claim #{c.claim_id}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Filed: {c.filed_date} • {c.incident_type || 'Peril Loss'}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, color: '#fff' }}>₹{Number(c.claimed_amount).toLocaleString()}</div>
                          <span className={`badge badge-${c.status.toLowerCase().replace('_', '-')}`} style={{ fontSize: '0.65rem' }}>
                            {c.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {/* =================================================================== */}
        {/* PORTAL 2: AGENT SALES & BROKERING HUB */}
        {/* =================================================================== */}
        {activePortal === 'agent' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            
            {/* Agent Banner & Selector */}
            <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', borderLeft: '4px solid #818cf8' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(129, 140, 248, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Briefcase size={24} color="#818cf8" />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>
                      {activeAgent.name || 'Insurance Broker'}
                    </h2>
                    <span className="badge badge-under-inspection">Agent #{activeAgent.agent_id}</span>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    License: {activeAgent.license_no} • Contact: {activeAgent.contact}
                  </p>
                </div>
              </div>

              {/* Actions & Agent Switcher */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <select
                  value={selectedAgentId}
                  onChange={e => setSelectedAgentId(Number(e.target.value))}
                  className="glass-input"
                  style={{ width: '220px', fontSize: '0.82rem' }}
                >
                  {agents.map(a => (
                    <option key={a.agent_id} value={a.agent_id}>
                      #{a.agent_id}: {a.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => setModalType('add_agent')}
                  className="glass-button"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
                >
                  <Plus size={15} /> Add New Agent
                </button>

                <button
                  onClick={() => setModalType('sell_policy')}
                  className="glass-button"
                >
                  <FileText size={15} /> Issue New Policy
                </button>
              </div>
            </div>

            {/* Performance KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
              <div className="glass-panel" style={{ padding: '18px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Policies Sold</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginTop: '6px' }}>
                  {agentPerformance ? agentPerformance.policies_sold : agentPolicies.length}
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '18px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Premium Inflow</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981', marginTop: '6px' }}>
                  ₹{agentPerformance ? Number(agentPerformance.premium_collected).toLocaleString() : '0'}
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '18px' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Company Revenue Rank</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#818cf8', marginTop: '6px' }}>
                  #{agentPerformance?.rank_by_premium || 1} (DENSE_RANK)
                </div>
              </div>
            </div>

            {/* Brokered Policies Table */}
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                  Client Portfolio Brokered by {activeAgent.name} ({agentPolicies.length})
                </h3>
                <button
                  onClick={() => {
                    setPremiumForm(prev => ({ ...prev, policy_no: agentPolicies[0]?.policy_no || '' }));
                    setModalType('record_payment');
                  }}
                  className="glass-button-secondary"
                  style={{ fontSize: '0.78rem' }}
                >
                  <DollarSign size={14} /> Collect Premium Installment
                </button>
              </div>

              <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '10px' }}>POLICY NO</th>
                      <th style={{ padding: '10px' }}>CUSTOMER ID</th>
                      <th style={{ padding: '10px' }}>START DATE</th>
                      <th style={{ padding: '10px' }}>END DATE</th>
                      <th style={{ padding: '10px' }}>SUM INSURED</th>
                      <th style={{ padding: '10px' }}>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentPolicies.map(p => (
                      <tr key={p.policy_no} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>{p.policy_no}</td>
                        <td style={{ padding: '10px', color: 'var(--text-muted)' }}>Customer #{p.customer_id}</td>
                        <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{p.start_date}</td>
                        <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{p.end_date}</td>
                        <td style={{ padding: '10px', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                          ₹{Number(p.sum_insured).toLocaleString()}
                        </td>
                        <td style={{ padding: '10px' }}>
                          <span className={`badge ${p.status === 'ACTIVE' ? 'badge-approved' : 'badge-rejected'}`} style={{ fontSize: '0.65rem' }}>
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* =================================================================== */}
        {/* PORTAL 3: CLAIMS OFFICER & ADJUSTER WORKBENCH */}
        {/* =================================================================== */}
        {activePortal === 'officer' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            
            <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', borderLeft: '4px solid #34d399' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(52, 211, 153, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckSquare size={24} color="#34d399" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>Claims Officer & Adjuster Desk</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Triage queue: Validate documents, conduct damage examinations, and quantify appraisals
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setModalType('add_employee')} className="glass-button" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                  <Plus size={15} /> Add Claims Staff / Adjuster
                </button>
                <button onClick={() => fetchClaims()} className="glass-button-secondary">
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            {/* Kanban / Triage Pipeline */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
              
              {/* Queue 1: Needs Document Verification */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fbbf24' }}>
                    1. Awaiting Document Audit ({claims.filter(c => ['SUBMITTED', 'DOCUMENTS_PENDING'].includes(c.status)).length})
                  </span>
                  <span className="badge badge-documents-pending">Step 1</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '550px', overflowY: 'auto' }}>
                  {claims.filter(c => ['SUBMITTED', 'DOCUMENTS_PENDING'].includes(c.status)).map(c => (
                    <div key={c.claim_id} onClick={() => fetchClaimDetail(c.claim_id)} style={{ background: 'rgba(15, 23, 42, 0.7)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 700, color: '#fff' }}>Claim #{c.claim_id}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{c.filed_date}</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Policy: {c.policy_no} • {c.incident_type}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                        <span style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>₹{Number(c.claimed_amount).toLocaleString()}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalTarget(c.claim_id);
                            setModalType('inspect_claim');
                          }}
                          className="glass-button-secondary"
                          style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                        >
                          + Inspect
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Queue 2: Under Inspection */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#c084fc' }}>
                    2. Under Physical Inspection ({claims.filter(c => c.status === 'UNDER_INSPECTION').length})
                  </span>
                  <span className="badge badge-under-inspection">Step 2</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '550px', overflowY: 'auto' }}>
                  {claims.filter(c => c.status === 'UNDER_INSPECTION').map(c => (
                    <div key={c.claim_id} onClick={() => fetchClaimDetail(c.claim_id)} style={{ background: 'rgba(15, 23, 42, 0.7)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 700, color: '#fff' }}>Claim #{c.claim_id}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{c.filed_date}</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Adjuster: {c.employee_name}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                        <span style={{ fontWeight: 700, color: '#fff' }}>₹{Number(c.claimed_amount).toLocaleString()}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalTarget(c.claim_id);
                            setModalType('assess_claim');
                          }}
                          className="glass-button"
                          style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                        >
                          + Assess Loss
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Queue 3: Ready for Managerial Adjudication */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#22d3ee' }}>
                    3. Quantified Appraisals ({claims.filter(c => c.status === 'ASSESSED').length})
                  </span>
                  <span className="badge badge-assessed">Ready</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '550px', overflowY: 'auto' }}>
                  {claims.filter(c => c.status === 'ASSESSED').map(c => (
                    <div key={c.claim_id} onClick={() => fetchClaimDetail(c.claim_id)} style={{ background: 'rgba(15, 23, 42, 0.7)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 700, color: '#fff' }}>Claim #{c.claim_id}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{c.filed_date}</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Awaiting Manager Approval
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                        <span style={{ fontWeight: 700, color: '#10b981' }}>₹{Number(c.claimed_amount).toLocaleString()}</span>
                        <span className="badge badge-assessed">ASSESSED</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* =================================================================== */}
        {/* PORTAL 4: EXECUTIVE MANAGER COCKPIT */}
        {/* =================================================================== */}
        {activePortal === 'manager' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            
            <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', borderLeft: '4px solid #f59e0b' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(245, 158, 11, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Award size={24} color="#f59e0b" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>Executive Manager Cockpit</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Adjudicate decisions, authorize payouts, monitor SLA breaches, and inspect forensic fraud scores
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setModalType('add_employee')} className="glass-button" style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}>
                  <Plus size={15} /> Add Executive / Manager
                </button>
                <button onClick={() => loadAllCoreData()} className="glass-button-secondary">
                  <RefreshCw size={14} /> Refresh All
                </button>
              </div>
            </div>

            {/* Manager Adjudication Pending Queue */}
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                  Claims Requiring Managerial Settlement Authorization ({claims.filter(c => c.status === 'ASSESSED').length})
                </h3>
                <span className="badge badge-assessed">Single-Txn Execution</span>
              </div>

              {claims.filter(c => c.status === 'ASSESSED').length === 0 ? (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', padding: '16px 0' }}>All assessed claims have been successfully adjudicated.</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '14px' }}>
                  {claims.filter(c => c.status === 'ASSESSED').map(c => (
                    <div key={c.claim_id} style={{ background: 'rgba(15, 23, 42, 0.8)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 800, color: '#fff', fontSize: '1rem' }}>Claim #{c.claim_id}</span>
                        <span style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>₹{Number(c.claimed_amount).toLocaleString()}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Policy: {c.policy_no} • Handled by: {c.employee_name}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                        <button
                          onClick={async () => {
                            await fetchClaimDetail(c.claim_id);
                            // find assessment
                            fetch(`${API_BASE}/claims/${c.claim_id}`)
                              .then(r => r.json())
                              .then(det => {
                                const asm = det.assessments[0];
                                if (asm) {
                                  setModalTarget(asm.assessment_id);
                                  setDecisionForm({ outcome: 'APPROVED', amount_paid: asm.assessed_amount, reason: '' });
                                  setModalType('decide_claim');
                                }
                              });
                          }}
                          className="glass-button"
                          style={{ flex: 1, padding: '6px 10px', fontSize: '0.8rem', background: '#10b981' }}
                        >
                          Approve Payout
                        </button>
                        <button
                          onClick={async () => {
                            await fetchClaimDetail(c.claim_id);
                            fetch(`${API_BASE}/claims/${c.claim_id}`)
                              .then(r => r.json())
                              .then(det => {
                                const asm = det.assessments[0];
                                if (asm) {
                                  setModalTarget(asm.assessment_id);
                                  setDecisionForm({ outcome: 'REJECTED', amount_paid: '', reason: 'Investigation revealed violation of policy terms.' });
                                  setModalType('decide_claim');
                                }
                              });
                          }}
                          className="glass-button-secondary"
                          style={{ flex: 1, padding: '6px 10px', fontSize: '0.8rem', color: '#f43f5e' }}
                        >
                          Reject Claim
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Forensic Fraud Radar */}
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                  Forensic Fraud Scoring Radar (v_fraud_scoring)
                </h3>
                <span className="badge tier-critical">Automated Risk Analysis</span>
              </div>

              <div style={{ overflowX: 'auto', maxHeight: '400px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '10px' }}>CLAIM ID</th>
                      <th style={{ padding: '10px' }}>STATUS</th>
                      <th style={{ padding: '10px' }}>CLAIMED</th>
                      <th style={{ padding: '10px' }}>SUM INSURED</th>
                      <th style={{ padding: '10px' }}>FRAUD SCORE</th>
                      <th style={{ padding: '10px' }}>RISK TIER</th>
                      <th style={{ padding: '10px' }}>FLAGS DETECTED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reportsData['v_fraud_scoring']?.data || []).slice(0, 8).map(r => (
                      <tr key={r.claim_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>#{r.claim_id}</td>
                        <td style={{ padding: '10px' }}><span className="badge badge-submitted">{r.claim_status}</span></td>
                        <td style={{ padding: '10px', color: '#fff' }}>₹{Number(r.claimed_amount).toLocaleString()}</td>
                        <td style={{ padding: '10px', color: 'var(--text-muted)' }}>₹{Number(r.sum_insured).toLocaleString()}</td>
                        <td style={{ padding: '10px', fontWeight: 800, color: r.fraud_risk_score >= 70 ? '#f43f5e' : '#10b981' }}>
                          {r.fraud_risk_score} / 100
                        </td>
                        <td style={{ padding: '10px' }}>
                          <span className={`badge tier-${r.risk_tier.toLowerCase()}`}>{r.risk_tier}</span>
                        </td>
                        <td style={{ padding: '10px', color: 'var(--text-dim)', fontSize: '0.75rem' }}>
                          {r.risk_indicators || 'Clean submission'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* =================================================================== */}
        {/* PORTAL 5: ALL DIRECTORY RECORDS */}
        {/* =================================================================== */}
        {activePortal === 'directory' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>Platform Enterprise Directory</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Manage customers, agents, claims staff, policies, and network garages
                </p>
              </div>

              {/* Sub-tabs */}
              <div style={{ display: 'flex', gap: '6px', background: 'rgba(15, 23, 42, 0.8)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                {['customers', 'agents', 'employees', 'policies', 'claims', 'providers'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setDirectoryTab(tab)}
                    style={{
                      background: directoryTab === tab ? 'var(--accent-cyan)' : 'transparent',
                      color: directoryTab === tab ? '#000' : 'var(--text-muted)',
                      border: 'none',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textTransform: 'uppercase'
                    }}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Table Viewer */}
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              
              {/* Directory: CUSTOMERS */}
              {directoryTab === 'customers' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>All Insured Customers ({customers.length})</h3>
                    <button onClick={() => setModalType('add_customer')} className="glass-button" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                      <Plus size={14} /> Add Customer
                    </button>
                  </div>
                  <div style={{ overflowX: 'auto', maxHeight: '550px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '10px' }}>ID</th>
                          <th style={{ padding: '10px' }}>NAME</th>
                          <th style={{ padding: '10px' }}>EMAIL</th>
                          <th style={{ padding: '10px' }}>PHONE</th>
                          <th style={{ padding: '10px' }}>ADDRESS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customers.map(c => (
                          <tr key={c.customer_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>#{c.customer_id}</td>
                            <td style={{ padding: '10px', color: '#fff' }}>{c.name}</td>
                            <td style={{ padding: '10px', color: 'var(--text-muted)' }}>{c.email}</td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{c.phone}</td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{c.address}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Directory: AGENTS */}
              {directoryTab === 'agents' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Certified Insurance Agents ({agents.length})</h3>
                    <button onClick={() => setModalType('add_agent')} className="glass-button" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                      <Plus size={14} /> Add Agent
                    </button>
                  </div>
                  <div style={{ overflowX: 'auto', maxHeight: '550px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '10px' }}>ID</th>
                          <th style={{ padding: '10px' }}>AGENT NAME</th>
                          <th style={{ padding: '10px' }}>LICENSE NUMBER</th>
                          <th style={{ padding: '10px' }}>CONTACT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {agents.map(a => (
                          <tr key={a.agent_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>#{a.agent_id}</td>
                            <td style={{ padding: '10px', color: '#fff' }}>{a.name}</td>
                            <td style={{ padding: '10px', color: 'var(--accent-cyan)' }}>{a.license_no}</td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{a.contact}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Directory: EMPLOYEES */}
              {directoryTab === 'employees' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Claims Department Personnel ({employees.length})</h3>
                    <button onClick={() => setModalType('add_employee')} className="glass-button" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                      <Plus size={14} /> Add Staff
                    </button>
                  </div>
                  <div style={{ overflowX: 'auto', maxHeight: '550px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '10px' }}>ID</th>
                          <th style={{ padding: '10px' }}>NAME</th>
                          <th style={{ padding: '10px' }}>ROLE</th>
                          <th style={{ padding: '10px' }}>BRANCH</th>
                        </tr>
                      </thead>
                      <tbody>
                        {employees.map(e => (
                          <tr key={e.employee_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>#{e.employee_id}</td>
                            <td style={{ padding: '10px', color: '#fff' }}>{e.name}</td>
                            <td style={{ padding: '10px' }}><span className="badge badge-under-inspection">{e.role}</span></td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{e.branch}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Directory: POLICIES */}
              {directoryTab === 'policies' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Active Policies Portfolio ({policies.length})</h3>
                    <button onClick={() => setModalType('sell_policy')} className="glass-button" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                      <Plus size={14} /> Issue Policy
                    </button>
                  </div>
                  <div style={{ overflowX: 'auto', maxHeight: '550px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '10px' }}>POLICY NO</th>
                          <th style={{ padding: '10px' }}>CUSTOMER</th>
                          <th style={{ padding: '10px' }}>AGENT</th>
                          <th style={{ padding: '10px' }}>START DATE</th>
                          <th style={{ padding: '10px' }}>END DATE</th>
                          <th style={{ padding: '10px' }}>SUM INSURED</th>
                          <th style={{ padding: '10px' }}>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {policies.map(p => (
                          <tr key={p.policy_no} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>{p.policy_no}</td>
                            <td style={{ padding: '10px' }}>Customer #{p.customer_id}</td>
                            <td style={{ padding: '10px' }}>Agent #{p.agent_id}</td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{p.start_date}</td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{p.end_date}</td>
                            <td style={{ padding: '10px', fontWeight: 600, color: 'var(--accent-cyan)' }}>₹{Number(p.sum_insured).toLocaleString()}</td>
                            <td style={{ padding: '10px' }}><span className="badge badge-approved">{p.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Directory: CLAIMS */}
              {directoryTab === 'claims' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>All Claims Register ({claims.length})</h3>
                    <button onClick={() => setModalType('file_claim')} className="glass-button" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                      <Plus size={14} /> File Claim
                    </button>
                  </div>
                  <div style={{ overflowX: 'auto', maxHeight: '550px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '10px' }}>CLAIM ID</th>
                          <th style={{ padding: '10px' }}>POLICY</th>
                          <th style={{ padding: '10px' }}>FILED DATE</th>
                          <th style={{ padding: '10px' }}>CLAIMED</th>
                          <th style={{ padding: '10px' }}>STATUS</th>
                          <th style={{ padding: '10px', textAlign: 'right' }}>ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {claims.map(c => (
                          <tr key={c.claim_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>#{c.claim_id}</td>
                            <td style={{ padding: '10px' }}>{c.policy_no}</td>
                            <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{c.filed_date}</td>
                            <td style={{ padding: '10px', fontWeight: 600, color: 'var(--accent-cyan)' }}>₹{Number(c.claimed_amount).toLocaleString()}</td>
                            <td style={{ padding: '10px' }}><span className={`badge badge-${c.status.toLowerCase().replace('_', '-')}`}>{c.status}</span></td>
                            <td style={{ padding: '10px', textAlign: 'right' }}>
                              <button onClick={() => fetchClaimDetail(c.claim_id)} className="glass-button-secondary" style={{ padding: '4px 8px', fontSize: '0.72rem' }}>
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Directory: SERVICE PROVIDERS */}
              {directoryTab === 'providers' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>Cashless Network Facilities ({serviceProviders.length})</h3>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginTop: '10px' }}>
                    {serviceProviders.map(sp => (
                      <div key={sp.provider_id} style={{ background: 'rgba(15, 23, 42, 0.7)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.95rem' }}>{sp.name}</div>
                        <span className="badge badge-approved" style={{ marginTop: '4px' }}>{sp.provider_type}</span>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                          License: {sp.license_no} • City: {sp.city}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Contact: {sp.contact}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

            </div>

          </div>
        )}

        {/* =================================================================== */}
        {/* PORTAL 6: SQL ANALYTICS & VISUAL CHARTS */}
        {/* =================================================================== */}
        {activePortal === 'analytics' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            
            {/* Visual Charts Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '20px' }}>
              
              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff', marginBottom: '14px' }}>
                  Lifecycle Status Distribution Donut
                </h3>
                <div style={{ height: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Doughnut data={statusDonutData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#94a3b8' } } } }} />
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '20px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff', marginBottom: '14px' }}>
                  Turnaround SLA Milestone Adherence
                </h3>
                <div style={{ height: '240px' }}>
                  <Bar data={slaChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: '#94a3b8' } }, y: { ticks: { color: '#94a3b8' } } } }} />
                </div>
              </div>

            </div>

            {/* SQL Table Explorer */}
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fff' }}>
                  Relational SQL View Explorer (3NF Reports R1-R9 + Phase 2)
                </h3>
                <select
                  value={selectedReportKey}
                  onChange={e => {
                    setSelectedReportKey(e.target.value);
                    fetchReport(e.target.value);
                  }}
                  className="glass-input"
                  style={{ width: '320px' }}
                >
                  <option value="v_claim_turnaround_sla">Phase 2: Turnaround SLA Breach Analysis</option>
                  <option value="v_stage_duration_analysis">Phase 2: Stage Duration Lead/Lag Analysis</option>
                  <option value="v_fraud_scoring">Phase 2: Multi-Factor Forensic Fraud Scoring</option>
                  <option value="v_claim_eligibility">R1: Claim Temporal & Coverage Eligibility</option>
                  <option value="v_rejected_claim_analysis">R2: Rejected Claim Root Cause (CTE)</option>
                  <option value="v_agent_performance">R3: Agent Revenue (Window Function DENSE_RANK)</option>
                  <option value="v_premium_collection">R4: Monthly Premium Collection Matrix</option>
                  <option value="v_claims_pending_documents">R5: Claims Pending Document Verification</option>
                  <option value="v_expired_policy_claims">R8.1: Claims Filed on Expired Policies</option>
                  <option value="v_claims_exceeding_coverage">R8.2: Claims Exceeding Sum Insured</option>
                </select>
              </div>

              {reportsData[selectedReportKey]?.data && (
                <div style={{ overflowX: 'auto', maxHeight: '500px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                        {Object.keys(reportsData[selectedReportKey].data[0] || {}).map(c => (
                          <th key={c} style={{ padding: '10px', textTransform: 'uppercase' }}>{c.replace(/_/g, ' ')}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportsData[selectedReportKey].data.map((row, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                          {Object.values(row).map((v, j) => (
                            <td key={j} style={{ padding: '10px', color: v === null ? 'var(--text-dim)' : '#fff' }}>
                              {typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : (v ?? '—')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        )}

      </main>

      {/* =================================================================== */}
      {/* CLAIM DETAIL INSPECTOR DRAWER / MODAL */}
      {/* =================================================================== */}
      {selectedClaimId && claimDetail && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
        }}>
          <div className="glass-panel animate-fade-in" style={{ width: '800px', maxHeight: '88vh', overflowY: 'auto', padding: '28px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>Claim #{claimDetail.claim.claim_id}</h2>
                  <span className={`badge badge-${claimDetail.claim.status.toLowerCase().replace('_', '-')}`}>{claimDetail.claim.status}</span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                  Policy: {claimDetail.policy.policy_no} • Sum Insured: ₹{Number(claimDetail.policy.sum_insured).toLocaleString()}
                </p>
              </div>

              <button onClick={() => setSelectedClaimId(null)} style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer' }}>
                <XCircle size={22} />
              </button>
            </div>

            {/* Workflow Action Bar */}
            <div style={{ background: '#090e1a', padding: '12px 16px', borderRadius: '8px', border: '1px solid #1e293b', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)', fontWeight: 600 }}>AVAILABLE ACTIONS:</span>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {['SUBMITTED', 'DOCUMENTS_PENDING'].includes(claimDetail.claim.status) && (
                  <>
                    <button
                      onClick={() => {
                        setModalTarget(claimDetail.claim.claim_id);
                        const firstAdjuster = employees.find(emp => emp.role === 'ADJUSTER')?.employee_id || 2;
                        setInspectionForm(prev => ({ ...prev, employee_id: firstAdjuster }));
                        setModalType('inspect_claim');
                      }}
                      className="glass-button"
                      style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                    >
                      + Record Inspection
                    </button>
                    <button
                      onClick={() => {
                        setModalTarget(claimDetail.claim.claim_id);
                        setModalType('open_investigation');
                      }}
                      className="glass-button-secondary"
                      style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#f43f5e' }}
                    >
                      + Open Investigation
                    </button>
                  </>
                )}

                {['UNDER_INSPECTION', 'UNDER_INVESTIGATION'].includes(claimDetail.claim.status) && (
                  <>
                    <button
                      onClick={() => openAssessmentModal(claimDetail.claim.claim_id)}
                      className="glass-button"
                      style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                    >
                      + Quantify Assessment
                    </button>
                    <button
                      onClick={() => {
                        setModalTarget(claimDetail.claim.claim_id);
                        setModalType('add_estimate');
                      }}
                      className="glass-button-secondary"
                      style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                    >
                      + Add Garage Estimate
                    </button>
                    {claimDetail.investigations?.some(i => !i.closed_date) && (
                      <button
                        onClick={() => {
                          const openInv = claimDetail.investigations.find(i => !i.closed_date);
                          setModalTarget(openInv.investigation_id);
                          setModalType('close_investigation');
                        }}
                        className="glass-button"
                        style={{ padding: '6px 12px', fontSize: '0.8rem', background: '#059669' }}
                      >
                        Conclude Investigation
                      </button>
                    )}
                  </>
                )}

                {claimDetail.claim.status === 'ASSESSED' && (
                  <>
                    <button
                      onClick={() => openDecisionModal(claimDetail.claim.claim_id)}
                      className="glass-button"
                      style={{ padding: '6px 12px', fontSize: '0.8rem', background: '#059669' }}
                    >
                      ✓ Approve Payout
                    </button>
                    <button
                      onClick={() => {
                        const asm = claimDetail.assessments?.[0];
                        if (asm) {
                          setModalTarget(asm.assessment_id);
                          setDecisionForm({ outcome: 'REJECTED', amount_paid: '', reason: 'Repudiated following terms violation or failure to substantiate.' });
                          setModalType('decide_claim');
                        }
                      }}
                      className="glass-button-secondary"
                      style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#f43f5e' }}
                    >
                      ✕ Repudiate Claim
                    </button>
                  </>
                )}

                {['APPROVED', 'SETTLED'].includes(claimDetail.claim.status) && (
                  <span style={{ color: '#34d399', fontSize: '0.8rem', fontWeight: 600 }}>✓ Claim Fully Adjudicated & Settled</span>
                )}
                {claimDetail.claim.status === 'REJECTED' && (
                  <span style={{ color: '#f87171', fontSize: '0.8rem', fontWeight: 600 }}>✕ Claim Formal Denial Issued</span>
                )}
              </div>
            </div>

            {/* Loss Context Details Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', background: 'rgba(0,0,0,0.2)', padding: '14px', borderRadius: '8px' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>INSURED CUSTOMER</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>{claimDetail.customer?.name} ({claimDetail.customer?.phone})</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>POLICY LIMIT</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>₹{Number(claimDetail.policy?.sum_insured).toLocaleString()}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>INSURED ASSET</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>{claimDetail.asset?.asset_type}: {claimDetail.asset?.description}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>PERIL EVENT</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>{claimDetail.incident?.incident_type} ({claimDetail.incident?.location})</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>CLAIMED INDEMNITY</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#38bdf8' }}>₹{Number(claimDetail.claim?.claimed_amount).toLocaleString()}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>HANDLING OFFICER</div>
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#fff' }}>{claimDetail.handling_employee?.name} ({claimDetail.handling_employee?.branch})</div>
              </div>
            </div>

            {/* Settlement or Repudiation Banner */}
            {claimDetail.payment && (
              <div style={{ background: '#064e3b', border: '1px solid #059669', padding: '12px 16px', borderRadius: '6px', color: '#6ee7b7' }}>
                <strong style={{ fontSize: '0.95rem' }}>✓ Settlement Disbursed</strong>
                <p style={{ fontSize: '0.82rem', marginTop: '4px' }}>
                  Remitted payment <code>#{claimDetail.payment.payment_id}</code> of <strong>₹{Number(claimDetail.payment.amount_paid).toLocaleString()}</strong> on {claimDetail.payment.payment_date}.
                </p>
              </div>
            )}
            {claimDetail.rejection && (
              <div style={{ background: '#7f1d1d', border: '1px solid #dc2626', padding: '12px 16px', borderRadius: '6px', color: '#fca5a5' }}>
                <strong style={{ fontSize: '0.95rem' }}>✕ Claim Repudiated & Denied</strong>
                <p style={{ fontSize: '0.82rem', marginTop: '4px' }}>
                  Rejection Notice <code>#{claimDetail.rejection.rejection_id}</code>. Grounds: {claimDetail.rejection.reason}
                </p>
              </div>
            )}

            {/* Fraud Risk Indicator */}
            {claimDetail.fraud_scoring && (
              <div style={{ background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>FORENSIC FRAUD SCORE</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: claimDetail.fraud_scoring.fraud_risk_score >= 70 ? '#f43f5e' : '#10b981' }}>
                    {claimDetail.fraud_scoring.fraud_risk_score} / 100 ({claimDetail.fraud_scoring.risk_tier})
                  </div>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: '400px' }}>
                  {claimDetail.fraud_scoring.risk_indicators || 'Clean submission'}
                </div>
              </div>
            )}

            {/* Technical Loss Inspections */}
            {claimDetail.inspections?.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                  Loss Appraisal Inspections ({claimDetail.inspections.length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {claimDetail.inspections.map(i => (
                    <div key={i.inspection_id} style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                        Inspection #{i.inspection_id} • {i.inspection_date} by Loss Adjuster {i.adjuster_name}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#fff', marginTop: '4px' }}>{i.findings}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Repair Estimates */}
            {claimDetail.repair_estimates?.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                  Network Garage Repair Quotes ({claimDetail.repair_estimates.length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {claimDetail.repair_estimates.map(re => (
                    <div key={re.estimate_id} style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.85rem' }}>{re.provider_name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Parts: ₹{Number(re.parts_cost).toLocaleString()} • Labor: ₹{Number(re.labor_cost).toLocaleString()}</div>
                      </div>
                      <div style={{ fontWeight: 700, color: '#10b981', fontSize: '0.9rem' }}>
                        ₹{Number(re.total_estimate).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Forensic Investigations */}
            {claimDetail.investigations?.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                  Forensic Inquiries ({claimDetail.investigations.length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {claimDetail.investigations.map(inv => (
                    <div key={inv.investigation_id} style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>Inquiry #{inv.investigation_id} • Opened: {inv.opened_date}</span>
                        <span style={{ color: inv.closed_date ? '#10b981' : '#f59e0b', fontWeight: 600 }}>{inv.closed_date ? `Concluded (${inv.closed_date})` : 'ONGOING'}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#fff', marginTop: '4px' }}><strong>Grounds:</strong> {inv.reason}</div>
                      {inv.outcome && <div style={{ fontSize: '0.82rem', color: '#34d399', marginTop: '2px' }}><strong>Outcome:</strong> {inv.outcome}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Loss Assessments */}
            {claimDetail.assessments?.length > 0 && (
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                  Loss Assessments ({claimDetail.assessments.length})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {claimDetail.assessments.map(a => (
                    <div key={a.assessment_id} style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Assessment #{a.assessment_id} • Date: {a.assessment_date}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Linked Inspection #{a.inspection_id}</div>
                      </div>
                      <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: '1rem' }}>
                        ₹{Number(a.assessed_amount).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Documents */}
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                Evidentiary Documents ({claimDetail.documents.length})
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {claimDetail.documents.map(d => (
                  <div key={d.document_id} style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.85rem' }}>{d.doc_type}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Uploaded: {d.upload_date}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="badge badge-submitted">{d.verification_status}</span>
                      {d.verification_status === 'PENDING' && (
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button onClick={() => handleVerifyDocument(d.document_id, 'VERIFIED')} style={{ background: '#10b981', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.7rem', cursor: 'pointer' }}>Verify</button>
                          <button onClick={() => handleVerifyDocument(d.document_id, 'REJECTED')} style={{ background: '#f43f5e', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.7rem', cursor: 'pointer' }}>Reject</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Upload form */}
              <form onSubmit={handleUploadDocument} style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                <select value={docUploadForm.doc_type} onChange={e => setDocUploadForm({ ...docUploadForm, doc_type: e.target.value })} className="glass-input" style={{ flex: 1, fontSize: '0.8rem' }}>
                  <option value="Damage Photograph">Damage Photograph</option>
                  <option value="Police FIR Copy">Police FIR Copy</option>
                  <option value="Medical Discharge Report">Medical Discharge Report</option>
                  <option value="Repair Cost Estimate">Repair Cost Estimate</option>
                </select>
                <button type="submit" className="glass-button-secondary" style={{ padding: '6px 14px', fontSize: '0.8rem' }}>
                  <UploadCloud size={14} /> Upload Evidence
                </button>
              </form>
            </div>

            {/* Chronological Audit Trail */}
            {claimDetail.status_history && (
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                  Status Audit Trail (claim_status_history)
                </h4>
                <div style={{ borderLeft: '2px solid rgba(6, 182, 212, 0.4)', paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {claimDetail.status_history.map(h => (
                    <div key={h.history_id} style={{ fontSize: '0.8rem' }}>
                      <strong style={{ color: '#fff' }}>{h.old_status ? `${h.old_status} → ${h.new_status}` : h.new_status}</strong>
                      <span style={{ color: 'var(--text-dim)', marginLeft: '8px' }}>{h.changed_at.split('T')[0]} ({h.remarks})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD CUSTOMER */}
      {/* =================================================================== */}
      {modalType === 'add_customer' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Register New Insured Customer</h3>
            <form onSubmit={handleAddCustomer} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Full Customer Name</label>
                <input required placeholder="e.g. Rahul Sharma" value={customerForm.name} onChange={e => setCustomerForm({ ...customerForm, name: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Email Address (Unique)</label>
                <input required type="email" placeholder="rahul.sharma@example.com" value={customerForm.email} onChange={e => setCustomerForm({ ...customerForm, email: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Phone Number</label>
                <input required placeholder="+91 98765 12345" value={customerForm.phone} onChange={e => setCustomerForm({ ...customerForm, phone: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Residential Address</label>
                <textarea required rows={2} placeholder="42 Green Glen Layout, Bengaluru" value={customerForm.address} onChange={e => setCustomerForm({ ...customerForm, address: e.target.value })} className="glass-input" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Save Customer to DB</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD AGENT */}
      {/* =================================================================== */}
      {modalType === 'add_agent' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Onboard New Insurance Agent</h3>
            <form onSubmit={handleAddAgent} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Agent Name</label>
                <input required placeholder="e.g. Priya Natarajan" value={agentForm.name} onChange={e => setAgentForm({ ...agentForm, name: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>License Number (Unique)</label>
                <input required placeholder="AG-2025-999" value={agentForm.license_no} onChange={e => setAgentForm({ ...agentForm, license_no: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Contact Information</label>
                <input required placeholder="+91 99887 76655" value={agentForm.contact} onChange={e => setAgentForm({ ...agentForm, contact: e.target.value })} className="glass-input" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Register Agent</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD EMPLOYEE / STAFF */}
      {/* =================================================================== */}
      {modalType === 'add_employee' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Enroll Claims Department Personnel</h3>
            <form onSubmit={handleAddEmployee} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Employee Name</label>
                <input required placeholder="e.g. Suresh Menon" value={employeeForm.name} onChange={e => setEmployeeForm({ ...employeeForm, name: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Role</label>
                <select value={employeeForm.role} onChange={e => setEmployeeForm({ ...employeeForm, role: e.target.value })} className="glass-input">
                  <option value="CLAIMS_OFFICER">CLAIMS_OFFICER (Triage & Docs)</option>
                  <option value="ADJUSTER">ADJUSTER (Damage Inspections)</option>
                  <option value="INVESTIGATOR">INVESTIGATOR (Fraud Audits)</option>
                  <option value="MANAGER">MANAGER (Adjudication & Payouts)</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Branch Location</label>
                <input required placeholder="Chennai Central / Vellore" value={employeeForm.branch} onChange={e => setEmployeeForm({ ...employeeForm, branch: e.target.value })} className="glass-input" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Save Employee</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: SELL / ISSUE POLICY */}
      {/* =================================================================== */}
      {modalType === 'sell_policy' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '500px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Issue New Insurance Policy Contract</h3>
            <form onSubmit={handleSellPolicy} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Insured Customer</label>
                <select value={policyForm.customer_id} onChange={e => setPolicyForm({ ...policyForm, customer_id: e.target.value })} className="glass-input">
                  {customers.map(c => <option key={c.customer_id} value={c.customer_id}>#{c.customer_id}: {c.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Brokering Agent</label>
                <select value={policyForm.agent_id} onChange={e => setPolicyForm({ ...policyForm, agent_id: e.target.value })} className="glass-input">
                  {agents.map(a => <option key={a.agent_id} value={a.agent_id}>#{a.agent_id}: {a.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Coverage Line / Product</label>
                <select value={policyForm.type_id} onChange={e => setPolicyForm({ ...policyForm, type_id: e.target.value })} className="glass-input">
                  <option value={1}>Motor Insurance</option>
                  <option value={2}>Health Insurance</option>
                  <option value={3}>Home / Property Insurance</option>
                  <option value={4}>Life Insurance</option>
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Start Date</label>
                  <input type="date" required value={policyForm.start_date} onChange={e => setPolicyForm({ ...policyForm, start_date: e.target.value })} className="glass-input" />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>End Date</label>
                  <input type="date" required value={policyForm.end_date} onChange={e => setPolicyForm({ ...policyForm, end_date: e.target.value })} className="glass-input" />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Sum Insured (₹)</label>
                <input type="number" required value={policyForm.sum_insured} onChange={e => setPolicyForm({ ...policyForm, sum_insured: e.target.value })} className="glass-input" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Generate Policy Contract</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: FILE CLAIM */}
      {/* =================================================================== */}
      {modalType === 'file_claim' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '520px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>File Insurance Claim Dossier</h3>
            <form onSubmit={handleFileClaim} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Covered Policy *</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select
                    value={claimForm.policy_no}
                    onChange={e => setClaimForm({ ...claimForm, policy_no: e.target.value })}
                    className="glass-input"
                    style={{ flex: 1 }}
                  >
                    <option value="">-- Select from Policies --</option>
                    {policies.map(p => (
                      <option key={p.policy_no} value={p.policy_no}>
                        {p.policy_no} ({p.status} • Max ₹{Number(p.sum_insured).toLocaleString()})
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Or type Policy No"
                    value={claimForm.policy_no}
                    onChange={e => setClaimForm({ ...claimForm, policy_no: e.target.value })}
                    className="glass-input"
                    style={{ width: '160px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Peril Event / Type *</label>
                  <select
                    value={claimForm.incident_type}
                    onChange={e => setClaimForm({ ...claimForm, incident_type: e.target.value })}
                    className="glass-input"
                  >
                    <option value="Collision">Collision / Motor Crash</option>
                    <option value="Fire Damage">Fire / Arson Damage</option>
                    <option value="Theft">Theft / Total Loss</option>
                    <option value="Flood Damage">Flood / Cyclone Peril</option>
                    <option value="Third-Party Liability">Third-Party Liability</option>
                    <option value="Medical Hospitalization">Medical Hospitalization</option>
                    <option value="Burglary">Burglary / Break-in</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Incident Location *</label>
                  <input
                    required
                    placeholder="Anna Salai, Chennai"
                    value={claimForm.location}
                    onChange={e => setClaimForm({ ...claimForm, location: e.target.value })}
                    className="glass-input"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Incident Date *</label>
                  <input
                    type="date"
                    required
                    value={claimForm.incident_date}
                    onChange={e => setClaimForm({ ...claimForm, incident_date: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Filing Date *</label>
                  <input
                    type="date"
                    required
                    value={claimForm.filed_date}
                    onChange={e => setClaimForm({ ...claimForm, filed_date: e.target.value })}
                    className="glass-input"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Claimed Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={claimForm.claimed_amount}
                    onChange={e => setClaimForm({ ...claimForm, claimed_amount: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Handling Officer</label>
                  <select
                    value={claimForm.employee_id}
                    onChange={e => setClaimForm({ ...claimForm, employee_id: e.target.value })}
                    className="glass-input"
                  >
                    {employees.filter(emp => emp.role === 'CLAIMS_OFFICER').map(emp => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.name} ({emp.branch})
                      </option>
                    ))}
                    {employees.filter(emp => emp.role === 'CLAIMS_OFFICER').length === 0 && (
                      <option value={1}>Claims Officer #1</option>
                    )}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Submit Claim Registration</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: RECORD PREMIUM PAYMENT */}
      {/* =================================================================== */}
      {modalType === 'record_payment' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '460px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Collect Premium Installment</h3>
            <form onSubmit={handleRecordPayment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Policy Number</label>
                <input required value={premiumForm.policy_no} onChange={e => setPremiumForm({ ...premiumForm, policy_no: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Amount (₹)</label>
                <input type="number" required value={premiumForm.amount} onChange={e => setPremiumForm({ ...premiumForm, amount: e.target.value })} className="glass-input" />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Payment Channel</label>
                <select value={premiumForm.mode} onChange={e => setPremiumForm({ ...premiumForm, mode: e.target.value })} className="glass-input">
                  <option value="UPI">UPI</option>
                  <option value="NET_BANKING">NET_BANKING</option>
                  <option value="CARD">CARD</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="CASH">CASH</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Credit Premium</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: RECORD INSPECTION */}
      {/* =================================================================== */}
      {modalType === 'inspect_claim' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Record Physical Inspection for Claim #{modalTarget}</h3>
            <form onSubmit={handleCreateInspection} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Assigned Loss Adjuster *</label>
                <select
                  value={inspectionForm.employee_id}
                  onChange={e => setInspectionForm({ ...inspectionForm, employee_id: e.target.value })}
                  className="glass-input"
                >
                  {employees.filter(emp => emp.role === 'ADJUSTER').map(emp => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.name} ({emp.branch})
                    </option>
                  ))}
                  {employees.filter(emp => emp.role === 'ADJUSTER').length === 0 && (
                    <option value={2}>Default Adjuster #2</option>
                  )}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Damage Findings & Appraisal Notes *</label>
                <textarea required rows={4} value={inspectionForm.findings} onChange={e => setInspectionForm({ ...inspectionForm, findings: e.target.value })} className="glass-input" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Submit Inspection Report</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CREATE ASSESSMENT */}
      {/* =================================================================== */}
      {modalType === 'assess_claim' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Quantified Loss Assessment for Claim #{modalTarget}</h3>
            <form onSubmit={handleCreateAssessment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Reference Technical Inspection *</label>
                {claimDetail && claimDetail.claim?.claim_id === modalTarget && claimDetail.inspections?.length > 0 ? (
                  <select
                    value={assessmentForm.inspection_id}
                    onChange={e => setAssessmentForm({ ...assessmentForm, inspection_id: e.target.value })}
                    className="glass-input"
                  >
                    {claimDetail.inspections.map(i => (
                      <option key={i.inspection_id} value={i.inspection_id}>
                        Inspection #{i.inspection_id} by {i.adjuster_name || 'Adjuster'} ({i.inspection_date})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input type="number" required value={assessmentForm.inspection_id} onChange={e => setAssessmentForm({ ...assessmentForm, inspection_id: e.target.value })} className="glass-input" placeholder="Inspection ID" />
                )}
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Linked Repair Estimate (Optional)</label>
                {claimDetail && claimDetail.claim?.claim_id === modalTarget && claimDetail.repair_estimates?.length > 0 ? (
                  <select
                    value={assessmentForm.estimate_id}
                    onChange={e => setAssessmentForm({ ...assessmentForm, estimate_id: e.target.value })}
                    className="glass-input"
                  >
                    <option value="">None (Routine Appraisal)</option>
                    {claimDetail.repair_estimates.map(re => (
                      <option key={re.estimate_id} value={re.estimate_id}>
                        Estimate #{re.estimate_id} ({re.provider_name} • ₹{Number(re.total_estimate).toLocaleString()})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input type="number" placeholder="Leave blank if routine" value={assessmentForm.estimate_id} onChange={e => setAssessmentForm({ ...assessmentForm, estimate_id: e.target.value })} className="glass-input" />
                )}
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Assessed Payable Loss (₹) *</label>
                <input type="number" step="0.01" min="1" required value={assessmentForm.assessed_amount} onChange={e => setAssessmentForm({ ...assessmentForm, assessed_amount: e.target.value })} className="glass-input" />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Save Loss Appraisal</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADJUDICATE DECISION */}
      {/* =================================================================== */}
      {modalType === 'decide_claim' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Managerial Settlement Adjudication</h3>
            <form onSubmit={handleCreateDecision} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Decision Outcome</label>
                <select value={decisionForm.outcome} onChange={e => setDecisionForm({ ...decisionForm, outcome: e.target.value })} className="glass-input">
                  <option value="APPROVED">APPROVED (Immediate Payout Disbursement)</option>
                  <option value="REJECTED">REJECTED (Formal Denial Repudiation)</option>
                </select>
              </div>

              {decisionForm.outcome === 'APPROVED' ? (
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Payout Amount to Disburse (₹)</label>
                  <input type="number" required value={decisionForm.amount_paid} onChange={e => setDecisionForm({ ...decisionForm, amount_paid: e.target.value })} className="glass-input" />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '4px', display: 'block' }}>
                    Trigger T6 verifies &le; LEAST(assessed_amount, sum_insured).
                  </span>
                </div>
              ) : (
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Repudiation Grounds & Denial Reason</label>
                  <textarea rows={3} required value={decisionForm.reason} onChange={e => setDecisionForm({ ...decisionForm, reason: e.target.value })} className="glass-input" />
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Execute Single-Txn Adjudication</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD REPAIR ESTIMATE */}
      {/* =================================================================== */}
      {modalType === 'add_estimate' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Submit Repair Estimate for Claim #{modalTarget}</h3>
            <form onSubmit={handleCreateEstimate} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Authorized Service Garage / Provider *</label>
                <select
                  value={estimateForm.provider_id}
                  onChange={e => setEstimateForm({ ...estimateForm, provider_id: e.target.value })}
                  className="glass-input"
                >
                  {serviceProviders.map(sp => (
                    <option key={sp.provider_id} value={sp.provider_id}>
                      {sp.name} ({sp.city} • {sp.provider_type})
                    </option>
                  ))}
                  {serviceProviders.length === 0 && <option value={1}>Network Garage #1</option>}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Parts Replacement Cost (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={estimateForm.parts_cost}
                    onChange={e => setEstimateForm({ ...estimateForm, parts_cost: e.target.value })}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Labor Charges (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={estimateForm.labor_cost}
                    onChange={e => setEstimateForm({ ...estimateForm, labor_cost: e.target.value })}
                    className="glass-input"
                  />
                </div>
              </div>
              <div style={{ background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '6px', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text-dim)' }}>Computed Total Quote: </span>
                <strong style={{ color: '#10b981' }}>
                  ₹{(Number(estimateForm.parts_cost || 0) + Number(estimateForm.labor_cost || 0)).toLocaleString()}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Submit Garage Estimate</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: OPEN FORENSIC INVESTIGATION */}
      {/* =================================================================== */}
      {modalType === 'open_investigation' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Initiate Forensic Investigation for Claim #{modalTarget}</h3>
            <form onSubmit={handleOpenInvestigation} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Investigation Grounds / Suspicion Trigger *</label>
                <textarea
                  required
                  rows={4}
                  value={investigationForm.reason}
                  onChange={e => setInvestigationForm({ ...investigationForm, reason: e.target.value })}
                  className="glass-input"
                  placeholder="Detail grounds for special investigation (e.g. policy age, staged loss)..."
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1, background: '#f43f5e' }}>Initiate Inquiry</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CLOSE FORENSIC INVESTIGATION */}
      {/* =================================================================== */}
      {modalType === 'close_investigation' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>Conclude Forensic Inquiry #{modalTarget}</h3>
            <form onSubmit={handleCloseInvestigation} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Final Forensic Findings / Conclusion *</label>
                <textarea
                  required
                  rows={4}
                  value={closeInvForm.outcome}
                  onChange={e => setCloseInvForm({ ...closeInvForm, outcome: e.target.value })}
                  className="glass-input"
                  placeholder="State final finding (e.g. Cleared: legitimate loss verified; or Fraud Confirmed)..."
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1, background: '#10b981' }}>Conclude Inquiry</button>
                <button type="button" onClick={() => setModalType(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
