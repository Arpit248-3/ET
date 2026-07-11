import React, { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, DollarSign, BarChart2, Loader, AlertTriangle, WifiOff, RefreshCw } from 'lucide-react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout.jsx';
import GlassCard from '../../components/ui/GlassCard.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { useScenario } from '../../context/ScenarioContext.jsx';
import useApi from '../../hooks/useApi.js';
import { fetchEconomicImpact } from '../../services/api.js';

// State geo-economic enrichment data
const stateEnrichment = {
  'Gujarat':         { industry: 'Petrochemicals, Textiles', exposure: 'CRITICAL', depScore: 94, note: 'Hosts Jamnagar \u2014 India\'s largest oil processing hub; any supply shock directly elevates industrial input costs.' },
  'Maharashtra':     { industry: 'Finance, Auto, Chemicals', exposure: 'HIGH', depScore: 87, note: 'Major consumption center \u2014 fuel price spikes cascade into logistics, manufacturing, and retail pricing.' },
  'Uttar Pradesh':   { industry: 'Agriculture, Transport', exposure: 'CRITICAL', depScore: 91, note: 'Highest rural transport dependence; fuel shocks inflate food distribution and fertilizer costs across 23 crore population.' },
  'Rajasthan':       { industry: 'Mining, Tourism', exposure: 'HIGH', depScore: 76, note: 'Long trucking distances amplify fuel cost sensitivity; remote mining operations face disproportionate impacts.' },
  'Tamil Nadu':      { industry: 'Auto, Electronics, Ports', exposure: 'HIGH', depScore: 82, note: 'Major export hub and auto cluster; international supply route disruptions elevate production lead times.' },
  'Andhra Pradesh':  { industry: 'Petroleum refining, Fisheries', exposure: 'MEDIUM', depScore: 68, note: 'Vizag refinery dependency creates localized supply bottleneck risks during extreme disruption scenarios.' },
  'West Bengal':     { industry: 'Ports, Jute, Steel', exposure: 'MEDIUM', depScore: 64, note: 'Haldia port exposure creates moderate risk; inland supply routes buffer overall economic impact.' },
  'Karnataka':       { industry: 'IT, Aerospace, Biotech', exposure: 'LOW', depScore: 42, note: 'High-tech economy with diversified energy mix; relatively lower direct fuel price vulnerability.' },
};

