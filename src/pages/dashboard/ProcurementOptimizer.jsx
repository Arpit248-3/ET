import React, { useState, useEffect } from 'react';
import { ShoppingCart, CheckCircle, Download, FileText, ArrowRight, Loader, AlertTriangle, WifiOff } from 'lucide-react';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer } from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout.jsx';
import GlassCard from '../../components/ui/GlassCard.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useScenario } from '../../context/ScenarioContext.jsx';
import useApi from '../../hooks/useApi.js';
import { optimizeProcurement, recordDecision, generateBrief } from '../../services/api.js';

const cols = [
  { key: 'supplier', label: 'Supplier' },
  { key: 'route', label: 'Route' },
  { key: 'eta', label: 'ETA' },
  { key: 'landedCost', label: 'Landed Cost' },
  { key: 'riskScore', label: 'Risk', render: v => <span style={{ color: v < 35 ? '#22c55e' : v < 65 ? '#f59e0b' : '#ef4444', fontWeight: 700 }}>{v}/100</span> },
  { key: 'compatibility', label: 'Compat.', render: v => <span style={{ color: '#22c55e', fontWeight: 700 }}>{v}%</span> },
  { key: 'sanctions', label: 'Sanctions', badge: true },
  { key: 'verdict', label: 'Verdict', render: v => <StatusBadge status={v} size="sm" /> },
];

const fallbackSuppliers = [
  { supplier: 'West Africa (Nigeria)', route: 'West Africa → Cape → India', eta: '21 days', landedCost: '$91.2/bbl', riskScore: 28, compatibility: 94, sanctions: 'CLEAR', availability: 'HIGH', verdict: 'RECOMMENDED' },
  { supplier: 'Saudi Aramco (Term)', route: 'Persian Gulf → West Coast', eta: '8 days', landedCost: '$95.0/bbl', riskScore: 48, compatibility: 88, sanctions: 'CLEAR', availability: 'MEDIUM', verdict: 'RECOMMENDED' },
];

const radarFields = (suppliers) => {
  if (!suppliers || suppliers.length < 2) return [
    { subject: 'Cost', West_Africa: 78, Saudi: 88 },
    { subject: 'Risk', West_Africa: 95, Saudi: 55 },
    { subject: 'Compliance', West_Africa: 98, Saudi: 96 },
    { subject: 'Compatibility', West_Africa: 94, Saudi: 88 },
  ];
  const s1 = suppliers[0];
  const s2 = suppliers[1];
  const key1 = s1.supplier.split('(')[0].trim().replace(' ', '_');
  const key2 = s2.supplier.split('(')[0].trim().replace(' ', '_');
  return [
    { subject: 'Cost', [key1]: Math.round((1 - (parseFloat(s1.landedCost.replace('$', '')) || 84) / 120) * 100), [key2]: Math.round((1 - (parseFloat(s2.landedCost.replace('$', '')) || 79) / 120) * 100) },
    { subject: 'Risk', [key1]: 100 - (s1.riskScore || 28), [key2]: 100 - (s2.riskScore || 67) },
    { subject: 'Compliance', [key1]: s1.sanctions === 'CLEAR' ? 98 : 30, [key2]: s2.sanctions === 'CLEAR' ? 96 : 30 },
    { subject: 'Compatibility', [key1]: s1.compatibility || 94, [key2]: s2.compatibility || 88 },
  ];
};

