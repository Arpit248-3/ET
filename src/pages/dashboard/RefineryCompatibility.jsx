import React, { useState, useEffect } from 'react';
import { Factory, CheckCircle, AlertTriangle, X, Bot, ArrowRight, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout.jsx';
import GlassCard from '../../components/ui/GlassCard.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import RiskGauge from '../../components/ui/RiskGauge.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { fetchRefineryCompatibility } from '../../services/api.js';
import { useScenario } from '../../context/ScenarioContext.jsx';

export default function RefineryCompatibility() {
  const { backendOnline } = useScenario();
  const { addToast } = useToast();
  const [crudeOptions, setCrudeOptions] = useState([]);
  const [selectedCrude, setSelectedCrude] = useState('');
  const [refineries, setRefineries] = useState([]);
  const [selectedRefinery, setSelectedRefinery] = useState(null);
  const [blendingAdvice, setBlendingAdvice] = useState('');
  const [loading, setLoading] = useState(false);

  const loadCompatibility = async (crude) => {
    setLoading(true);
    try {
      const data = await fetchRefineryCompatibility(crude);
      if (data.crude_options) {
        setCrudeOptions(data.crude_options);
        if (!selectedCrude && data.crude_options.length > 0) {
          setSelectedCrude(data.crude_options[0]);
        }
      }
      if (data.refineries) {
        setRefineries(data.refineries);
        if (data.refineries.length > 0) {
          const matched = data.refineries.find(r => selectedRefinery && r.name === selectedRefinery.name);
          setSelectedRefinery(matched || data.refineries[0]);
        }
      }
      if (data.blending_advice) setBlendingAdvice(data.blending_advice);
    } catch (err) {
      console.warn('Refinery compatibility API offline, using offline defaults:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompatibility(selectedCrude);
  }, [selectedCrude]);

  const getStatusColor = (s) => s === 'COMPATIBLE' ? '#22c55e' : s === 'PARTIAL' ? '#f59e0b' : '#ef4444';

  if (crudeOptions.length === 0 && !backendOnline) {
    return (
      <DashboardLayout>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', gap: 16 }}>
          <Factory size={48} style={{ color: '#f59e0b' }} />
          <h2>Refinery Compatibility Offline</h2>
          <p style={{ color: 'var(--text-muted)' }}>Could not connect to the UrjaNetra AI backend, and no cached compatibility data is available.</p>
          <button className="btn btn-primary" onClick={() => loadCompatibility(selectedCrude)}>
            <RefreshCw size={14} style={{ marginRight: 6 }} /> Retry Connection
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

      <PageHeader title="Refinery Compatibility" subtitle="Crude oil compatibility matrix · Refinery fit analysis · Blend advisory"
        actions={<>
          <button className="btn btn-secondary btn-sm" onClick={() => addToast('Sent to procurement optimizer', 'success')}><ArrowRight size={13} /> Send to Procurement</button>
          <button className="btn btn-primary btn-sm" onClick={() => addToast('Compatibility match approved', 'success')}><CheckCircle size={13} /> Approve Match</button>
        </>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginBottom: 16 }}>
        {/* Crude selector */}
        <GlassCard>
          <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            Select Crude {loading && <RefreshCw size={12} className="animate-spin" style={{ display: 'inline-block', marginLeft: 6 }} />}
          </h3>
          {crudeOptions.map(c => (
            <div key={c} onClick={() => setSelectedCrude(c)}
              style={{ padding: '10px 12px', borderRadius: 8, marginBottom: 8, cursor: 'pointer', border: `1px solid ${selectedCrude === c ? 'rgba(29,140,255,0.4)' : 'var(--border-soft)'}`, background: selectedCrude === c ? 'rgba(29,140,255,0.1)' : 'rgba(255,255,255,0.02)', fontSize: 13, color: selectedCrude === c ? '#1d8cff' : 'var(--text-main)', fontWeight: selectedCrude === c ? 600 : 400, transition: 'all 0.2s' }}>
              {c}
            </div>
          ))}
        </GlassCard>

        {/* Compatibility matrix */}
        <GlassCard>
          <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>India Refinery Compatibility Map</h3>
          <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 14 }}>Crude: <span style={{ color: '#1d8cff' }}>{selectedCrude}</span></p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {refineries.map(refinery => (
              <div key={refinery.name} onClick={() => { setSelectedRefinery(refinery); addToast(`Selected: ${refinery.name}`, 'info'); }}
                style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderRadius: 10, border: `1px solid rgba(${refinery.status === 'COMPATIBLE' ? '34,197,94' : refinery.status === 'PARTIAL' ? '245,158,11' : '239,68,68'},0.3)`, background: `rgba(${refinery.status === 'COMPATIBLE' ? '34,197,94' : refinery.status === 'PARTIAL' ? '245,158,11' : '239,68,68'},0.05)`, cursor: 'pointer', transition: 'all 0.2s', boxShadow: selectedRefinery && selectedRefinery.name === refinery.name ? '0 0 0 1px #1d8cff' : 'none' }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: `rgba(${refinery.status === 'COMPATIBLE' ? '34,197,94' : refinery.status === 'PARTIAL' ? '245,158,11' : '239,68,68'},0.15)`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Factory size={18} style={{ color: getStatusColor(refinery.status) }} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)', marginBottom: 2 }}>{refinery.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>{refinery.location} · {refinery.capacity}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: getStatusColor(refinery.status) }}>{refinery.compatibility}%</div>
                  <StatusBadge status={refinery.status} size="sm" />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Selected refinery detail */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {selectedRefinery && (
            <GlassCard>
              <h3 style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Compatibility Score</h3>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
                <RiskGauge value={selectedRefinery.compatibility} size={130} label="Compatibility" />
              </div>
              <StatusBadge status={selectedRefinery.status} />
            </GlassCard>
          )}

          <GlassCard style={{ background: 'rgba(29,140,255,0.05)', borderColor: 'rgba(29,140,255,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Bot size={15} style={{ color: '#00e5ff' }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: '#00e5ff' }}>AI Blend Advisory</span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-main)', lineHeight: 1.6, marginBottom: 12 }}>
              {blendingAdvice || 'Loading blend advisory...'}
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary btn-sm" onClick={() => addToast('Blend advisory applied', 'success')}>Apply Advisory</button>
              <button className="btn btn-ghost btn-sm" onClick={() => addToast('Alternative blend calculated', 'info')}>Alternatives</button>
            </div>
          </GlassCard>

          {/* Legend */}
          <GlassCard style={{ padding: '14px' }}>
            {[{ color: '#22c55e', label: 'Compatible (80–100%)' }, { color: '#f59e0b', label: 'Partial Fit (50–79%)' }, { color: '#ef4444', label: 'Incompatible (< 50%)' }].map(l => (
              <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: l.color }} />
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{l.label}</span>
              </div>
            ))}
          </GlassCard>
        </div>
      </div>
    </DashboardLayout>
  );
}
