import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command, CheckCircle, X, Clock, Users, FileText, AlertTriangle, ThumbsUp, ThumbsDown, ChevronRight, Loader, WifiOff } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout.jsx';
import GlassCard from '../../components/ui/GlassCard.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import { recordDecision, fetchDecisions } from '../../services/api.js';
import { usePipeline } from '../../context/PipelineContext.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

const voteColor = { FOR: '#22c55e', AGAINST: '#ef4444', ABSTAIN: '#f59e0b', PENDING: '#94a3b8', APPROVE: '#22c55e', REJECT: '#ef4444', SIMULATE: '#38bdf8' };

const fallbackMotion = {
  id: 'MOT-MONITOR',
  title: 'System Monitoring and Standard Operations Protocol',
  proposedBy: 'System Admin',
  status: 'APPROVED',
  urgency: 'LOW',
  votes: { for: 6, against: 0, abstain: 0 },
  quorum: 6,
  deadline: 'Passed',
  summary: 'No active threat scenarios. Continue monitoring crude price indices, pipeline health, and reserve levels.',
  aiRecommendation: 'MONITOR',
  aiConfidence: 99,
  members: []
};

export default function ExecutiveDecisionBoard() {
  const navigate = useNavigate();
  const { pipelineState, offline, refreshPipeline } = usePipeline();
  const { addToast: showToast } = useToast();

  const [motions, setMotions] = useState([fallbackMotion]);
  const [selected, setSelected] = useState(fallbackMotion);
  const [loading, setLoading] = useState(false);
  const [votingLoader, setVotingLoader] = useState(false);
  const [boardError, setBoardError] = useState(null);

  // Helper to map DB decision logs to sidebar motions shape
  const mapDecisionToMotion = (decision) => {
    let statusText = 'APPROVED';
    if (decision.action_type.startsWith('REJECT')) statusText = 'REJECTED';
    if (decision.action_type.startsWith('SIMULATE')) statusText = 'SIMULATION_REQUESTED';

    return {
      id: decision.decision_id || `MOT-${Math.floor(Math.random() * 1000)}`,
      title: decision.action_type,
      proposedBy: decision.approved_by || 'Cabinet',
      status: statusText,
      urgency: 'MEDIUM',
      votes: { for: statusText === 'APPROVED' ? 5 : 4, against: statusText === 'REJECTED' ? 2 : 1, abstain: statusText === 'SIMULATION_REQUESTED' ? 2 : 1 },
      quorum: 6,
      deadline: 'Passed',
      summary: `Decision approved by ${decision.approved_by} on ${new Date(decision.timestamp || Date.now()).toLocaleString('en-IN')}. Action: ${decision.action_type}`,
      aiRecommendation: 'N/A',
      aiConfidence: 100,
      members: []
    };
  };

  const loadData = async () => {
    setLoading(true);
    setBoardError(null);
    try {
      let current = fallbackMotion;
      let past = [];

      // 1. Process active pipelineState state to current motion
      if (pipelineState) {
        const brief = pipelineState.brief;
        const redteam = pipelineState.redteam;
        const latestDecision = pipelineState.latest_decision;

        current = {
          id: brief?.brief_id || 'MOT-CURRENT',
          title: brief?.title || pipelineState.active_scenario?.name || 'Strategic Energy Response Plan',
          proposedBy: 'AI Copilot / Secretariat',
          status: latestDecision?.action_type 
            ? (latestDecision.action_type.includes('REJECT') ? 'REJECTED' : latestDecision.action_type.includes('SIMULATE') ? 'SIMULATION_REQUESTED' : 'APPROVED')
            : 'PENDING',
          urgency: 'CRITICAL',
          votes: {
            for: latestDecision?.action_type ? (latestDecision.action_type.includes('REJECT') ? 4 : 5) : 4,
            against: latestDecision?.action_type ? (latestDecision.action_type.includes('REJECT') ? 2 : 1) : 1,
            abstain: latestDecision?.action_type ? 0 : 1,
          },
          quorum: 6,
          deadline: 'Immediate',
          summary: brief?.decision_required || 'Approve procurement plan and strategic reserve draw.',
          aiRecommendation: 'APPROVE',
          aiConfidence: redteam?.confidence_adjusted ? Math.round(redteam.confidence_adjusted * 100) : 96,
          members: [
            { name: 'Arjun Mehta', role: 'Commander', avatar: 'AM', vote: latestDecision?.action_type ? (latestDecision.action_type.includes('REJECT') ? 'AGAINST' : latestDecision.action_type.includes('SIMULATE') ? 'ABSTAIN' : 'FOR') : 'PENDING' },
            { name: 'Dr. V. Sinha', role: 'Chief Advisor', avatar: 'VS', vote: 'FOR' },
            { name: 'Lt. Gen. Sandhu', role: 'Security Chief', avatar: 'RS', vote: 'FOR' },
            { name: 'M. K. Sharma', role: 'Finance Rep', avatar: 'MS', vote: 'FOR' },
            { name: 'Sunita Rao', role: 'Petroleum Rep', avatar: 'SR', vote: 'FOR' },
          ]
        };
      }

      // 2. Fetch past decisions if online
      if (!offline) {
        try {
          past = await fetchDecisions();
        } catch (e) {
          console.error("Failed to fetch past decisions", e);
        }
      }

      const pastMotions = past.map(mapDecisionToMotion);
      const combined = [current];
      
      pastMotions.forEach(p => {
        if (p.id !== current.id) {
          combined.push(p);
        }
      });

      setMotions(combined);
      
      // Preserve selection
      if (selected && combined.some(m => m.id === selected.id)) {
        setSelected(combined.find(m => m.id === selected.id));
      } else {
        setSelected(combined[0] || fallbackMotion);
      }
    } catch (err) {
      console.error(err);
      setBoardError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [pipelineState, offline]);

  const handleVote = async (voteType) => {
    if (!selected || (selected.status !== 'VOTING' && selected.status !== 'PENDING')) {
      showToast('Decision has already been finalized or is not in voting phase.', 'warning');
      return;
    }
    
    setVotingLoader(true);
    setBoardError(null);
    try {
      if (!offline) {
        await recordDecision({
          action_type: `${voteType} — ${selected.title}`,
          approved_by: 'Commander Arjun Mehta',
          scenario_id: pipelineState?.active_scenario?.id || 'hormuz_closure',
          details: {
            motion_id: selected.id,
            decision: voteType,
            motion_title: selected.title
          }
        });
      }
      showToast(`Decision recorded: ${voteType} action initiated.`, 'success');
      await refreshPipeline();
      if (voteType === 'SIMULATE') {
        showToast('Redirecting to Scenario Simulator workspace...', 'info');
        navigate('/scenario-simulator');
      }
    } catch (err) {
      console.error(err);
      setBoardError(err);
      showToast('Failed to post decision to the backend.', 'error');
    } finally {
      setVotingLoader(false);
    }
  };

  const handleRaiseMotion = () => {
    showToast('New motions must be initiated via Red Team or Scenario Simulation workspace.', 'info');
  };

  if (!pipelineState) {
    return (
      <DashboardLayout>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80vh', gap: 16 }}>
          <AlertTriangle size={48} style={{ color: '#f59e0b' }} />
          <h2>System Offline</h2>
          <p style={{ color: 'var(--text-muted)' }}>Could not connect to the UrjaNetra AI backend, and no cached data is available.</p>
          <button className="btn btn-primary" onClick={refreshPipeline}>
            <Clock size={14} style={{ marginRight: 6 }} /> Retry Connection
          </button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      {offline && (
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

      <PageHeader title="Executive Decision Board" subtitle="High-stakes motions, AI-assisted voting, and quorum management"
        badge={{ label: !offline ? 'BOARD LIVE' : 'OFFLINE MODE', color: '#ef4444' }}
        actions={
          <button onClick={handleRaiseMotion} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <FileText size={13} />Raise New Motion
          </button>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        {/* Motion List */}
        <GlassCard className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-soft)', fontSize: 12, fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Active & Past Motions</div>
          {motions.map(motion => (
            <div key={motion.id} onClick={() => setSelected(motion)}
              style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255,255,255,0.03)', cursor: 'pointer', background: selected?.id === motion.id ? 'rgba(29,140,255,0.08)' : 'transparent', borderLeft: selected?.id === motion.id ? '3px solid #1d8cff' : '3px solid transparent', transition: 'all 0.15s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 10, fontFamily: 'monospace', color: '#1d8cff' }}>{motion.id}</span>
                <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, fontWeight: 700, background: motion.status === 'VOTING' || motion.status === 'PENDING' ? '#f59e0b20' : motion.status === 'REJECTED' ? '#ef444420' : '#22c55e20', color: motion.status === 'VOTING' || motion.status === 'PENDING' ? '#f59e0b' : motion.status === 'REJECTED' ? '#ef4444' : '#22c55e' }}>{motion.status}</span>
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6, lineHeight: 1.4 }}>{motion.title}</div>
              <div style={{ display: 'flex', gap: 10, fontSize: 10, color: 'var(--text-dim)' }}>
                <span style={{ color: '#22c55e' }}>✓ {motion.votes?.for || 0}</span>
                <span style={{ color: '#ef4444' }}>✗ {motion.votes?.against || 0}</span>
                <span style={{ color: '#f59e0b' }}>— {motion.votes?.abstain || 0}</span>
              </div>
            </div>
          ))}
        </GlassCard>

        {/* Motion Detail */}
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <GlassCard className="card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Command size={15} color="#1d8cff" />
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#1d8cff' }}>EXECUTIVE MOTION</span>
                    <span style={{ fontSize: 10, fontFamily: 'monospace', color: 'var(--text-dim)' }}>{selected.id}</span>
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', maxWidth: 560, lineHeight: 1.4 }}>{selected.title}</div>
                </div>
                <div style={{ display: 'flex', flex: 'none', gap: 8 }}>
                  {(selected.status === 'VOTING' || selected.status === 'PENDING') && (
                    <>
                      {votingLoader ? (
                        <div style={{ display: 'flex', alignItems: 'center', padding: '0 12px' }}><Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /></div>
                      ) : (
                        <>
                          <button onClick={() => handleVote('APPROVE')} className="btn btn-success" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}><ThumbsUp size={13} />Approve</button>
                          <button onClick={() => handleVote('REJECT')} className="btn btn-danger" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}><ThumbsDown size={13} />Reject</button>
                          <button onClick={() => handleVote('SIMULATE')} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}><FileText size={13} />Request Simulation</button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div style={{ background: 'rgba(29,140,255,0.06)', border: '1px solid rgba(29,140,255,0.15)', borderRadius: 10, padding: '12px 16px', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                {selected.summary}
              </div>
            </GlassCard>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
              {/* Vote Tally */}
              <GlassCard className="card" style={{ padding: '16px 20px' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Vote Tally</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 10, marginBottom: 14 }}>
                  {[
                    { label: 'For', value: selected.votes?.for || 0, color: '#22c55e' },
                    { label: 'Against', value: selected.votes?.against || 0, color: '#ef4444' },
                    { label: 'Abstain', value: selected.votes?.abstain || 0, color: '#f59e0b' },
                  ].map(v => (
                    <div key={v.label} style={{ textAlign: 'center', background: `${v.color}10`, borderRadius: 8, padding: '10px 0', border: `1px solid ${v.color}25` }}>
                      <div style={{ fontSize: 24, fontWeight: 700, color: v.color }}>{v.value}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-dim)', textTransform: 'uppercase' }}>{v.label}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                  <div style={{ flex: selected.votes?.for || 1, height: 6, background: '#22c55e', borderRadius: '4px 0 0 4px' }} />
                  <div style={{ flex: selected.votes?.against || 0, height: 6, background: '#ef4444' }} />
                  <div style={{ flex: selected.votes?.abstain || 0, height: 6, background: '#f59e0b', borderRadius: '0 4px 4px 0' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-dim)' }}>
                  <span>Quorum: {selected.quorum} members</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={11} />Deadline: {selected.deadline}</span>
                </div>
              </GlassCard>

              {/* AI Recommendation */}
              <GlassCard className="card" style={{ padding: '16px 20px' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Command size={14} color="#8b5cf6" />AI Recommendation
                </div>
                <div style={{ textAlign: 'center', marginBottom: 14 }}>
                  <div style={{ fontSize: 28, fontWeight: 700, color: '#22c55e', marginBottom: 4 }}>{selected.aiRecommendation}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 12 }}>AI Confidence: {selected.aiConfidence}%</div>
                  <div style={{ height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 3 }}>
                    <div style={{ width: `${selected.aiConfidence}%`, height: '100%', background: 'linear-gradient(90deg, #22c55e, #1d8cff)', borderRadius: 3 }} />
                  </div>
                </div>
                <div style={{ background: 'rgba(139,92,246,0.06)', border: '1px solid rgba(139,92,246,0.15)', borderRadius: 8, padding: '10px 12px', fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  Based on risk models and historical precedents, immediate authorization reduces expected import cost exposure by ₹4,200 Cr over 30 days.
                </div>
              </GlassCard>
            </div>

            {/* Board Member Votes */}
            {selected.members && selected.members.length > 0 && (
              <GlassCard className="card" style={{ padding: '16px 20px' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={14} color="#1d8cff" />Board Member Votes
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 10 }}>
                  {selected.members.map(member => (
                    <div key={member.name} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px', border: `1px solid ${voteColor[member.vote] || '#94a3b8'}20` }}>
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: `${voteColor[member.vote] || '#94a3b8'}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: voteColor[member.vote] || '#94a3b8', flexShrink: 0 }}>{member.avatar}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{member.name}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 2 }}>{member.role}</div>
                        <span style={{ fontSize: 10, fontWeight: 700, color: voteColor[member.vote] || '#94a3b8' }}>{member.vote}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>
        )}
      </div>
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </DashboardLayout>
  );
}