function EconKPICard({ label, value, unit, color, icon: Icon, description, trend }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${hovered ? color + '50' : 'var(--border-soft)'}`,
        borderRadius: 12,
        padding: '16px 14px',
        position: 'relative',
        overflow: 'visible',
        transition: 'all 0.2s',
        cursor: 'help',
        boxShadow: hovered ? `0 0 18px ${color}22` : 'none',
        zIndex: hovered ? 9999 : 1,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <div style={{ fontSize: 10.5, color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</div>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: color + '15', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={14} style={{ color }} />
        </div>
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 4 }}>{unit}</div>
      {trend && (
        <div style={{ fontSize: 9.5, color: trend.up ? '#22c55e' : '#f59e0b', marginTop: 4, fontWeight: 600 }}>
          {trend.up ? '\u25b2' : '\u25bc'} {trend.label}
        </div>
      )}

      {/* Premium hover tooltip */}
      {hovered && (
        <div style={{
          position: 'absolute',
          bottom: 'calc(100% + 12px)',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 260,
          background: 'rgba(8, 18, 35, 0.82)',
          border: `1px solid ${color}60`,
          borderRadius: 10,
          padding: '12px 14px',
          zIndex: 99999,
          boxShadow: `0 8px 32px rgba(0,0,0,0.85), 0 0 15px ${color}25`,
          pointerEvents: 'none',
          backdropFilter: 'blur(12px)',
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
          <div style={{ fontSize: 11, color: '#e2e8f0', lineHeight: 1.5 }}>{description}</div>
          <div style={{ marginTop: 8, padding: '6px 8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 6, fontSize: 10, color: 'var(--text-dim)' }}>
            Current Projection: <strong style={{ color, marginLeft: 4 }}>{value} {unit}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EconomicImpact() {
  const { addToast } = useToast();
  const { activeScenario, backendOnline, refreshState } = useScenario();
  const [recalculating, setRecalculating] = useState(false);
  const [lastRecalculated, setLastRecalculated] = useState(null);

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
    fuelPrice: { value: 0.0, unit: '\u20B9/L', label: 'Fuel Price Rise' },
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

  // Enrich state data with industry context
  const displayStateImpact = (econData?.state_impact?.map(s => ({
    state: s.state,
    impact: s.impact,
    gdpExposure: s.gdp_exposure || 'HIGH',
    ...(stateEnrichment[s.state] || {}),
  })) || []).sort((a, b) => b.impact - a.impact);

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      await refetch({ recalculate: true });
      await refreshState();
      setLastRecalculated(new Date().toLocaleTimeString());
      addToast('Economic models re-calculated \u2014 dashboard updated', 'success');
    } catch (err) {
      addToast('Failed to recalculate economic model', 'error');
    } finally {
      setRecalculating(false);
    }
  };

  // Safe empty offline view if no cache is available and offline
  if (!econData && !backendOnline) {
    return (
      <DashboardLayout>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', gap: 16 }}>
          <WifiOff size={48} style={{ color: '#f59e0b' }} />
          <h2>System Offline</h2>
          <p style={{ color: 'var(--text-muted)' }}>Could not connect to the UrjaNetra AI backend, and no cached economic data is available.</p>
          <button className="btn btn-primary" onClick={handleRecalculate}>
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

      <PageHeader title="Economic Impact Dashboard" subtitle={"Macro-economic projections \u00B7 State-level analysis \u00B7 Sector impact modeling"}
        actions={<>
          <button className="btn btn-secondary btn-sm" onClick={() => addToast('Generating economic report...', 'info')}>Export Report</button>
          <button className="btn btn-primary btn-sm" onClick={handleRecalculate} disabled={recalculating || econLoading}>
            {(recalculating || econLoading) ? (
              <><Loader size={13} style={{ animation: 'spin 1s linear infinite', marginRight: 6 }} />Recalculating...</>
            ) : (
              <><RefreshCw size={13} style={{ marginRight: 6 }} />Recalculate</>
            )}
          </button>
        </>}
      />

      {/* Recalculate feedback banner */}
      {(recalculating || econLoading) && (
        <div style={{ background: 'rgba(29,140,255,0.1)', border: '1px solid rgba(29,140,255,0.2)', color: '#1d8cff', padding: '10px 16px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} />
          Recalculating economic model projections for {activeScenario?.name || 'current scenario'}...
        </div>
      )}

      {lastRecalculated && !recalculating && (
        <div style={{ background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.2)', color: '#22c55e', padding: '8px 14px', borderRadius: 8, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          ✓ Models recalculated at {lastRecalculated} \u2014 all projections reflect latest scenario parameters.
        </div>
      )}

      {/* KPI cards with premium hover tooltips */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 20, position: 'relative', zIndex: 100 }}>
        <EconKPICard
          label={displayInflation.label}
          value={`${displayInflation.value > 0 ? '+' : ''}${displayInflation.value}`}
          unit={displayInflation.unit}
          color="#ef4444" icon={TrendingUp}
          trend={{ up: false, label: 'vs 2% target' }}
          description="Cumulative pressure on Consumer Price Index driven by fuel cost pass-through into transportation, manufacturing logistics, and essential commodities supply chains."
        />
        <EconKPICard
          label={displayGDP.label}
          value={`${displayGDP.value > 0 ? '+' : ''}${displayGDP.value}`}
          unit={displayGDP.unit}
          color="#ef4444" icon={TrendingDown}
          trend={{ up: false, label: 'annualized drag' }}
          description="Projected contraction in real GDP growth rate due to elevated input costs across energy-intensive sectors, reduced industrial output, and constrained consumer spending."
        />
        <EconKPICard
          label={displayFuel.label}
          value={`${displayFuel.value > 0 ? '+' : ''}\u20B9${displayFuel.value}`}
          unit={displayFuel.unit}
          color="#f59e0b" icon={DollarSign}
          trend={{ up: true, label: 'above base price' }}
          description="Projected retail fuel price increase from the pre-crisis baseline. Affects automotive fuel, aviation turbine fuel, and cooking gas distribution costs nationwide."
        />
        <EconKPICard
          label={displayFiscal.label}
          value={`\u20B9${displayFiscal.value.toLocaleString()}`}
          unit={displayFiscal.unit}
          color="#f59e0b" icon={BarChart2}
          trend={{ up: true, label: 'additional burden' }}
          description="Estimated additional fiscal expenditure required for emergency SPR release, fuel subsidies on essential transport, and crisis management operations."
        />
        <EconKPICard
          label={displayCAD.label}
          value={`${displayCAD.value}`}
          unit={displayCAD.unit}
          color="#ef4444" icon={TrendingDown}
          trend={{ up: false, label: 'CAD pressure' }}
          description="Worsening of India's Current Account Deficit driven by higher import bills for crude oil amid a constrained export environment due to global demand slowdown."
        />
        <EconKPICard
          label={displayTrade.label}
          value={`\u20B9${displayTrade.value.toLocaleString()}`}
          unit={displayTrade.unit}
          color="#f59e0b" icon={TrendingUp}
          trend={{ up: true, label: 'vs prior quarter' }}
          description="Net deterioration in India's trade balance from elevated crude import costs exceeding export revenue growth; puts pressure on the rupee and forex reserves."
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 16 }}>
        {/* Price trend */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Oil Price Trend</h3>
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 14 }}>Monthly Brent &amp; Indian Basket ($USD/bbl)</p>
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
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 14 }}>{"Impact score by sector (0\u2013100)"}</p>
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
        {/* State ranking \u2014 dynamic, enriched */}
        <GlassCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700 }}>State Impact Ranking</h3>
            <span style={{ fontSize: 10, color: 'var(--text-dim)', background: 'rgba(29,140,255,0.1)', padding: '3px 10px', borderRadius: 12, border: '1px solid rgba(29,140,255,0.2)' }}>
              {displayStateImpact.length} states tracked
            </span>
          </div>
          {displayStateImpact.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No state-level impact data available.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {displayStateImpact.map((state, i) => {
                const enriched = stateEnrichment[state.state] || {};
                const barColor = state.impact > 80 ? '#ef4444' : state.impact > 65 ? '#f59e0b' : state.impact > 40 ? '#1d8cff' : '#22c55e';
                return (
                  <div key={state.state} style={{ padding: '10px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-soft)', transition: 'all 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(29,140,255,0.05)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                      <span style={{ fontSize: 11, color: barColor, fontWeight: 800, width: 22 }}>#{i + 1}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-main)', flex: 1 }}>{state.state}</span>
                      <span style={{ fontSize: 12, color: barColor, fontWeight: 800, minWidth: 28 }}>{state.impact}</span>
                      <span className={`badge ${state.gdpExposure === 'CRITICAL' ? 'badge-red' : state.gdpExposure === 'HIGH' ? 'badge-amber' : 'badge-blue'}`} style={{ fontSize: 9 }}>{state.gdpExposure || state.exposure || 'MEDIUM'}</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.06)', marginBottom: enriched.industry ? 6 : 0 }}>
                      <div style={{ width: `${state.impact}%`, height: '100%', borderRadius: 3, background: barColor, transition: 'width 0.8s ease' }} />
                    </div>
                    {enriched.industry && (
                      <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 4 }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Key sectors: </span>{enriched.industry}
                      </div>
                    )}
                    {enriched.note && (
                      <div style={{ fontSize: 9.5, color: 'var(--text-dim)', marginTop: 3, lineHeight: 1.4, borderLeft: `2px solid ${barColor}40`, paddingLeft: 6 }}>
                        {enriched.note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Key insights */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Key Insights</h3>
          {[
            { icon: '\uD83D\uDD34', title: 'High-population state exposure', detail: 'States like Uttar Pradesh and Maharashtra face extreme pressure due to critical food & agricultural transport dependencies.' },
            { icon: '\uD83D\uDFE1', title: 'Aviation sector impact', detail: 'Aviation turbine fuel price shock drives airline sector operation costs higher.' },
            { icon: '\uD83D\uDD35', title: 'Supply diversification savings', detail: 'Rerouting options avoid high-premium risk zones, safeguarding local pricing stability.' },
            { icon: '\uD83D\uDFE2', title: 'Strategic reserve buffering', detail: 'Authorized SPR drawdowns act as a buffer to mitigate direct GDP drop during price shocks.' },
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
