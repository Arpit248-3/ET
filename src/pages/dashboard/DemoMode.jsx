import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, RotateCcw, ArrowLeft, AlertTriangle, Sparkles, Navigation, Monitor, Radio, CheckCircle, Clock } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout.jsx';
import GlassCard from '../../components/ui/GlassCard.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import { triggerDemoStep, resetDemo } from '../../services/api.js';
import { useScenario } from '../../context/ScenarioContext.jsx';

const STEP_ROUTES = [
  '/command-center',
  '/risk-intelligence',
  '/risk-intelligence',
  '/economic-impact',
  '/scenario-simulator',
  '/procurement-optimizer',
  '/spr-planner',
  '/compliance-shield',
  '/red-team-validator',
  '/action-brief',
  '/executive-decision-board'
];

const STEP_AI = [
  'Monitoring baseline energy routes across India refinery network.',
  'Geopolitical feeds detect abnormal escalation near Strait of Hormuz.',
  'Risk Intelligence correlates maritime delays and insurance spikes.',
  'Economic Impact Engine estimates fuel-price and fiscal exposure at Rs 2.4L Cr.',
  'Scenario Simulator models Hormuz closure - 2.4M bbl/day supply gap for India.',
  'Procurement Optimizer selects West Africa route due to lower sanctions exposure.',
  'SPR Planner recommends calibrated 5M bbl strategic petroleum reserve drawdown.',
  'Compliance Shield clears legal, sanctions, and policy checks for West Africa.',
  'Red Team Validator challenges assumptions and confirms revised response plan.',
  'AI Action Brief generates official PMO-style response brief with 4 actions.',
  'Executive Decision Board approves procurement reroute and SPR plan.'
];

const STEP_MODULES = [
  'Command Center',
  'Risk Intelligence',
  'Risk Intelligence',
  'Economic Impact',
  'Scenario Simulator',
  'Procurement Optimizer',
  'SPR Planner',
  'Compliance Shield',
  'Red Team Validator',
  'AI Action Brief',
  'Executive Board'
];

const STEP_NEXT = [
  'Continue monitoring Hormuz shipping lanes',
  'Correlate maritime and insurance data',
  'Estimate economic exposure',
  'Run disruption scenario',
  'Select alternate procurement route',
  'Generate SPR bridge plan',
  'Clear compliance and legal checks',
  'Red Team challenge',
  'Generate minister brief',
  'Executive approval',
  'Monitor implementation'
];

const STEP_CONFIDENCE = [96, 81, 78, 74, 71, 83, 87, 92, 87, 91, 95];

const jumpLinks = [
  { label: 'Risk Intelligence', route: '/risk-intelligence', color: '#ef4444' },
  { label: 'Scenario Simulator', route: '/scenario-simulator', color: '#f59e0b' },
  { label: 'Economic Impact', route: '/economic-impact', color: '#f97316' },
  { label: 'Procurement', route: '/procurement-optimizer', color: '#8b5cf6' },
  { label: 'SPR Planner', route: '/spr-planner', color: '#1d8cff' },
  { label: 'Compliance Shield', route: '/compliance-shield', color: '#22c55e' },
  { label: 'Red Team', route: '/red-team-validator', color: '#f87171' },
  { label: 'AI Action Brief', route: '/action-brief', color: '#00e5ff' },
  { label: 'Executive Board', route: '/executive-decision-board', color: '#8b5cf6' },
  { label: 'Timeline Replay', route: '/timeline-replay', color: '#60b4ff' },
];

function getRiskColor(risk) {
  if (risk >= 80) return '#ef4444';
  if (risk >= 60) return '#f97316';
  if (risk >= 40) return '#f59e0b';
  return '#22c55e';
}