export default function ProcurementOptimizer() {
  const { addToast } = useToast();
  const { activeScenario, backendOnline, refreshState } = useScenario();
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [optimizing, setOptimizing] = useState(false);

  // Cache-based procurement state
  const [procCache, setProcCache] = useState(() => {
    const cached = localStorage.getItem('urja_procurement_cache');
    return cached ? JSON.parse(cached) : null;
  });

  // Live procurement data from backend
  const { data: procData, loading: procLoading, error: procError, execute: runOptimize } = useApi(optimizeProcurement, {
    manual: false,
    fallback: null,
    args: [{ target_volume_mbbl: 2.4, duration_days: 30, exclude_routes: [], max_risk_score: 60 }],
  });

  // Sync cache
  useEffect(() => {
    if (procData) {
      setProcCache(procData);
      localStorage.setItem('urja_procurement_cache', JSON.stringify(procData));
    }
  }, [procData]);

  // Display toast on error
  useEffect(() => {
    if (procError) {
      addToast('Error running optimizer: showing cached results', 'error');
    }
  }, [procError, addToast]);

  const activeData = procCache || procData;

  // Extract supplier list from backend or fall back to cache/mock
  const displaySuppliers = activeData?.recommended_mix
    ? activeData.recommended_mix.map(s => ({
        supplier: s.name,
        route: s.route,
        eta: s.eta_days ? `${s.eta_days} days` : '22 days',
        landedCost: s.landed_cost_usd_bbl ? `$${s.landed_cost_usd_bbl}/bbl` : '$84/bbl',
        riskScore: s.risk_score ?? 28,
        compatibility: s.refinery_compatibility ?? 94,
        sanctions: s.sanctions_status || 'CLEAR',
        availability: s.availability || 'HIGH',
        verdict: s.verdict || 'CAUTION',
      }))
    : fallbackSuppliers;

  const topSupplier = activeData?.recommended_mix?.[0]
    ? {
        name: activeData.recommended_mix[0].name,
        reason: `${activeData.recommended_mix[0].verdict} · Landed Cost: $${activeData.recommended_mix[0].landed_cost_usd_bbl}/bbl · Route: ${activeData.recommended_mix[0].route} · Compatible: ${activeData.recommended_mix[0].refinery_compatibility}%`,
        score: activeData.recommended_mix[0].risk_score,
      }
    : { name: 'West Africa (Nigeria)', reason: 'Lowest risk (28/100) · Highest compliance · Compatible with 94% refineries · Cape of Good Hope route avoids Hormuz', score: 28 };

  const handleOptimize = async () => {
    setOptimizing(true);
    try {
      const res = await runOptimize({
        target_volume_mbbl: 2.4,
        duration_days: 30,
        exclude_routes: [],
        max_risk_score: 60,
      });
      if (res) {
        setProcCache(res);
        localStorage.setItem('urja_procurement_cache', JSON.stringify(res));
      }
      await refreshState();
      addToast('Procurement optimized with live scenario data', 'success');
    } catch (err) {
      addToast('Failed to optimize procurement: showing cached data', 'warning');
    } finally {
      setOptimizing(false);
    }
  };

  const handleGenerateNote = async () => {
    addToast('Generating Procurement Note...', 'info');
    try {
      await generateBrief({
        scenario_id: activeScenario?.id || 'hormuz_closure',
        classification: 'CONFIDENTIAL',
        prepared_for: 'Sourcing & Procurement Department',
      });
      const content = `URJANETRA AI PROCUREMENT NOTE\n=============================\nGenerated At: ${new Date().toISOString()}\nScenario: ${activeScenario?.name || 'Hormuz closure'}\n\nRecommended Sourcing:\n${displaySuppliers.map(s => `- ${s.supplier}: Route: ${s.route}, Landed Cost: ${s.landedCost}, Risk: ${s.riskScore}/100, Verdict: ${s.verdict}`).join('\n')}\n\nApproved By: Commander Arjun Mehta`;
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `procurement_note_${activeScenario?.id || 'default'}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast('Procurement Note generated and downloaded.', 'success');
    } catch (err) {
      addToast('Failed to generate procurement note: ' + (err.message || 'connection error'), 'error');
    }
  };

  const handleApprove = async () => {
    try {
      if (backendOnline) {
        await recordDecision({
          action_type: "APPROVE_PROCUREMENT_PLAN",
          approved_by: "Commander Arjun Mehta",
          scenario_id: activeScenario?.id || 'baseline',
          details: activeData || { message: "Approved procurement recommendation plan" }
        });
      }
      await refreshState();
      addToast('Procurement plan approved and sent to Cabinet', 'success');
    } catch (err) {
      console.error(err);
      addToast('Failed to record approval on the backend', 'error');
    }
  };

  const selectedRow = selectedSupplier || displaySuppliers[0];
  const radar = radarFields(displaySuppliers);

  const displayTotalCost = activeData?.total_cost_estimate_cr ? `₹${activeData.total_cost_estimate_cr.toLocaleString()} Cr` : '—';
  const displayCoverageDays = activeData?.coverage_days ? `${activeData.coverage_days} days` : '—';
  const displayRiskSummary = activeData?.risk_summary || 'No risk summary available.';
  const displayOptimizedFor = activeData?.optimized_for || 'COST_RISK_BALANCE';

  // Safe empty offline view if no cache is available and offline
  if (!activeData && !backendOnline) {
    return (
      <DashboardLayout>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', gap: 16 }}>
          <WifiOff size={48} style={{ color: '#f59e0b' }} />
          <h2>System Offline</h2>
          <p style={{ color: 'var(--text-muted)' }}>Could not connect to the UrjaNetra AI backend, and no cached procurement data is available.</p>
          <button className="btn btn-primary" onClick={handleOptimize}>
            <Loader size={14} style={{ marginRight: 6 }} /> Retry Connection
          </button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      {!backendOnline && (
        <div style={{
          background: 'rgba(245,158,11,0.08)',
          border: '1px solid rgba(245,158,11,0.25)',
          borderRadius: 8,
          padding: '10px 16px',
          marginBottom: 16,
          fontSize: 12,
          color: '#f59e0b',
          display: 'flex',
          alignItems: 'center',
          gap: 8
        }}>
          <AlertTriangle size={14} />
          <span>Showing last known intelligence state (Offline)</span>
        </div>
      )}

      <PageHeader title="Procurement Optimizer" subtitle="Multi-supplier comparison · Route analysis · AI-recommended sourcing strategy"
        actions={<>
          <button className="btn btn-ghost btn-sm" onClick={handleGenerateNote}><FileText size={13} /> Generate Note</button>
          <button className="btn btn-ghost btn-sm" onClick={() => addToast('RFQ exported', 'success')}><Download size={13} /> Export RFQ</button>
          <button className="btn btn-secondary btn-sm" onClick={handleOptimize} disabled={optimizing || procLoading}>
            {optimizing || procLoading ? <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <ShoppingCart size={13} />}
            {' '}Optimize Procurement
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleApprove}><CheckCircle size={13} /> Approve Plan</button>
        </>}
      />

      {/* Loading Bar */}
      {(procLoading || optimizing) && (
        <div style={{ background: 'rgba(29,140,255,0.1)', border: '1px solid rgba(29,140,255,0.2)', color: '#1d8cff', padding: '10px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} />
          Running procurement optimization algorithms...
        </div>
      )}

      {/* Error Notification Banner */}
      {backendOnline && procError && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', padding: '10px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <AlertTriangle size={14} />
          Optimization failed: {procError.message || 'Connection failed'}. Showing cached profiles.
        </div>
      )}

      {/* Best recommendation banner */}
      <GlassCard glow="green" style={{ marginBottom: 16, background: 'rgba(34,197,94,0.05)', borderColor: 'rgba(34,197,94,0.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(34,197,94,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <CheckCircle size={20} style={{ color: '#22c55e' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#22c55e', marginBottom: 2 }}>
              AI Best Recommendation: {topSupplier.name}
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {topSupplier.reason}
              {backendOnline && activeScenario && (
                <span style={{ color: '#60b4ff', marginLeft: 6 }}>· Scenario: {activeScenario.name}</span>
              )}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-success btn-sm" onClick={handleApprove}>Approve</button>
            <button className="btn btn-ghost btn-sm" onClick={handleOptimize}>Compare Alternatives</button>
          </div>
        </div>
      </GlassCard>

      {/* Summary Row */}
      {activeData && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 16 }}>
          <GlassCard style={{ padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#1d8cff' }}>{displayTotalCost}</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>Total Cost Estimate</div>
          </GlassCard>
          <GlassCard style={{ padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#22c55e' }}>{displayCoverageDays}</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>Coverage Days</div>
          </GlassCard>
          <GlassCard style={{ padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#00e5ff', textTransform: 'capitalize' }}>{displayOptimizedFor.replace(/_/g, ' ')}</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>Optimized For</div>
          </GlassCard>
          <GlassCard style={{ padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: '#f59e0b', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={displayRiskSummary}>{displayRiskSummary}</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>Risk Summary</div>
          </GlassCard>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 16 }}>
        {/* Supplier table */}
        <GlassCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700 }}>Supplier Comparison Matrix</h3>
            {procLoading && <Loader size={14} style={{ color: '#1d8cff', animation: 'spin 1s linear infinite' }} />}
          </div>
          <DataTable
            columns={cols}
            data={displaySuppliers}
            onRowClick={row => { setSelectedSupplier(row); addToast(`Selected: ${row.supplier}`, 'info'); }}
          />
        </GlassCard>

        {/* Radar */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Scoring Radar</h3>
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 10 }}>
            {displaySuppliers[0]?.supplier?.split('(')[0] || 'West Africa'} vs {displaySuppliers[1]?.supplier?.split('(')[0] || 'Saudi Arabia'}
          </p>
          <ResponsiveContainer width="100%" height={220}>
            <RadarChart data={radar}>
              <PolarGrid stroke="rgba(90,130,255,0.15)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10 }} />
              {Object.keys(radar[0] || {}).filter(k => k !== 'subject').map((key, i) => (
                <Radar key={key} name={key.replace('_', ' ')} dataKey={key}
                  stroke={i === 0 ? '#22c55e' : '#f59e0b'}
                  fill={i === 0 ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.1)'} />
              ))}
            </RadarChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 8 }}>
            {Object.keys(radar[0] || {}).filter(k => k !== 'subject').map((key, i) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 10, height: 3, background: i === 0 ? '#22c55e' : '#f59e0b', borderRadius: 2 }} />
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{key.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Selected supplier detail */}
      {selectedRow && (
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Selected: {selectedRow.supplier}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 14 }}>
            {[
              { label: 'Route', val: selectedRow.route },
              { label: 'ETA', val: selectedRow.eta },
              { label: 'Landed Cost', val: selectedRow.landedCost },
              { label: 'Risk Score', val: `${selectedRow.riskScore}/100` },
              { label: 'Compatibility', val: `${selectedRow.compatibility}%` },
              { label: 'Sanctions', val: selectedRow.sanctions },
              { label: 'Availability', val: selectedRow.availability },
              { label: 'Verdict', val: selectedRow.verdict },
            ].map(d => (
              <div key={d.label} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '12px 14px', border: '1px solid var(--border-soft)' }}>
                <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{d.label}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)' }}>{d.val}</div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </DashboardLayout>
  );
}
