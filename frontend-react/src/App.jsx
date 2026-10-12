import React, { useState, useEffect } from 'react';
import {
  Shield, CheckCircle, AlertTriangle, Clock, FileText, Activity,
  Users, UserCheck, Search, Filter, ChevronRight, PlusCircle,
  Eye, RefreshCw, BarChart2, PieChart, Wrench, ArrowUpRight,
  UploadCloud, AlertOctagon, CheckSquare, XCircle, Award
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
import { Bar, Doughnut, Line } from 'react-chartjs-2';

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
  // Navigation & User State
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentRole, setCurrentRole] = useState('MANAGER'); // CUSTOMER, AGENT, CLAIMS_OFFICER, MANAGER
  const [currentUser, setCurrentUser] = useState({
    username: 'manager1',
    role: 'MANAGER',
    display_name: 'Dr. Ramesh Kumar (Claims Manager)'
  });
  const [token, setToken] = useState(null);

  // Core Data States
  const [claims, setClaims] = useState([]);
  const [selectedClaimId, setSelectedClaimId] = useState(null);
  const [claimDetail, setClaimDetail] = useState(null);
  const [serviceProviders, setServiceProviders] = useState([]);
  const [reportsData, setReportsData] = useState({});
  const [selectedReport, setSelectedReport] = useState('v_claim_turnaround_sla');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Workbench & Filter States
  const [filterStatus, setFilterStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Action States
  const [showFilingModal, setShowFilingModal] = useState(false);
  const [showActionModal, setShowActionModal] = useState(null); // 'verify_doc', 'inspection', 'assessment', 'decision', 'estimate'
  const [actionTarget, setActionTarget] = useState(null);

  // Form States
  const [newClaimForm, setNewClaimForm] = useState({
    incident_id: '',
    claimed_amount: '',
    filed_date: new Date().toISOString().split('T')[0]
  });

  const [newDocForm, setNewDocForm] = useState({
    doc_type: 'Damage Photograph',
    verification_status: 'PENDING'
  });

  const [newInspectionForm, setNewInspectionForm] = useState({
    employee_id: 2,
    findings: 'Detailed damage inspection conducted at authorized repair depot.'
  });

  const [newAssessmentForm, setNewAssessmentForm] = useState({
    inspection_id: '',
    estimate_id: '',
    assessed_amount: ''
  });

  const [newDecisionForm, setNewDecisionForm] = useState({
    outcome: 'APPROVED',
    amount_paid: '',
    reason: 'Damage falls under full comprehensive coverage terms.'
  });

  const [newEstimateForm, setNewEstimateForm] = useState({
    provider_id: 1,
    parts_cost: '',
    labor_cost: ''
  });

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3800);
  };

  // Switch role helper
  const handleRoleSwitch = (role) => {
    setCurrentRole(role);
    const userMap = {
      CUSTOMER: { username: 'customer1', role: 'CUSTOMER', display_name: 'Amit Patel (Policyholder)' },
      AGENT: { username: 'agent1', role: 'AGENT', display_name: 'Kavita Sundaram (Senior Agent)' },
      CLAIMS_OFFICER: { username: 'officer1', role: 'CLAIMS_OFFICER', display_name: 'Anil Deshmukh (Claims Adjuster)' },
      MANAGER: { username: 'manager1', role: 'MANAGER', display_name: 'Dr. Ramesh Kumar (Claims Manager)' }
    };
    setCurrentUser(userMap[role]);
    showToast(`Switched active context to ${role}`, 'info');
  };

  // Initial Data Fetch
  useEffect(() => {
    fetchClaims();
    fetchServiceProviders();
    fetchReport('v_claim_turnaround_sla');
    fetchReport('v_fraud_scoring');
    fetchReport('v_premium_collection');
    fetchReport('v_agent_performance');
  }, []);

  const fetchClaims = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/claims?limit=100`);
      if (res.ok) {
        const data = await res.json();
        setClaims(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchClaimDetail = async (claimId) => {
    try {
      const res = await fetch(`${API_BASE}/claims/${claimId}`);
      if (res.ok) {
        const data = await res.json();
        setClaimDetail(data);
        setSelectedClaimId(claimId);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchServiceProviders = async () => {
    try {
      const res = await fetch(`${API_BASE}/service-providers`);
      if (res.ok) {
        const data = await res.json();
        setServiceProviders(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchReport = async (reportKey) => {
    try {
      const res = await fetch(`${API_BASE}/reports/${reportKey}`);
      if (res.ok) {
        const data = await res.json();
        setReportsData(prev => ({ ...prev, [reportKey]: data }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Actions
  const handleVerifyDocument = async (docId, status) => {
    try {
      const res = await fetch(`${API_BASE}/documents/${docId}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verification_status: status,
          verified_by: 1
        })
      });
      if (res.ok) {
        showToast(`Document marked as ${status}`);
        if (selectedClaimId) fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Verification failed', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateInspection = async (e) => {
    e.preventDefault();
    if (!selectedClaimId) return;
    try {
      const res = await fetch(`${API_BASE}/claims/${selectedClaimId}/inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newInspectionForm)
      });
      if (res.ok) {
        showToast('Inspection recorded! Claim moved to UNDER_INSPECTION');
        setShowActionModal(null);
        fetchClaimDetail(selectedClaimId);
        fetchClaims();
      } else {
        const err = await res.json();
        showToast(err.detail || 'Inspection failed', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateEstimate = async (e) => {
    e.preventDefault();
    if (!selectedClaimId) return;
    try {
      const res = await fetch(`${API_BASE}/claims/${selectedClaimId}/estimates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_id: Number(newEstimateForm.provider_id),
          parts_cost: Number(newEstimateForm.parts_cost),
          labor_cost: Number(newEstimateForm.labor_cost),
          status: 'APPROVED'
        })
      });
      if (res.ok) {
        showToast('Authorized garage repair estimate submitted!');
        setShowActionModal(null);
        fetchClaimDetail(selectedClaimId);
      } else {
        const err = await res.json();
        showToast(err.detail || 'Failed to submit estimate', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    if (!selectedClaimId) return;
    try {
      const payload = {
        inspection_id: Number(newAssessmentForm.inspection_id),
        assessed_amount: Number(newAssessmentForm.assessed_amount)
      };
      if (newAssessmentForm.estimate_id) {
        payload.estimate_id = Number(newAssessmentForm.estimate_id);
      }
      const res = await fetch(`${API_BASE}/claims/${selectedClaimId}/assessments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Quantified appraisal saved! Claim moved to ASSESSED');
        setShowActionModal(null);
        fetchClaimDetail(selectedClaimId);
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
    if (!actionTarget) return; // assessment_id
    try {
      const payload = {
        outcome: newDecisionForm.outcome
      };
      if (newDecisionForm.outcome === 'APPROVED') {
        payload.amount_paid = Number(newDecisionForm.amount_paid);
      } else {
        payload.reason = newDecisionForm.reason;
      }

      const res = await fetch(`${API_BASE}/assessments/${actionTarget}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast(`Adjudication finalized: Claim is ${newDecisionForm.outcome}!`);
        setShowActionModal(null);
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
        body: JSON.stringify(newDocForm)
      });
      if (res.ok) {
        showToast('Document uploaded successfully!');
        setNewDocForm({ doc_type: 'Damage Photograph', verification_status: 'PENDING' });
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

  const handleFileClaim = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/claims`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incident_id: Number(newClaimForm.incident_id),
          employee_id: 1,
          claimed_amount: Number(newClaimForm.claimed_amount),
          filed_date: newClaimForm.filed_date
        })
      });
      if (res.ok) {
        const created = await res.json();
        showToast(`Claim #${created.claim_id} filed! Auto-synced to SUBMITTED.`);
        setShowFilingModal(false);
        fetchClaims();
        fetchClaimDetail(created.claim_id);
        setActiveTab('claims');
      } else {
        const err = await res.json();
        showToast(err.detail || 'Filing rejected by DB rule', 'error');
      }
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  // KPI Calculations
  const totalClaimsCount = claims.length;
  const settledCount = claims.filter(c => c.status === 'SETTLED').length;
  const pendingDocsCount = claims.filter(c => c.status === 'DOCUMENTS_PENDING' || c.status === 'SUBMITTED').length;
  const underWorkCount = claims.filter(c => ['UNDER_INSPECTION', 'UNDER_INVESTIGATION', 'ASSESSED'].includes(c.status)).length;
  const approvedCount = claims.filter(c => c.status === 'APPROVED').length;
  const rejectedCount = claims.filter(c => c.status === 'REJECTED').length;

  // Chart Data Generators
  const statusDoughnutData = {
    labels: ['Settled', 'Documents Pending', 'In Review/Inspection', 'Approved', 'Rejected'],
    datasets: [{
      data: [settledCount, pendingDocsCount, underWorkCount, approvedCount, rejectedCount],
      backgroundColor: [
        '#10b981', '#f59e0b', '#06b6d4', '#6366f1', '#f43f5e'
      ],
      borderWidth: 0,
      hoverOffset: 6
    }]
  };

  const slaData = reportsData['v_claim_turnaround_sla']?.data || [];
  const breachedCount = slaData.filter(r => r.sla_status === 'BREACHED').length;
  const atRiskCount = slaData.filter(r => r.sla_status === 'AT_RISK').length;
  const withinSlaCount = slaData.filter(r => r.sla_status === 'WITHIN_SLA').length;

  const slaBarData = {
    labels: ['Within SLA Target', 'At Risk (>20d)', 'SLA Breached'],
    datasets: [{
      label: 'Claims Count',
      data: [withinSlaCount, atRiskCount, breachedCount],
      backgroundColor: ['#10b981', '#f59e0b', '#f43f5e'],
      borderRadius: 8
    }]
  };

  const fraudData = reportsData['v_fraud_scoring']?.data || [];
  const criticalFraudCount = fraudData.filter(r => r.risk_tier === 'CRITICAL').length;
  const highFraudCount = fraudData.filter(r => r.risk_tier === 'HIGH').length;
  const mediumFraudCount = fraudData.filter(r => r.risk_tier === 'MEDIUM').length;
  const lowFraudCount = fraudData.filter(r => r.risk_tier === 'LOW').length;

  const fraudDoughnutData = {
    labels: ['Low Risk', 'Medium Risk', 'High Risk', 'Critical Fraud Alert'],
    datasets: [{
      data: [lowFraudCount, mediumFraudCount, highFraudCount, criticalFraudCount],
      backgroundColor: ['#10b981', '#f59e0b', '#fb923c', '#f43f5e'],
      borderWidth: 0
    }]
  };

  const filteredClaims = claims.filter(c => {
    if (filterStatus && c.status !== filterStatus) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return c.claim_id.toString().includes(q) ||
             (c.policy_no && c.policy_no.toLowerCase().includes(q)) ||
             (c.employee_name && c.employee_name.toLowerCase().includes(q)) ||
             (c.incident_type && c.incident_type.toLowerCase().includes(q));
    }
    return true;
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '24px',
          zIndex: 9999,
          background: toast.type === 'error' ? 'rgba(244, 63, 94, 0.95)' : 'rgba(6, 182, 212, 0.95)',
          color: '#fff',
          padding: '12px 20px',
          borderRadius: '12px',
          fontWeight: 600,
          boxShadow: '0 8px 30px rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          backdropFilter: 'blur(10px)',
          animation: 'fadeIn 0.25s ease'
        }}>
          {toast.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
          {toast.message}
        </div>
      )}

      {/* Top Header & Role Switcher */}
      <header style={{
        background: 'rgba(11, 15, 25, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--border-color)',
        padding: '14px 28px',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 20px rgba(6, 182, 212, 0.4)'
          }}>
            <Shield size={24} color="#fff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
                SHIELD // ClaimOps
              </span>
              <span style={{
                background: 'rgba(6, 182, 212, 0.2)',
                color: 'var(--accent-cyan)',
                border: '1px solid rgba(6, 182, 212, 0.4)',
                borderRadius: '6px',
                padding: '2px 8px',
                fontSize: '0.7rem',
                fontWeight: 700
              }}>
                PHASE 2 ENTERPRISE
              </span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
              Relational PostgreSQL 16 • 3NF Relational Engine • VIT Digital Assignment
            </p>
          </div>
        </div>

        {/* Quick Role Switcher Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            SIMULATE STAKEHOLDER:
          </span>
          {['CUSTOMER', 'AGENT', 'CLAIMS_OFFICER', 'MANAGER'].map(role => (
            <button
              key={role}
              onClick={() => handleRoleSwitch(role)}
              style={{
                background: currentRole === role ? 'linear-gradient(135deg, #06b6d4, #3b82f6)' : 'rgba(30, 41, 59, 0.6)',
                color: currentRole === role ? '#fff' : 'var(--text-muted)',
                border: currentRole === role ? 'none' : '1px solid var(--border-color)',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {role.replace('_', ' ')}
            </button>
          ))}

          {/* User Badge */}
          <div style={{
            background: 'rgba(15, 23, 42, 0.8)',
            border: '1px solid var(--border-color)',
            padding: '6px 12px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#10b981',
              boxShadow: '0 0 8px #10b981'
            }} />
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)' }}>
              {currentUser.display_name}
            </span>
          </div>
        </div>
      </header>

      {/* Primary Navigation Tabs */}
      <nav style={{
        background: 'rgba(15, 23, 42, 0.6)',
        borderBottom: '1px solid var(--border-color)',
        padding: '0 28px',
        display: 'flex',
        gap: '4px',
        overflowX: 'auto'
      }}>
        {[
          { id: 'dashboard', label: 'Overview & Insights', icon: Activity },
          { id: 'workbench', label: 'Officer Workbench', icon: CheckSquare, badge: pendingDocsCount + underWorkCount },
          { id: 'claims', label: 'Claims Directory', icon: FileText, badge: totalClaimsCount },
          { id: 'providers', label: 'Garage & Provider Network', icon: Wrench },
          { id: 'reports', label: 'SQL Analytical Reports & Charts', icon: BarChart2 }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                background: 'none',
                border: 'none',
                borderBottom: isActive ? '2px solid var(--accent-cyan)' : '2px solid transparent',
                color: isActive ? 'var(--accent-cyan)' : 'var(--text-muted)',
                padding: '14px 18px',
                fontSize: '0.88rem',
                fontWeight: isActive ? 700 : 500,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.2s ease',
                whiteSpace: 'nowrap'
              }}
            >
              <Icon size={16} />
              {tab.label}
              {tab.badge !== undefined && (
                <span style={{
                  background: isActive ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                  color: isActive ? 'var(--accent-cyan)' : 'var(--text-dim)',
                  padding: '2px 6px',
                  borderRadius: '10px',
                  fontSize: '0.72rem',
                  fontWeight: 700
                }}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* File Claim Quick Button */}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
          <button
            onClick={() => setShowFilingModal(true)}
            className="glass-button"
            style={{ padding: '8px 14px', fontSize: '0.82rem' }}
          >
            <PlusCircle size={15} />
            File New Claim
          </button>
        </div>
      </nav>

      {/* Main Body Content */}
      <main style={{ flex: 1, padding: '28px', maxWidth: '1600px', margin: '0 auto', width: '100%' }}>
        
        {/* ================================================================= */}
        {/* TAB 1: OVERVIEW DASHBOARD */}
        {/* ================================================================= */}
        {activeTab === 'dashboard' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            {/* Top Metric Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
              
              <div className="glass-panel" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <span>Total System Claims</span>
                  <FileText size={18} color="var(--accent-cyan)" />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '10px', color: '#fff' }}>
                  {totalClaimsCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#10b981', marginTop: '4px' }}>
                  ↑ Fully auditable in PostgreSQL 16
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <span>Indemnified & Settled</span>
                  <CheckCircle size={18} color="#10b981" />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '10px', color: '#10b981' }}>
                  {settledCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Payment ceiling verified by Trigger T6
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <span>Turnaround SLA Breaches</span>
                  <Clock size={18} color={breachedCount > 0 ? '#f43f5e' : '#10b981'} />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '10px', color: breachedCount > 0 ? '#f43f5e' : '#fff' }}>
                  {breachedCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#f59e0b', marginTop: '4px' }}>
                  {atRiskCount} additional claims at risk (&gt;20 days)
                </div>
              </div>

              <div className="glass-panel" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  <span>Critical Fraud Alerts</span>
                  <AlertOctagon size={18} color="#f43f5e" />
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '10px', color: '#f43f5e' }}>
                  {criticalFraudCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Flagged by Phase 2 `v_fraud_scoring`
                </div>
              </div>

            </div>

            {/* Dashboard Visual Charts Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: '20px' }}>
              
              {/* Chart 1: Claim Lifecycle Status Distribution */}
              <div className="glass-panel" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>
                    Claim Lifecycle Status Distribution
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Real-time Breakdown</span>
                </div>
                <div style={{ height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Doughnut
                    data={statusDoughnutData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { position: 'right', labels: { color: '#94a3b8', font: { size: 11 } } }
                      }
                    }}
                  />
                </div>
              </div>

              {/* Chart 2: SLA Adherence Metrics */}
              <div className="glass-panel" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>
                    Milestone Turnaround SLA Adherence
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target: &lt; 30 Days Total</span>
                </div>
                <div style={{ height: '260px' }}>
                  <Bar
                    data={slaBarData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
                        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
                      }
                    }}
                  />
                </div>
              </div>

              {/* Chart 3: Quantitative Fraud Risk Index */}
              <div className="glass-panel" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>
                    Multi-Factor Forensic Fraud Risk Tiering
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>v_fraud_scoring Analysis</span>
                </div>
                <div style={{ height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Doughnut
                    data={fraudDoughnutData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { position: 'right', labels: { color: '#94a3b8', font: { size: 11 } } }
                      }
                    }}
                  />
                </div>
              </div>

              {/* Quick Actions & DB Benchmark Insight Card */}
              <div className="glass-panel" style={{ padding: '22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                    PostgreSQL 16 Performance Architecture
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                    All 13 analytical views and workflow triggers execute under <strong>3.6 ms</strong>.
                    Constraints are enforced natively via PL/pgSQL triggers (T1-T7) rather than application code,
                    ensuring enterprise 3NF referential integrity.
                  </p>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '16px' }}>
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '10px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Shared Buffer Cache</span>
                      <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10b981' }}>100% Hit</div>
                    </div>
                    <div style={{ background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '10px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Average Query Latency</span>
                      <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>1.28 ms</div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                  <button onClick={() => setActiveTab('workbench')} className="glass-button" style={{ flex: 1 }}>
                    <CheckSquare size={16} /> Open Officer Workbench
                  </button>
                  <button onClick={() => setActiveTab('reports')} className="glass-button-secondary" style={{ flex: 1 }}>
                    <BarChart2 size={16} /> View All Reports
                  </button>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: OFFICER WORKBENCH */}
        {/* ================================================================= */}
        {activeTab === 'workbench' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>Claims Officer Workbench</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Action-oriented workflow triage queue for rapid adjudication and document validation
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => fetchClaims()}
                  className="glass-button-secondary"
                  style={{ padding: '8px 14px', fontSize: '0.85rem' }}
                >
                  <RefreshCw size={14} /> Refresh Pipeline
                </button>
              </div>
            </div>

            {/* Pipeline Columns */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
              
              {/* Column 1: Documents Pending */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fbbf24' }}>
                    1. Awaiting Documents ({claims.filter(c => ['SUBMITTED', 'DOCUMENTS_PENDING'].includes(c.status)).length})
                  </span>
                  <span className="badge badge-documents-pending">Action Req</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '600px', overflowY: 'auto' }}>
                  {claims.filter(c => ['SUBMITTED', 'DOCUMENTS_PENDING'].includes(c.status)).map(claim => (
                    <div
                      key={claim.claim_id}
                      onClick={() => fetchClaimDetail(claim.claim_id)}
                      style={{
                        background: 'rgba(15, 23, 42, 0.7)',
                        padding: '14px',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem' }}>Claim #{claim.claim_id}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{claim.filed_date}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Policy: {claim.policy_no} • {claim.incident_type}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                        <span style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>
                          ₹{Number(claim.claimed_amount).toLocaleString()}
                        </span>
                        <span className="badge badge-documents-pending">{claim.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 2: Ready for Inspection */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#c084fc' }}>
                    2. Under Inspection ({claims.filter(c => c.status === 'UNDER_INSPECTION').length})
                  </span>
                  <span className="badge badge-under-inspection">Adjuster</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '600px', overflowY: 'auto' }}>
                  {claims.filter(c => c.status === 'UNDER_INSPECTION').map(claim => (
                    <div
                      key={claim.claim_id}
                      onClick={() => fetchClaimDetail(claim.claim_id)}
                      style={{
                        background: 'rgba(15, 23, 42, 0.7)',
                        padding: '14px',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem' }}>Claim #{claim.claim_id}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{claim.filed_date}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Adjuster: {claim.employee_name}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                        <span style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>
                          ₹{Number(claim.claimed_amount).toLocaleString()}
                        </span>
                        <span className="badge badge-under-inspection">{claim.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Column 3: Assessed & Awaiting Decision */}
              <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#22d3ee' }}>
                    3. Ready for Decision ({claims.filter(c => c.status === 'ASSESSED').length})
                  </span>
                  <span className="badge badge-assessed">Manager</span>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '600px', overflowY: 'auto' }}>
                  {claims.filter(c => c.status === 'ASSESSED').map(claim => (
                    <div
                      key={claim.claim_id}
                      onClick={() => fetchClaimDetail(claim.claim_id)}
                      style={{
                        background: 'rgba(15, 23, 42, 0.7)',
                        padding: '14px',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, color: '#fff', fontSize: '0.9rem' }}>Claim #{claim.claim_id}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{claim.filed_date}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Assessed Loss Ready for Review
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                        <span style={{ fontWeight: 700, color: '#10b981' }}>
                          ₹{Number(claim.claimed_amount).toLocaleString()}
                        </span>
                        <span className="badge badge-assessed">{claim.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: CLAIMS DIRECTORY & DETAIL INSPECTOR */}
        {/* ================================================================= */}
        {activeTab === 'claims' && (
          <div className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: selectedClaimId ? '1fr 1.2fr' : '1fr', gap: '20px' }}>
            
            {/* Left: Filterable Claims Table */}
            <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>Claims Register</h3>
                
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', width: '220px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--text-dim)' }} />
                    <input
                      type="text"
                      placeholder="Search ID, policy, peril..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="glass-input"
                      style={{ paddingLeft: '32px', fontSize: '0.8rem' }}
                    />
                  </div>

                  <select
                    value={filterStatus}
                    onChange={e => setFilterStatus(e.target.value)}
                    className="glass-input"
                    style={{ width: '160px', fontSize: '0.8rem' }}
                  >
                    <option value="">All Statuses</option>
                    <option value="SUBMITTED">SUBMITTED</option>
                    <option value="DOCUMENTS_PENDING">DOCUMENTS_PENDING</option>
                    <option value="UNDER_INSPECTION">UNDER_INSPECTION</option>
                    <option value="UNDER_INVESTIGATION">UNDER_INVESTIGATION</option>
                    <option value="ASSESSED">ASSESSED</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="SETTLED">SETTLED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>

              {/* Claims List Table */}
              <div style={{ overflowX: 'auto', maxHeight: '720px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '10px' }}>CLAIM ID</th>
                      <th style={{ padding: '10px' }}>POLICY</th>
                      <th style={{ padding: '10px' }}>CLAIMED</th>
                      <th style={{ padding: '10px' }}>STATUS</th>
                      <th style={{ padding: '10px' }}>FILED</th>
                      <th style={{ padding: '10px', textAlign: 'right' }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClaims.map(claim => {
                      const isSelected = selectedClaimId === claim.claim_id;
                      return (
                        <tr
                          key={claim.claim_id}
                          onClick={() => fetchClaimDetail(claim.claim_id)}
                          style={{
                            borderBottom: '1px solid rgba(255,255,255,0.04)',
                            background: isSelected ? 'rgba(6, 182, 212, 0.12)' : 'transparent',
                            cursor: 'pointer',
                            transition: 'background 0.15s ease'
                          }}
                        >
                          <td style={{ padding: '10px', fontWeight: 700, color: '#fff' }}>#{claim.claim_id}</td>
                          <td style={{ padding: '10px', color: 'var(--text-muted)' }}>{claim.policy_no}</td>
                          <td style={{ padding: '10px', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                            ₹{Number(claim.claimed_amount).toLocaleString()}
                          </td>
                          <td style={{ padding: '10px' }}>
                            <span className={`badge badge-${claim.status.toLowerCase().replace('_', '-')}`}>
                              {claim.status}
                            </span>
                          </td>
                          <td style={{ padding: '10px', color: 'var(--text-dim)' }}>{claim.filed_date}</td>
                          <td style={{ padding: '10px', textAlign: 'right' }}>
                            <button
                              onClick={(e) => { e.stopPropagation(); fetchClaimDetail(claim.claim_id); }}
                              className="glass-button-secondary"
                              style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                            >
                              <Eye size={12} /> View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Detailed Claim Inspector Panel */}
            {selectedClaimId && claimDetail && (
              <div className="glass-panel animate-fade-in" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '820px', overflowY: 'auto' }}>
                
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>Claim #{claimDetail.claim.claim_id}</h2>
                      <span className={`badge badge-${claimDetail.claim.status.toLowerCase().replace('_', '-')}`}>
                        {claimDetail.claim.status}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                      Policy: {claimDetail.policy.policy_no} • Sum Insured: ₹{Number(claimDetail.policy.sum_insured).toLocaleString()}
                    </p>
                  </div>

                  {/* Fraud Risk Score Badge */}
                  {claimDetail.fraud_scoring && (
                    <div style={{
                      textAlign: 'right',
                      background: 'rgba(15, 23, 42, 0.8)',
                      padding: '8px 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)'
                    }}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                        Fraud Risk Index
                      </div>
                      <div style={{ fontSize: '1.2rem', fontWeight: 800, color: claimDetail.fraud_scoring.fraud_risk_score >= 75 ? '#f43f5e' : '#10b981' }}>
                        {claimDetail.fraud_scoring.fraud_risk_score} / 100
                      </div>
                      <span className={`badge tier-${claimDetail.fraud_scoring.risk_tier.toLowerCase()}`} style={{ fontSize: '0.65rem' }}>
                        {claimDetail.fraud_scoring.risk_tier}
                      </span>
                    </div>
                  )}
                </div>

                {/* Fraud Factors Alert Banner if High */}
                {claimDetail.fraud_scoring?.risk_indicators && (
                  <div style={{
                    background: 'rgba(244, 63, 94, 0.1)',
                    border: '1px solid rgba(244, 63, 94, 0.3)',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    fontSize: '0.78rem',
                    color: '#fda4af',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}>
                    <AlertOctagon size={16} />
                    <span>Risk Factors: {claimDetail.fraud_scoring.risk_indicators}</span>
                  </div>
                )}

                {/* Claim Context Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  <div style={{ background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '10px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Policyholder</span>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.88rem' }}>{claimDetail.customer.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{claimDetail.customer.phone}</div>
                  </div>

                  <div style={{ background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '10px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Incident Particulars</span>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.88rem' }}>{claimDetail.incident.incident_type}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{claimDetail.incident.incident_date} ({claimDetail.incident.location})</div>
                  </div>

                  <div style={{ background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '10px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Insured Asset</span>
                    <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.88rem' }}>{claimDetail.asset.asset_type}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{claimDetail.asset.description}</div>
                  </div>

                  <div style={{ background: 'rgba(0,0,0,0.25)', padding: '12px', borderRadius: '10px' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Claimed Loss</span>
                    <div style={{ fontWeight: 800, color: 'var(--accent-cyan)', fontSize: '1.1rem' }}>
                      ₹{Number(claimDetail.claim.claimed_amount).toLocaleString()}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#10b981' }}>
                      Status: {claimDetail.eligibility.status}
                    </div>
                  </div>
                </div>

                {/* Workflow Actions Button Bar */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '10px 0', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                  {['SUBMITTED', 'DOCUMENTS_PENDING'].includes(claimDetail.claim.status) && (
                    <button
                      onClick={() => setShowActionModal('inspection')}
                      className="glass-button"
                      style={{ fontSize: '0.8rem', padding: '8px 12px' }}
                    >
                      <CheckSquare size={14} /> Record Adjuster Inspection
                    </button>
                  )}

                  {['UNDER_INSPECTION', 'UNDER_INVESTIGATION'].includes(claimDetail.claim.status) && (
                    <button
                      onClick={() => {
                        const firstInsp = claimDetail.inspections[0]?.inspection_id || '';
                        setNewAssessmentForm(prev => ({ ...prev, inspection_id: firstInsp }));
                        setShowActionModal('assessment');
                      }}
                      className="glass-button"
                      style={{ fontSize: '0.8rem', padding: '8px 12px' }}
                    >
                      <Activity size={14} /> Create Loss Assessment
                    </button>
                  )}

                  {claimDetail.claim.status === 'ASSESSED' && claimDetail.assessments.length > 0 && (
                    <button
                      onClick={() => {
                        const asm = claimDetail.assessments[0];
                        setActionTarget(asm.assessment_id);
                        setNewDecisionForm(prev => ({ ...prev, amount_paid: asm.assessed_amount }));
                        setShowActionModal('decision');
                      }}
                      className="glass-button"
                      style={{ fontSize: '0.8rem', padding: '8px 12px', background: 'linear-gradient(135deg, #10b981, #06b6d4)' }}
                    >
                      <Award size={14} /> Adjudicate Managerial Decision
                    </button>
                  )}

                  <button
                    onClick={() => setShowActionModal('estimate')}
                    className="glass-button-secondary"
                    style={{ fontSize: '0.8rem', padding: '8px 12px' }}
                  >
                    <Wrench size={14} /> Link Garage Quote
                  </button>
                </div>

                {/* Evidentiary Documents Section */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>Evidentiary Documents ({claimDetail.documents.length})</h4>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {claimDetail.documents.map(doc => (
                      <div
                        key={doc.document_id}
                        style={{
                          background: 'rgba(0,0,0,0.2)',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.85rem' }}>{doc.doc_type}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Uploaded: {doc.upload_date}</div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className={`badge ${doc.verification_status === 'VERIFIED' ? 'badge-approved' : doc.verification_status === 'REJECTED' ? 'badge-rejected' : 'badge-documents-pending'}`}>
                            {doc.verification_status}
                          </span>
                          
                          {['CLAIMS_OFFICER', 'MANAGER'].includes(currentRole) && doc.verification_status === 'PENDING' && (
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <button
                                onClick={() => handleVerifyDocument(doc.document_id, 'VERIFIED')}
                                style={{ background: '#10b981', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.7rem', cursor: 'pointer' }}
                              >
                                Verify
                              </button>
                              <button
                                onClick={() => handleVerifyDocument(doc.document_id, 'REJECTED')}
                                style={{ background: '#f43f5e', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '6px', fontSize: '0.7rem', cursor: 'pointer' }}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Quick Document Upload Form */}
                    <form onSubmit={handleUploadDocument} style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                      <select
                        value={newDocForm.doc_type}
                        onChange={e => setNewDocForm({ ...newDocForm, doc_type: e.target.value })}
                        className="glass-input"
                        style={{ flex: 1, fontSize: '0.8rem' }}
                      >
                        <option value="Damage Photograph">Damage Photograph</option>
                        <option value="Police FIR Copy">Police FIR Copy</option>
                        <option value="Medical Discharge Report">Medical Discharge Report</option>
                        <option value="Repair Cost Estimate">Repair Cost Estimate</option>
                        <option value="Vehicle Driving License">Vehicle Driving License</option>
                      </select>
                      <button type="submit" className="glass-button-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                        <UploadCloud size={14} /> Upload
                      </button>
                    </form>
                  </div>
                </div>

                {/* Repair Estimates Section */}
                {claimDetail.repair_estimates && claimDetail.repair_estimates.length > 0 && (
                  <div>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                      Authorized Garage Estimates ({claimDetail.repair_estimates.length})
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {claimDetail.repair_estimates.map(est => (
                        <div key={est.estimate_id} style={{ background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 600, color: '#fff', fontSize: '0.85rem' }}>{est.provider_name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                              Parts: ₹{Number(est.parts_cost).toLocaleString()} • Labor: ₹{Number(est.labor_cost).toLocaleString()}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>₹{Number(est.total_estimate).toLocaleString()}</div>
                            <span className="badge badge-approved" style={{ fontSize: '0.65rem' }}>{est.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Chronological Status Audit Trail */}
                {claimDetail.status_history && claimDetail.status_history.length > 0 && (
                  <div>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', marginBottom: '8px' }}>
                      Lifecycle Status Audit Trail (claim_status_history)
                    </h4>
                    <div style={{ borderLeft: '2px solid rgba(6, 182, 212, 0.4)', paddingLeft: '14px', marginLeft: '6px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {claimDetail.status_history.map(item => (
                        <div key={item.history_id} style={{ position: 'relative' }}>
                          <div style={{
                            position: 'absolute',
                            left: '-19px',
                            top: '4px',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: 'var(--accent-cyan)'
                          }} />
                          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff' }}>
                            {item.old_status ? `${item.old_status} → ${item.new_status}` : `Initial Filing: ${item.new_status}`}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                            {item.changed_at.split('T')[0]} • {item.employee_name || 'System Auto-Sync'} • {item.remarks}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}

          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: SERVICE PROVIDER & GARAGE NETWORK */}
        {/* ================================================================= */}
        {activeTab === 'providers' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>
                Authorized Partner Facilities (service_provider)
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Cashless network garages, tertiary medical centers, and damage forensic contractors
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
              {serviceProviders.map(sp => (
                <div key={sp.provider_id} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>{sp.name}</h3>
                    <span className="badge badge-approved" style={{ fontSize: '0.65rem' }}>
                      {sp.provider_type}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    License: <strong style={{ color: '#fff' }}>{sp.license_no}</strong> • City: {sp.city}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Contact: {sp.contact}
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
                      ✓ Cashless Settlement Partner
                    </span>
                    <button
                      onClick={() => {
                        setNewEstimateForm(prev => ({ ...prev, provider_id: sp.provider_id }));
                        setShowActionModal('estimate');
                      }}
                      className="glass-button-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                    >
                      Issue Quote
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 5: SQL ANALYTICAL REPORTS & VISUAL CHARTS */}
        {/* ================================================================= */}
        {activeTab === 'reports' && (
          <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff' }}>
                  SQL Analytical Views & Forensic Reports
                </h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Enforcing 3NF relational logic, window functions (DENSE_RANK), CTEs, and procedural metrics
                </p>
              </div>

              {/* Report Selector Dropdown */}
              <select
                value={selectedReport}
                onChange={e => {
                  setSelectedReport(e.target.value);
                  fetchReport(e.target.value);
                }}
                className="glass-input"
                style={{ width: '320px', fontWeight: 600 }}
              >
                <option value="v_claim_turnaround_sla">Phase 2: Turnaround SLA Breach Analysis</option>
                <option value="v_stage_duration_analysis">Phase 2: Lifecycle Workflow Stage Durations</option>
                <option value="v_fraud_scoring">Phase 2: Multi-Factor Forensic Fraud Scoring</option>
                <option value="v_claim_eligibility">R1: Claim Eligibility & Compliance Report</option>
                <option value="v_rejected_claim_analysis">R2: Rejected Claim Root Cause Analysis (CTE)</option>
                <option value="v_agent_performance">R3: Agent Sales Performance (Window Function)</option>
                <option value="v_premium_collection">R4: Monthly Premium Collection Matrix</option>
                <option value="v_claims_pending_documents">R5: Claims Pending Document Verification</option>
                <option value="v_investigation_vs_decision">R7: Investigation vs Final Decision Matrix</option>
                <option value="v_expired_policy_claims">R8.1: Claims Filed for Expired Policies</option>
                <option value="v_claims_exceeding_coverage">R8.2: Claims Exceeding Coverage Limit</option>
                <option value="v_policy_status_derived">R9: Dynamically Derived Policy Status</option>
              </select>
            </div>

            {/* Selected Report Metadata Banner */}
            {reportsData[selectedReport] && (
              <div className="glass-panel" style={{ padding: '16px 22px', borderLeft: '4px solid var(--accent-cyan)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>
                    {reportsData[selectedReport].title}
                  </h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--accent-cyan)', fontWeight: 700 }}>
                    {reportsData[selectedReport].total_rows} Rows Retrieved
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {reportsData[selectedReport].description}
                </p>
              </div>
            )}

            {/* Tabular Data Grid */}
            <div className="glass-panel" style={{ padding: '20px', overflowX: 'auto', maxHeight: '680px' }}>
              {reportsData[selectedReport]?.data && reportsData[selectedReport].data.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                      {Object.keys(reportsData[selectedReport].data[0]).map(col => (
                        <th key={col} style={{ padding: '10px', textTransform: 'uppercase' }}>{col.replace(/_/g, ' ')}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reportsData[selectedReport].data.map((row, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        {Object.entries(row).map(([k, v], i) => (
                          <td key={i} style={{ padding: '10px', color: v === null ? 'var(--text-dim)' : 'var(--text-main)' }}>
                            {typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : (v ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
                  Loading analytical view data from PostgreSQL...
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* =================================================================== */}
      {/* MODAL: FILE NEW CLAIM WIZARD */}
      {/* =================================================================== */}
      {showFilingModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999
        }}>
          <div className="glass-panel animate-fade-in" style={{ width: '500px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff' }}>File New Insurance Claim</h3>
              <button onClick={() => setShowFilingModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer' }}>
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleFileClaim} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Incident ID</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 1"
                  value={newClaimForm.incident_id}
                  onChange={e => setNewClaimForm({ ...newClaimForm, incident_id: e.target.value })}
                  className="glass-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Claimed Loss Amount (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 35000"
                  value={newClaimForm.claimed_amount}
                  onChange={e => setNewClaimForm({ ...newClaimForm, claimed_amount: e.target.value })}
                  className="glass-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Filing Date</label>
                <input
                  type="date"
                  required
                  value={newClaimForm.filed_date}
                  onChange={e => setNewClaimForm({ ...newClaimForm, filed_date: e.target.value })}
                  className="glass-input"
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '4px', display: 'block' }}>
                  Enforced by Trigger T2: Must be &ge; incident date.
                </span>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Submit Claim</button>
                <button type="button" onClick={() => setShowFilingModal(false)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: RECORD INSPECTION */}
      {/* =================================================================== */}
      {showActionModal === 'inspection' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>Record Physical Adjuster Inspection</h3>
            <form onSubmit={handleCreateInspection} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Assigned Adjuster (employee_id)</label>
                <input
                  type="number"
                  value={newInspectionForm.employee_id}
                  onChange={e => setNewInspectionForm({ ...newInspectionForm, employee_id: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Technical Findings & Notes</label>
                <textarea
                  rows={4}
                  required
                  value={newInspectionForm.findings}
                  onChange={e => setNewInspectionForm({ ...newInspectionForm, findings: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Save Inspection Report</button>
                <button type="button" onClick={() => setShowActionModal(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: CREATE ASSESSMENT */}
      {/* =================================================================== */}
      {showActionModal === 'assessment' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>Loss Quantification Assessment</h3>
            <form onSubmit={handleCreateAssessment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Inspection ID</label>
                <input
                  type="number"
                  required
                  value={newAssessmentForm.inspection_id}
                  onChange={e => setNewAssessmentForm({ ...newAssessmentForm, inspection_id: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Optional Linked Estimate ID</label>
                <input
                  type="number"
                  placeholder="e.g. 1 (Garage Quote)"
                  value={newAssessmentForm.estimate_id}
                  onChange={e => setNewAssessmentForm({ ...newAssessmentForm, estimate_id: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Assessed Payable Loss (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 24000"
                  value={newAssessmentForm.assessed_amount}
                  onChange={e => setNewAssessmentForm({ ...newAssessmentForm, assessed_amount: e.target.value })}
                  className="glass-input"
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Finalize Assessment</button>
                <button type="button" onClick={() => setShowActionModal(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADJUDICATE DECISION */}
      {/* =================================================================== */}
      {showActionModal === 'decision' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>Managerial Decision & Settlement</h3>
            <form onSubmit={handleCreateDecision} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Outcome</label>
                <select
                  value={newDecisionForm.outcome}
                  onChange={e => setNewDecisionForm({ ...newDecisionForm, outcome: e.target.value })}
                  className="glass-input"
                >
                  <option value="APPROVED">APPROVED (Disburse Payment)</option>
                  <option value="REJECTED">REJECTED (Issue Repudiation)</option>
                </select>
              </div>

              {newDecisionForm.outcome === 'APPROVED' ? (
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Amount to Disburse (₹)</label>
                  <input
                    type="number"
                    required
                    value={newDecisionForm.amount_paid}
                    onChange={e => setNewDecisionForm({ ...newDecisionForm, amount_paid: e.target.value })}
                    className="glass-input"
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '4px', display: 'block' }}>
                    Trigger T6 verifies &le; LEAST(assessed_amount, sum_insured).
                  </span>
                </div>
              ) : (
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Repudiation Grounds</label>
                  <textarea
                    rows={3}
                    required
                    value={newDecisionForm.reason}
                    onChange={e => setNewDecisionForm({ ...newDecisionForm, reason: e.target.value })}
                    className="glass-input"
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Execute Single-Txn Decision</button>
                <button type="button" onClick={() => setShowActionModal(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: SUBMIT REPAIR ESTIMATE */}
      {/* =================================================================== */}
      {showActionModal === 'estimate' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>Submit Garage Repair Estimate</h3>
            <form onSubmit={handleCreateEstimate} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Service Provider / Garage</label>
                <select
                  value={newEstimateForm.provider_id}
                  onChange={e => setNewEstimateForm({ ...newEstimateForm, provider_id: e.target.value })}
                  className="glass-input"
                >
                  {serviceProviders.map(sp => (
                    <option key={sp.provider_id} value={sp.provider_id}>{sp.name} ({sp.city})</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Parts Replacement Cost (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 18000"
                  value={newEstimateForm.parts_cost}
                  onChange={e => setNewEstimateForm({ ...newEstimateForm, parts_cost: e.target.value })}
                  className="glass-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Labor & Fitting Cost (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 6000"
                  value={newEstimateForm.labor_cost}
                  onChange={e => setNewEstimateForm({ ...newEstimateForm, labor_cost: e.target.value })}
                  className="glass-input"
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="submit" className="glass-button" style={{ flex: 1 }}>Submit Authorized Quote</button>
                <button type="button" onClick={() => setShowActionModal(null)} className="glass-button-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