export default function DemoMode() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { demoState, timelineData, refreshState: refreshGlobalState, activateScenario } = useScenario();
  
  // States
  const [tourType, setTourType] = useState('sandbox'); // 'live' or 'sandbox'
  const [localPlaying, setLocalPlaying] = useState(false);
  const localIntervalRef = useRef(null);

  // Sync initial state from localStorage if active
  useEffect(() => {
    const isLiveActive = localStorage.getItem('urja_demo_active') === 'true';
    if (isLiveActive) {
      setTourType('live');
    }
  }, []);

  // Initialize: if no active scenario exists on boot, activate hormuz_closure
  useEffect(() => {
    const initScenario = async () => {
      if (!demoState?.scenario_name || demoState?.scenario_name === 'No Active Scenario') {
        try {
          await activateScenario('hormuz_closure');
        } catch (err) {
          console.error("Failed to activate default scenario:", err);
        }
      }
    };
    initScenario();
  }, [demoState, activateScenario]);

  // Timer specifically for local Sandbox Mode playback
  useEffect(() => {
    if (localPlaying && tourType === 'sandbox') {
      localIntervalRef.current = setInterval(async () => {
        const currentStep = demoState?.current_step ?? 0;
        const totalSteps = demoState?.total_steps || timelineData?.events?.length || 11;
        if (currentStep >= totalSteps - 1) {
          setLocalPlaying(false);
          addToast('Sandbox preview simulation complete.', 'success');
          return;
        }
        const nextStep = currentStep + 1;
        try {
          await triggerDemoStep(nextStep);
          await refreshGlobalState();
        } catch (err) {
          console.error("Timer sandbox advance failed:", err);
        }
      }, 3500);
    } else {
      clearInterval(localIntervalRef.current);
    }
    return () => clearInterval(localIntervalRef.current);
  }, [localPlaying, tourType, demoState, timelineData, refreshGlobalState, addToast]);

  const handleStartWalkthrough = async () => {
    if (tourType === 'live') {
      localStorage.setItem('urja_demo_active', 'true');
      localStorage.setItem('urja_demo_step', '0');
      try {
        await triggerDemoStep(0);
        await refreshGlobalState();
        addToast('Starting Live Tour Autopilot. First stop: Command Center...', 'success');
        setTimeout(() => {
          navigate(STEP_ROUTES[0]);
        }, 1000);
      } catch (err) {
        addToast('Failed to start Live autopilot.', 'error');
      }
    } else {
      setLocalPlaying(true);
      try {
        await triggerDemoStep(0);
        await refreshGlobalState();
        addToast('Starting Sandbox Timeline Preview.', 'info');
      } catch (err) {
        addToast('Failed to start Sandbox preview.', 'error');
      }
    }
  };

  const handlePauseWalkthrough = () => {
    if (tourType === 'live') {
      localStorage.setItem('urja_demo_active', 'false');
      addToast('Live Autopilot Tour paused.', 'info');
    } else {
      setLocalPlaying(false);
      addToast('Sandbox preview paused.', 'info');
    }
  };

  const handleResetWalkthrough = async () => {
    localStorage.setItem('urja_demo_active', 'false');
    localStorage.setItem('urja_demo_step', '0');
    setLocalPlaying(false);
    try {
      await resetDemo();
      await refreshGlobalState();
      addToast('Demo state reset to 09:00 baseline.', 'info');
    } catch (err) {
      addToast('Failed to reset demo state.', 'error');
    }
  };

  const handleSelectStep = async (index) => {
    try {
      localStorage.setItem('urja_demo_step', String(index));
      await triggerDemoStep(index);
      await refreshGlobalState();
      
      // In live mode, selection triggers direct navigation
      if (tourType === 'live' && localStorage.getItem('urja_demo_active') === 'true') {
        navigate(STEP_ROUTES[index]);
      }
    } catch (err) {
      addToast('Failed to change step.', 'error');
    }
  };

  const currentStepIdx = demoState?.current_step ?? 0;
  const events = timelineData?.events || [];
  const activeEvent = events[currentStepIdx] || { time: '09:00', event: 'No active event', risk: 24, type: 'INFO' };
  
  const isCritical = activeEvent.risk >= 80;
  const rc = getRiskColor(activeEvent.risk);

  const riskChartData = events.map(s => ({ time: s.time, risk: s.risk }));

  const displayActionFeed = events.slice(0, currentStepIdx + 1).map(s => ({
    time: s.time,
    module: STEP_MODULES[s.step] || 'System',
    action: s.event,
    status: s.type || 'ACTIVE'
  }));

  return (
    <DashboardLayout>
      <PageHeader
        title="Crisis Story Mode"
        subtitle={`Experience a fully automated, cinematic tour of the UrjaNetra AI platform during a national energy emergency (${demoState?.scenario_name || 'Hormuz closure'}).`}
        badge={{ label: 'PILOT MODULE', color: '#8b5cf6' }}
        actions={
          <>
            <button className="btn btn-secondary btn-sm" onClick={handleResetWalkthrough}>
              <RotateCcw size={12} /> Reset
            </button>
            <button 
              className={(tourType === 'live' ? (localStorage.getItem('urja_demo_active') === 'true') : localPlaying) ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'} 
              onClick={(tourType === 'live' ? (localStorage.getItem('urja_demo_active') === 'true') : localPlaying) ? handlePauseWalkthrough : handleStartWalkthrough}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              {((tourType === 'live' ? (localStorage.getItem('urja_demo_active') === 'true') : localPlaying)) ? (
                <><Pause size={12} /> Pause Walkthrough</>
              ) : (
                <><Play size={12} /> Start Walkthrough</>
              )}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/command-center')}>
              <ArrowLeft size={12} /> Command Center
            </button>
          </>
        }
      />

      {/* Mode Selector Jumbotron */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 16 }}>
        <GlassCard 
          onClick={() => {
            if (localPlaying) setLocalPlaying(false);
            setTourType('sandbox');
          }}
          style={{ 
            padding: '16px 20px', 
            cursor: 'pointer',
            border: `1px solid ${tourType === 'sandbox' ? 'rgba(0, 229, 255, 0.45)' : 'var(--border-soft)'}`,
            background: tourType === 'sandbox' ? 'rgba(0, 229, 255, 0.05)' : 'transparent',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'rgba(0, 229, 255, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#00e5ff'
            }}><Monitor size={16} /></div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Sandbox Timeline Previewer</div>
              <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>Animate steps locally on this page. No routing changes or page loading.</div>
            </div>
          </div>
        </GlassCard>

        <GlassCard 
          onClick={() => {
            setTourType('live');
          }}
          style={{ 
            padding: '16px 20px', 
            cursor: 'pointer',
            border: `1px solid ${tourType === 'live' ? 'rgba(139, 92, 246, 0.45)' : 'var(--border-soft)'}`,
            background: tourType === 'live' ? 'rgba(139, 92, 246, 0.05)' : 'transparent',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: 'rgba(139, 92, 246, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#a78bfa'
            }}><Navigation size={16} /></div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>Live Autopilot Tour (Recommended)</div>
              <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>Auto-navigates page-by-page with automated scrolling &amp; smart button clicks.</div>
            </div>
          </div>
        </GlassCard>
      </div>

      {isCritical && (
        <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '12px 20px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
          <AlertTriangle size={18} style={{ color: '#ef4444' }} />
          <span style={{ color: '#fca5a5', fontWeight: 700, fontSize: 13 }}>
            CRITICAL SYSTEM TRIGGER DETECTED (Risk Score: {activeEvent.risk}/100) — Escalation Plan Active
          </span>
        </div>
      )}

      {/* Timeline Controls Banner */}
      {tourType === 'sandbox' && localPlaying && (
        <div style={{ 
          background: 'rgba(0, 229, 255, 0.05)', 
          border: '1px solid rgba(0, 229, 255, 0.2)', 
          borderRadius: 10, 
          padding: '12px 20px', 
          marginBottom: 16, 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sparkles size={16} color="#00e5ff" style={{ animation: 'pulse 1.5s infinite ease-in-out' }} />
            <span style={{ color: '#e2e8f0', fontSize: 13, fontWeight: 600 }}>
              Sandbox Preview active. Timeline is changing locally. Monitor widgets below.
            </span>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={handlePauseWalkthrough} style={{ padding: '4px 12px', fontSize: 11 }}>
            Pause Sandbox
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 16 }}>
        {/* Left: Step Info/Details */}
        <GlassCard style={{ padding: '18px 22px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>
            Crisis Timeline Sequence ({events.length} steps)
          </div>
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', left: 95, top: 0, bottom: 0, width: 2, background: 'rgba(255,255,255,0.06)' }} />
            {events.map((s, i) => {
              const isActive = i === currentStepIdx;
              const isPast = i < currentStepIdx;
              const src = getRiskColor(s.risk);
              return (
                <div key={i} onClick={() => handleSelectStep(i)} style={{ display: 'flex', gap: 12, marginBottom: 8, cursor: 'pointer', opacity: isPast && !localPlaying ? 0.6 : 1, transition: 'all 0.2s' }}>
                  <div style={{ width: 96, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                    <span style={{ fontSize: 11, color: isActive ? '#00e5ff' : 'var(--text-dim)', fontWeight: isActive ? 700 : 500 }}>{s.time}</span>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: isActive ? src : isPast ? '#334155' : 'rgba(255,255,255,0.1)', border: `2px solid ${isActive ? src : 'rgba(255,255,255,0.1)'}`, boxShadow: isActive ? `0 0 8px ${src}` : 'none', flexShrink: 0, zIndex: 1, position: 'relative', transition: 'all 0.2s' }} />
                  </div>
                  <div style={{ flex: 1, background: isActive ? 'rgba(29,140,255,0.07)' : 'transparent', border: isActive ? '1px solid rgba(29,140,255,0.2)' : '1px solid transparent', borderRadius: 8, padding: '8px 12px', transition: 'all 0.2s' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isActive ? 4 : 0 }}>
                      <span style={{ fontSize: 12, fontWeight: isActive ? 700 : 600, color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{s.event}</span>
                      <span style={{ fontSize: 11, fontWeight: 800, color: src }}>{s.risk}</span>
                    </div>
                    {isActive && <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>{STEP_AI[i] || s.event}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Right: Interactive Sandbox Timeline Widget Dashboard */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <GlassCard glow={isCritical ? 'red' : activeEvent.risk >= 60 ? 'amber' : 'blue'} style={{ padding: '16px 18px' }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>Sandbox Step Telemetry</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: rc, lineHeight: 1 }}>{activeEvent.risk}<span style={{ fontSize: 14, color: 'var(--text-dim)', fontWeight: 500 }}>/100</span></div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 10 }}>Risk Score</div>
            <StatusBadge status={activeEvent.type || 'ACTIVE'} />
            <div style={{ marginTop: 10, padding: '8px 10px', background: 'rgba(0,229,255,0.05)', border: '1px solid rgba(0,229,255,0.15)', borderRadius: 8 }}>
              <div style={{ fontSize: 10, color: '#00e5ff', marginBottom: 3 }}>Active Module</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{STEP_MODULES[currentStepIdx] || 'System'}</div>
            </div>
            <div style={{ marginTop: 8, padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
              <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 3 }}>AI Context</div>
              <p style={{ fontSize: 11, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>{STEP_AI[currentStepIdx] || activeEvent.event}</p>
            </div>
            <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span style={{ color: 'var(--text-dim)' }}>Confidence Level</span>
              <span style={{ fontWeight: 700, color: '#4ade80' }}>{STEP_CONFIDENCE[currentStepIdx] || 90}%</span>
            </div>
            <div style={{ marginTop: 8, padding: '7px 10px', background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.15)', borderRadius: 8 }}>
              <div style={{ fontSize: 10, color: '#a78bfa', marginBottom: 2 }}>Next Escalation</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{STEP_NEXT[currentStepIdx] || 'Escalate response'}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button 
                className="btn btn-primary btn-sm" 
                style={{ flex: 1 }} 
                onClick={() => handleSelectStep((currentStepIdx + 1) % (demoState?.total_steps || events.length || 11))}
              >
                Next Step
              </button>
              <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={handleResetWalkthrough}>Reset</button>
            </div>
          </GlassCard>

          <GlassCard style={{ padding: '12px 14px', background: 'rgba(139,92,246,0.05)', borderColor: 'rgba(139,92,246,0.2)' }}>
            <div style={{ fontSize: 10, color: '#a78bfa', fontWeight: 700, marginBottom: 5 }}>LOCAL SIMULATION PREVIEW</div>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
              Select "Sandbox Timeline Previewer" above and click Play to preview the response feed, risk score evolution, and map vectors locally inside this tab.
            </p>
          </GlassCard>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 16 }}>
        <GlassCard style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Risk Score Evolution</div>
          <ResponsiveContainer width="100%" height={150}>
            <AreaChart data={riskChartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(90,130,255,0.07)" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 10 }} domain={[0, 100]} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'rgba(8,18,35,0.97)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="risk" stroke="#ef4444" strokeWidth={2.5} fill="url(#riskGrad)" dot={{ fill: '#ef4444', r: 3 }} name="Risk Score" />
            </AreaChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Mini Crisis Map</div>
          <div style={{ position: 'relative', background: 'radial-gradient(ellipse at 50% 50%, rgba(0,30,60,0.9) 0%, rgba(2,10,26,1) 100%)', borderRadius: 10, overflow: 'hidden', height: 160 }}>
            <svg width="100%" height="100%" viewBox="0 0 500 180" style={{ position: 'absolute', inset: 0 }}>
              {[0,1,2,3].map(i => <line key={'h'+i} x1="0" y1={i*50} x2="500" y2={i*50} stroke="rgba(29,140,255,0.06)" strokeWidth="1" />)}
              {[0,1,2,3,4,5,6,7,8].map(i => <line key={'v'+i} x1={i*60} y1="0" x2={i*60} y2="180" stroke="rgba(29,140,255,0.06)" strokeWidth="1" />)}
              <line x1="320" y1="75" x2="195" y2="105" stroke="rgba(239,68,68,0.5)" strokeWidth="2" strokeDasharray="6,4" />
              <line x1="55" y1="125" x2="195" y2="105" stroke="rgba(34,197,94,0.6)" strokeWidth="2.5" strokeDasharray="5,3" />
              <ellipse cx="195" cy="105" rx="20" ry="15" fill="rgba(0,229,255,0.08)" stroke="rgba(0,229,255,0.4)" strokeWidth="1.5" />
              <circle cx="195" cy="105" r="5" fill="#00e5ff" />
              <circle cx="195" cy="105" r="5" fill="rgba(0,229,255,0.3)"><animate attributeName="r" from="5" to="14" dur="1.5s" repeatCount="indefinite" /><animate attributeName="opacity" from="1" to="0" dur="1.5s" repeatCount="indefinite" /></circle>
              <circle cx="320" cy="75" r="7" fill="#ef4444" />
              <circle cx="320" cy="75" r="7" fill="rgba(239,68,68,0.3)"><animate attributeName="r" from="7" to="18" dur="1.2s" repeatCount="indefinite" /><animate attributeName="opacity" from="0.8" to="0" dur="1.2s" repeatCount="indefinite" /></circle>
              <circle cx="55" cy="125" r="5" fill="#22c55e" />
              <circle cx="55" cy="125" r="5" fill="rgba(34,197,94,0.3)"><animate attributeName="r" from="5" to="12" dur="2s" repeatCount="indefinite" /><animate attributeName="opacity" from="0.8" to="0" dur="2s" repeatCount="indefinite" /></circle>
              <text x="320" y="65" textAnchor="middle" fill="#fca5a5" fontSize="9" fontWeight="700">Hormuz Risk Zone</text>
              <text x="55" y="145" textAnchor="middle" fill="#86efac" fontSize="8" fontWeight="700">West Africa Route</text>
              <text x="195" y="128" textAnchor="middle" fill="#67e8f9" fontSize="8">India Refineries</text>
            </svg>
          </div>
        </GlassCard>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <GlassCard style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>AI Action Feed</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {displayActionFeed.map((item, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: 10, color: '#00e5ff', flexShrink: 0, width: 36 }}>{item.time}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 1 }}>{item.module}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{item.action}</div>
                </div>
                <StatusBadge status={item.status} size="sm" />
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Direct Module Shortcuts</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            {jumpLinks.map(link => (
              <button key={link.route} onClick={() => navigate(link.route)}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 10px', borderRadius: 8, background: `${link.color}0e`, border: `1px solid ${link.color}25`, cursor: 'pointer', color: link.color, fontSize: 11, fontWeight: 600, transition: 'all 0.15s', fontFamily: 'inherit', textAlign: 'left' }}
                onMouseEnter={e => e.currentTarget.style.background = `${link.color}1a`}
                onMouseLeave={e => e.currentTarget.style.background = `${link.color}0e`}>
                {link.label}
              </button>
            ))}
          </div>
        </GlassCard>
      </div>
    </DashboardLayout>
  );
}
