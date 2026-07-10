import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, DollarSign, BarChart2, Loader, AlertTriangle, WifiOff } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout.jsx';
import GlassCard from '../../components/ui/GlassCard.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import MetricCard from '../../components/ui/MetricCard.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useScenario } from '../../context/ScenarioContext.jsx';
import useApi from '../../hooks/useApi.js';
import { fetchEconomicImpact } from '../../services/api.js';

export default function EconomicImpact() {
  const { addToast } = useToast();
  const { activeScenario, backendOnline } = useScenario();

  // Cache-based econData state
  const [econData, setEconData] = useState(() => {
    const cached = localStorage.getItem('urja_economic_cache');
    return cached ? JSON.parse(cached) : null;
  });

  // Fetch live economic impact from backend
  const { data: liveEconData, loading: econLoading, error: econError, refetch } = useApi(fetchEconomicImpact, {
    fallback: null,
  });

  // Sync cache
  useEffect(() => {
    if (liveEconData) {
      setEconData(liveEconData);
      localStorage.setItem('urja_economic_cache', JSON.stringify(liveEconData));
    }
  }, [liveEconData]);

  // Display toast on error
  useEffect(() => {
    if (econError) {
      addToast('Error fetching live economic impact data', 'error');
    }
  }, [econError, addToast]);

  const metrics = econData?.metrics || {
    inflation: { value: 0.0, unit: '%', label: 'CPI / Inflation Impact' },
    gdp: { value: 0.0, unit: '%', label: 'GDP Impact' },
    fuelPrice: { value: 0.0, unit: '₹/L', label: 'Fuel Price Rise' },
    fiscal: { value: 0, unit: 'Cr', label: 'Fiscal Cost' },
    currentAccount: { value: 0.0, unit: '% GDP', label: 'CAD Widening' },
    tradeDeficit: { value: 0, unit: 'Cr', label: 'Trade Deficit' },
  };

  const displayInflation = metrics.inflation;
  const displayGDP = metrics.gdp;
  const displayFuel = metrics.fuelPrice;
  const displayFiscal = metrics.fiscal;
  const displayCAD = metrics.currentAccount;
  const displayTrade = metrics.tradeDeficit;

  const displayTimeSeries = econData?.time_series || [];
  const displaySectorImpact = econData?.sector_impact || [];
  const displayStateImpact = econData?.state_impact?.map(s => ({
    state: s.state,
    impact: s.impact,
    gdpExposure: s.gdp_exposure || 'HIGH',
  })) || [];

  const handleRecalculate = async () => {
    try {
      await refetch();
      addToast('Economic models successfully re-calculated', 'success');
    } catch (err) {
      addToast('Failed to recalculate economic model', 'error');
    }
  };

  return (
    <DashboardLayout>
      <PageHeader title="Economic Impact Dashboard" subtitle="Macro-economic projections · State-level analysis · Sector impact modeling"
        actions={<>
          <button className="btn btn-secondary btn-sm" onClick={() => addToast('Generating economic report...', 'info')}>Export Report</button>
          <button className="btn btn-primary btn-sm" onClick={handleRecalculate} disabled={econLoading}>
            {econLoading && <Loader size={13} style={{ animation: 'spin 1s linear infinite', marginRight: 6 }} />}
            Recalculate
          </button>
        </>}
      />

      {/* Loading overlay bar */}
      {econLoading && (
        <div style={{ background: 'rgba(29,140,255,0.1)', border: '1px solid rgba(29,140,255,0.2)', color: '#1d8cff', padding: '10px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} />
          Recalculating economic model projections...
        </div>
      )}

      {/* Offline/Error Notification Banner */}
      {!backendOnline ? (
        <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', color: '#f59e0b', padding: '10px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <WifiOff size={14} />
          Backend Offline. Displaying last cached economic impact data.
        </div>
      ) : econError ? (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', padding: '10px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <AlertTriangle size={14} />
          Error calculating economic impacts: {econError.message || 'Connection failed'}. Showing cached projections.
        </div>
      ) : null}

      {/* KPI cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 20 }}>
        <MetricCard label={displayInflation.label} value={`${displayInflation.value > 0 ? '+' : ''}${displayInflation.value}`} unit={displayInflation.unit} color="red" icon={TrendingUp} />
        <MetricCard label={displayGDP.label} value={`${displayGDP.value > 0 ? '+' : ''}${displayGDP.value}`} unit={displayGDP.unit} color="red" icon={TrendingDown} />
        <MetricCard label={displayFuel.label} value={`${displayFuel.value > 0 ? '+' : ''}${displayFuel.value.toString().startsWith('₹') ? '' : '₹'}${displayFuel.value}`} unit={displayFuel.unit} color="amber" icon={DollarSign} />
        <MetricCard label={displayFiscal.label} value={`₹${displayFiscal.value.toLocaleString()}`} unit={displayFiscal.unit} color="amber" icon={BarChart2} />
        <MetricCard label={displayCAD.label} value={`${displayCAD.value}`} unit={displayCAD.unit} color="red" icon={TrendingDown} />
        <MetricCard label={displayTrade.label} value={`₹${displayTrade.value.toLocaleString()}`} unit={displayTrade.unit} color="amber" icon={TrendingUp} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 16 }}>
        {/* Price trend */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Oil Price Trend</h3>
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 14 }}>Monthly Brent & Indian Basket ($USD/bbl)</p>
          {displayTimeSeries.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No historical trend data available.</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={displayTimeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(90,130,255,0.08)" />
                <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ background: 'rgba(8,18,35,0.95)', border: '1px solid rgba(90,130,255,0.3)', borderRadius: 8, fontSize: 12 }} />
                <Line type="monotone" dataKey="brent" stroke="#ef4444" strokeWidth={2.5} dot={false} name="Brent" />
                <Line type="monotone" dataKey="indianBasket" stroke="#1d8cff" strokeWidth={2} dot={false} name="Indian Basket" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </GlassCard>

        {/* Sector impact */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Sector Impact Analysis</h3>
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 14 }}>Impact score by sector (0–100)</p>
          {displaySectorImpact.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No sector impact data available.</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={displaySectorImpact} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(90,130,255,0.08)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} domain={[0, 100]} />
                <YAxis dataKey="sector" type="category" tick={{ fill: '#94a3b8', fontSize: 11 }} width={70} />
                <Tooltip contentStyle={{ background: 'rgba(8,18,35,0.95)', border: '1px solid rgba(90,130,255,0.3)', borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="impact" radius={[0, 4, 4, 0]}>
                  {displaySectorImpact.map((entry, i) => <Cell key={i} fill={entry.fill || 'var(--primary)'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </GlassCard>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        {/* State ranking */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>State Impact Ranking</h3>
          {displayStateImpact.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No state-level impact data available.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...displayStateImpact].sort((a, b) => b.impact - a.impact).map((state, i) => (
                <div key={state.state} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-dim)', width: 20, textAlign: 'right' }}>#{i + 1}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-main)', width: 120 }}>{state.state}</span>
                  <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.06)' }}>
                    <div style={{ width: `${state.impact}%`, height: '100%', borderRadius: 3, background: state.impact > 80 ? '#ef4444' : state.impact > 65 ? '#f59e0b' : '#1d8cff', transition: 'width 0.8s ease' }} />
                  </div>
                  <span style={{ fontSize: 12, color: state.impact > 80 ? '#ef4444' : state.impact > 65 ? '#f59e0b' : '#1d8cff', fontWeight: 700, width: 28 }}>{state.impact}</span>
                  <span className={`badge ${state.gdpExposure === 'CRITICAL' ? 'badge-red' : state.gdpExposure === 'HIGH' ? 'badge-amber' : 'badge-blue'}`} style={{ fontSize: 9 }}>{state.gdpExposure}</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Key insights */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Key Insights</h3>
          {[
            { icon: '🔴', title: 'High-population state exposure', detail: 'States like Uttar Pradesh and Maharashtra face extreme pressure due to critical food & agricultural transport dependencies.' },
            { icon: '🟡', title: 'Aviation sector impact', detail: 'Aviation turbine fuel price shock drives airline sector operation costs higher.' },
            { icon: '🔵', title: 'Supply diversification savings', detail: 'Rerouting options avoid high-premium risk zones, safeguarding local pricing stability.' },
            { icon: '🟢', title: 'Strategic reserve buffering', detail: 'Authorized SPR drawdowns act as a buffer to mitigate direct GDP drop during price shocks.' },
          ].map(insight => (
            <div key={insight.title} style={{ display: 'flex', gap: 12, marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid var(--border-soft)' }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{insight.icon}</span>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-main)', marginBottom: 4 }}>{insight.title}</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{insight.detail}</p>
              </div>
            </div>
          ))}
          <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={() => addToast('Full economic analysis report generated', 'success')}>Generate Full Report</button>
        </GlassCard>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </DashboardLayout>
  );
}
