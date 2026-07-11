"""
GET /api/pipeline/state — Returns the current master intelligence state.
POST /api/pipeline/run — Executes all engines, stores results, logs actions.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from typing import Optional, Dict, Any

from app.database import get_db
from app.models import ScenarioState, PipelineResult, Decision, AuditLog
from app.routers.audit import create_audit_entry
from app.core.scenario_engine import get_scenario
from app.core.risk_engine import calculate_risk
from app.core.economic_engine import get_economic_impact
from app.core.procurement_engine import optimize_procurement
from app.core.spr_engine import plan_spr
from app.core.compliance_engine import check_compliance
from app.core.redteam_engine import validate_recommendation
from app.core.brief_engine import generate_brief

router = APIRouter()


def run_pipeline_internal(db: Session, scenario_id: Optional[str], demo_step: int) -> Dict[str, Any]:
    """Helper to execute all engines and build the unified state."""
    # 1. Active Scenario
    scenario = get_scenario(scenario_id) if scenario_id else None
    active_scenario_dict = scenario if scenario else {}

    # 2. Demo State
    timeline_events = scenario.get("timeline", []) if scenario else []
    total_steps = len(timeline_events)
    
    if not scenario:
        current_event = {
            "step": 0,
            "time": "09:00",
            "event": "No active scenario. Activate one to start demo.",
            "type": "INFO",
            "risk": 32
        }
        scenario_name = "No Active Scenario"
    else:
        idx = min(demo_step, len(timeline_events) - 1)
        s = timeline_events[idx]
        current_event = {
            "step": s["step"],
            "time": s["time"],
            "event": s["event"],
            "type": s["type"],
            "risk": s["risk"]
        }
        scenario_name = scenario["name"]

    state_obj = db.query(ScenarioState).filter(ScenarioState.id == 1).first()
    activated_at = state_obj.activated_at if state_obj else None
    if activated_at:
        now = datetime.now(timezone.utc)
        act = activated_at.replace(tzinfo=timezone.utc) if activated_at.tzinfo is None else activated_at
        elapsed_seconds = int((now - act).total_seconds())
        elapsed = f"{elapsed_seconds // 60:02d}:{elapsed_seconds % 60:02d}"
    else:
        elapsed = "00:00"

    demo_dict = {
        "current_step": demo_step,
        "total_steps": total_steps,
        "current_event": current_event,
        "scenario_name": scenario_name,
        "elapsed_time": elapsed,
        "is_complete": demo_step >= total_steps - 1 if total_steps > 0 else False
    }

    # 3. Timeline
    if not scenario_id:
        from app.data.default_timeline import DEFAULT_TIMELINE
        events = [
            {"time": e["time"], "event": e["event"], "type": e["type"], "risk": e["risk"], "step": i, "is_current": False}
            for i, e in enumerate(DEFAULT_TIMELINE)
        ]
        timeline_dict = {"scenario_id": None, "scenario_name": None, "events": events, "current_step": 0}
    else:
        events = [
            {
                "time": e["time"],
                "event": e["event"],
                "type": e["type"],
                "risk": e["risk"],
                "step": e["step"],
                "is_current": (e["step"] == demo_step)
            }
            for e in timeline_events
        ]
        timeline_dict = {
            "scenario_id": scenario_id,
            "scenario_name": scenario["name"],
            "events": events,
            "current_step": demo_step
        }

    # 4. State (KPIs + incidents)
    if scenario:
        risk_score = current_event["risk"]
        kpi = {**scenario["kpi"], "risk_score": risk_score}
    else:
        kpi = {
            "risk_score": 32,
            "crisis_level": "NORMAL",
            "active_incidents": 0,
            "supply_gap": "0M bbl/day",
            "spr_coverage": 64,
            "active_sanctions": 0,
        }

    # Normalize crisis level from risk score
    rs = kpi["risk_score"]
    if rs >= 75:
        kpi["crisis_level"] = "CRITICAL"
    elif rs >= 60:
        kpi["crisis_level"] = "ELEVATED"
    elif rs >= 40:
        kpi["crisis_level"] = "MODERATE"
    else:
        kpi["crisis_level"] = "NORMAL"

    from app.routers.state import INCIDENT_FEEDS, DEFAULT_INCIDENTS
    incidents = INCIDENT_FEEDS.get(scenario_id, DEFAULT_INCIDENTS)

    brent = 88.0
    if scenario:
        fraction = min(demo_step / max(len(timeline_events) - 1, 1), 1.0)
        shock = scenario.get("crude_price_spike_usd", 0)
        brent = round(scenario.get("brent_baseline_usd", 88.0) + shock * fraction, 1)

    state_dict = {
        "kpi": kpi,
        "incident_feed": incidents,
        "risk_signals": calculate_risk(scenario_id, demo_step)["signals"],
        "active_scenario": scenario_id,
        "demo_step": demo_step,
        "brent_price": brent,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

    # 5. Risk
    risk_dict = calculate_risk(scenario_id, demo_step)

    # 6. Economic
    economic_dict = get_economic_impact(scenario_id, demo_step)

    # 7. Procurement
    procurement_dict = optimize_procurement(scenario_id)

    # 8. SPR
    spr_dict = plan_spr(daily_gap_mbbl=2.4, days_until_cargo=9, target_coverage_days=30)

    # 9. Compliance
    supplier_ids = ["west_africa", "brazil", "saudi_arabia", "uae", "russia", "usa"]
    compliance_dict = check_compliance(supplier_ids, "west_africa_india_route", scenario_id)

    # 10. Red Team
    redteam_dict = validate_recommendation(
        recommendation="Activate West Africa procurement route with SPR bridge support.",
        scenario_id=scenario_id,
        confidence=0.86
    )

    # 11. Brief
    brief_dict = generate_brief(
        scenario_id,
        classification="Official / Restricted",
        prepared_for="Ministry of Petroleum and Natural Gas"
    )

    # 12. Latest Decision
    latest_dec = db.query(Decision).order_by(Decision.id.desc()).first()
    if latest_dec:
        latest_decision_dict = {
            "decision_id": latest_dec.decision_id,
            "timestamp": latest_dec.timestamp.isoformat() if latest_dec.timestamp else None,
            "scenario_id": latest_dec.scenario_id,
            "action_type": latest_dec.action_type,
            "approved_by": latest_dec.approved_by,
            "details": latest_dec.details,
            "status": latest_dec.status
        }
    else:
        latest_decision_dict = {}

    # 13. Notifications
    from app.routers.notifications import SCENARIO_NOTIFICATIONS, DEFAULT_NOTIFICATIONS
    notifications_list = SCENARIO_NOTIFICATIONS.get(scenario_id, DEFAULT_NOTIFICATIONS)

    # 14. Audit Summary
    total_audit = db.query(AuditLog).count()
    latest_audit = db.query(AuditLog).order_by(AuditLog.id.desc()).first()
    audit_summary_dict = {
        "total_count": total_audit,
        "last_updated": latest_audit.timestamp.isoformat() if latest_audit and latest_audit.timestamp else None,
        "latest_action": latest_audit.action if latest_audit else None
    }

    # Meta
    generated_at = datetime.now(timezone.utc).isoformat()

    return {
        "active_scenario_id": scenario_id,
        "demo_step": demo_step,
        "active_scenario": active_scenario_dict,
        "demo": demo_dict,
        "timeline": timeline_dict,
        "state": state_dict,
        "risk": risk_dict,
        "economic": economic_dict,
        "procurement": procurement_dict,
        "spr": spr_dict,
        "compliance": compliance_dict,
        "redteam": redteam_dict,
        "brief": brief_dict,
        "latest_decision": latest_decision_dict,
        "notifications": notifications_list,
        "audit_summary": audit_summary_dict,
        "generated_at": generated_at
    }


@router.get("/pipeline/state")
def get_pipeline_state(db: Session = Depends(get_db)):
    """Fetch current pipeline state. Computes dynamically if cached state is stale or missing."""
    # Get current state from ScenarioState
    state = db.query(ScenarioState).filter(ScenarioState.id == 1).first()
    scenario_id = state.active_scenario_id if state else None
    demo_step = state.demo_step if state else 0

    db_result = db.query(PipelineResult).filter(PipelineResult.id == 1).first()
    if db_result:
        res_data = db_result.result
        # Check if the cache matches current active scenario and step
        if res_data.get("active_scenario_id") == scenario_id and res_data.get("demo_step") == demo_step:
            return res_data

    # Generate and store if not found or stale
    new_state = run_pipeline_internal(db, scenario_id, demo_step)
    if not db_result:
        db_result = PipelineResult(id=1, result=new_state)
        db.add(db_result)
    else:
        db_result.result = new_state
    db.commit()

    return new_state


@router.post("/pipeline/run")
def run_pipeline(db: Session = Depends(get_db)):
    """Execute all intelligence engines sequentially, commit audit logs, and return state."""
    # Get current scenario and step
    state = db.query(ScenarioState).filter(ScenarioState.id == 1).first()
    scenario_id = state.active_scenario_id if state else None
    demo_step = state.demo_step if state else 0

    # 1. Run risk assessment
    create_audit_entry(db, "AI Engine", "Risk assessment updated", "Risk Intelligence", "AI")
    
    # 2. Run economic projections
    create_audit_entry(db, "AI Engine", "Economic projections refreshed", "Economic Impact", "AI")
    
    # 3. Run procurement optimizer
    create_audit_entry(db, "AI Engine", "Procurement mix optimized", "Procurement Optimizer", "AI")
    
    # 4. Run SPR planner
    create_audit_entry(db, "AI Engine", "SPR drawdown plan formulated", "SPR Planner", "AI")
    
    # 5. Run compliance validation
    create_audit_entry(db, "AI Engine", "Sanctions compliance validated", "Compliance Shield", "AI")
    
    # 6. Run Red Team check
    create_audit_entry(db, "AI Engine", "Red Team adversarial critique generated", "Red Team Validator", "AI")
    
    # 7. Run Brief Generator
    create_audit_entry(db, "AI Engine", "Executive decision brief compiled", "Brief Generator", "AI")

    # 8. Master execution log
    create_audit_entry(db, "Operator", "Master intelligence pipeline execution completed", "Pipeline Engine", "USER")

    # Run internal generators
    new_state = run_pipeline_internal(db, scenario_id, demo_step)

    # Save to cache database
    db_result = db.query(PipelineResult).filter(PipelineResult.id == 1).first()
    if not db_result:
        db_result = PipelineResult(id=1, result=new_state)
        db.add(db_result)
    else:
        db_result.result = new_state
    db.commit()

    return new_state
