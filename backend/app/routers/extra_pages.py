import uuid
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

from app.database import get_db
from app.models import (
    ScenarioState, DBUser, DBReport, DBDataSource,
    DBCollaborationRoom, DBCollaborationMessage, DBCollaborationApproval,
    DBProfilePreference, AuditLog
)
from app.routers.audit import create_audit_entry

router = APIRouter()

# ─── Pydantic Schemas ────────────────────────────────────────────────────────
class CopilotQueryRequest(BaseModel):
    message: str

class InviteUserRequest(BaseModel):
    name: str
    email: str
    role: str

class UpdateUserRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    status: Optional[str] = None

class AddMessageRequest(BaseModel):
    sender: str
    sender_role: str
    message: str
    avatar: Optional[str] = "AI"

class ApprovalRequest(BaseModel):
    motion_id: str
    approved_by: str
    status: str  # APPROVED, REJECTED

class PreferenceUpdateRequest(BaseModel):
    theme: Optional[str] = "dark"
    notifications_enabled: Optional[bool] = True
    high_contrast: Optional[bool] = False
    refresh_interval_seconds: Optional[int] = 30

class GeneralSettingsRequest(BaseModel):
    api_endpoint: Optional[str] = None
    auto_refresh: Optional[bool] = True
    active_security_profile: Optional[str] = None
    alert_emails: Optional[str] = None


# ─── 1. Supply Chain Digital Twin ─────────────────────────────────────────────
@router.get("/supply-chain-twin")
def get_supply_chain_twin(db: Session = Depends(get_db)):
    state = db.query(ScenarioState).filter(ScenarioState.id == 1).first()
    active_scenario = state.active_scenario_id if state else None

    # Base configuration for nodes with lat/lng coordinates
    nodes = [
        {"id": "jamnagar", "x": 135, "y": 228, "lat": 22.3072, "lng": 73.1812, "label": "Jamnagar Refinery", "type": "refinery", "status": "OPERATIONAL", "capacity": "1.24M bbl/day", "risk": 22},
        {"id": "paradip", "x": 438, "y": 268, "lat": 20.3117, "lng": 85.8180, "label": "Paradip Port", "type": "port", "status": "OPERATIONAL", "capacity": "18M MT/year", "risk": 18},
        {"id": "vizag", "x": 437, "y": 318, "lat": 17.0005, "lng": 81.8040, "label": "Vizag SPR", "type": "spr", "status": "OPERATIONAL", "capacity": "13.3 MMT", "risk": 15},
        {"id": "mangaluru", "x": 285, "y": 398, "lat": 12.8698, "lng": 74.8431, "label": "Mangaluru SPR", "type": "spr", "status": "OPERATIONAL", "capacity": "11.5 MMT", "risk": 20},
        {"id": "kochi", "x": 268, "y": 438, "lat": 9.9312, "lng": 76.2673, "label": "Kochi Refinery", "type": "refinery", "status": "OPERATIONAL", "capacity": "0.31M bbl/day", "risk": 25},
        {"id": "mumbai", "x": 208, "y": 298, "lat": 19.0760, "lng": 72.8777, "label": "Mumbai Port", "type": "port", "status": "OPERATIONAL", "capacity": "62M MT/year", "risk": 30},
        {"id": "chennai", "x": 367, "y": 418, "lat": 13.0827, "lng": 80.2707, "label": "Chennai Refinery", "type": "refinery", "status": "OPERATIONAL", "capacity": "0.21M bbl/day", "risk": 18},
        {"id": "haldia", "x": 476, "y": 228, "lat": 22.5726, "lng": 88.3639, "label": "Haldia Port", "type": "port", "status": "OPERATIONAL", "capacity": "45M MT/year", "risk": 22},
    ]

    routes = [
        {"id": "r1", "from": "basrah", "to": "mumbai", "type": "sea", "status": "ACTIVE"},
        {"id": "r2", "from": "nigeria", "to": "paradip", "type": "sea", "status": "ACTIVE"},
        {"id": "r3", "from": "mumbai", "to": "jamnagar", "type": "pipeline", "status": "ACTIVE"},
        {"id": "r4", "from": "paradip", "to": "vizag", "type": "pipeline", "status": "ACTIVE"},
    ]

    disrupted_routes = []
    active_risk_nodes = []

    # Scenario mutations
    if active_scenario == "hormuz_closure":
        # Jamnagar and Mumbai risk jumps
        for node in nodes:
            if node["id"] in ["jamnagar", "mumbai"]:
                node["risk"] = 84
                node["status"] = "RISK ALERT"
        disrupted_routes = ["Basrah → Mumbai Sea Route"]
        active_risk_nodes = ["mumbai", "jamnagar"]
        routes[0]["status"] = "BLOCKED"
    elif active_scenario == "russia_sanctions":
        for node in nodes:
            if node["id"] in ["paradip", "haldia"]:
                node["risk"] = 62
                node["status"] = "MONITORING"
        active_risk_nodes = ["paradip"]
    elif active_scenario == "port_disruption":
        for node in nodes:
            if node["id"] in ["mumbai", "jamnagar"]:
                node["status"] = "DISRUPTED"
                node["risk"] = 95
        routes[2]["status"] = "OFFLINE"
        active_risk_nodes = ["mumbai", "jamnagar"]

    return {
        "nodes": nodes,
        "routes": routes,
        "ports": [n for n in nodes if n["type"] == "port"],
        "refineries": [n for n in nodes if n["type"] == "refinery"],
        "spr_sites": [n for n in nodes if n["type"] == "spr"],
        "ships": [
            {"name": "MV Bharat Star", "status": "IN TRANSIT", "route": "Nigeria → Paradip", "lat": 10.45, "lon": 65.2},
            {"name": "MT Indian Pride", "status": "AT PORT", "route": "Vizag", "lat": 17.68, "lon": 83.21},
            {"name": "VLCC Kaveri", "status": "IN TRANSIT", "route": "Basrah → Kochi", "lat": 12.0, "lon": 55.4},
        ],
        "disrupted_routes": disrupted_routes,
        "active_risk_nodes": active_risk_nodes
    }


# ─── 2. Refinery Compatibility ────────────────────────────────────────────────
@router.get("/refinery-compatibility")
def get_refinery_compatibility(crude_type: Optional[str] = None):
    crude_options = [
        "Bonny Light (Nigeria)",
        "Arab Light (Saudi)",
        "Basrah Light (Iraq)",
        "Urals (Russia)",
        "Marlim (Brazil)",
        "Murban (UAE)"
    ]
    
    selected = crude_type if crude_type in crude_options else crude_options[0]

    # Baseline refinery values
    refineries = [
        {"name": "Jamnagar Refinery (RIL)", "location": "Gujarat", "capacity": "1,240,000 bbl/d", "compatibility": 95, "status": "COMPATIBLE"},
        {"name": "Paradip Refinery (IOCL)", "location": "Odisha", "capacity": "300,000 bbl/d", "compatibility": 88, "status": "COMPATIBLE"},
        {"name": "Kochi Refinery (BPCL)", "location": "Kerala", "capacity": "310,000 bbl/d", "compatibility": 72, "status": "PARTIAL"},
        {"name": "Mumbai Refinery (HPCL)", "location": "Maharashtra", "capacity": "190,000 bbl/d", "compatibility": 45, "status": "INCOMPATIBLE"},
        {"name": "Haldia Refinery (IOCL)", "location": "West Bengal", "capacity": "160,000 bbl/d", "compatibility": 82, "status": "COMPATIBLE"}
    ]

    # Mutate based on selected crude chemistry
    if "Arab Light" in selected:
        for r in refineries:
            if "Kochi" in r["name"]:
                r["compatibility"] = 92
                r["status"] = "COMPATIBLE"
            elif "Mumbai" in r["name"]:
                r["compatibility"] = 70
                r["status"] = "PARTIAL"
    elif "Urals" in selected:
        for r in refineries:
            if "Jamnagar" in r["name"]:
                r["compatibility"] = 80
                r["status"] = "COMPATIBLE"
            else:
                r["compatibility"] = 35
                r["status"] = "INCOMPATIBLE"
    elif "Marlim" in selected:
        for r in refineries:
            r["compatibility"] = max(20, r["compatibility"] - 30)
            r["status"] = "PARTIAL" if r["compatibility"] > 50 else "INCOMPATIBLE"

    compatibility_matrix = {
        "gravity_api": 35.4 if "Bonny" in selected else 31.8,
        "sulfur_pct": 0.14 if "Bonny" in selected else 1.95,
        "tan_mg_koh": 0.28,
        "viscosity_cst": 4.5
    }

    recommended = [r["name"] for r in refineries if r["status"] == "COMPATIBLE"]

    blending_advice = (
        f"{selected} has low sulfur and high API gravity. Ideal for Jamnagar and Paradip metallurgy. "
        "Recommend blending with 25% Heavy Arabian crude if fed to Kochi/Mumbai refineries to protect columns from corrosion."
    )

    return {
        "crude_options": crude_options,
        "selected_crude": selected,
        "refineries": refineries,
        "compatibility_matrix": compatibility_matrix,
        "recommended_refineries": recommended,
        "blending_advice": blending_advice
    }


# ─── 3. AI Copilot Query ──────────────────────────────────────────────────────
@router.post("/copilot/query")
def copilot_query(request: CopilotQueryRequest, db: Session = Depends(get_db)):
    msg = request.message.lower()
    state = db.query(ScenarioState).filter(ScenarioState.id == 1).first()
    active_scenario = state.active_scenario_id if state else None

    # Deterministic scenario-aware replies
    answer = "I am ready to assist with national energy resilience models. Please query options regarding SPR levels, shipping lanes, or refinery outputs."
    evidence = "System in standard monitoring. Commercial buffers: 64 days."
    actions = ["Review baseline threat level", "Calibrate SPR indicators"]
    linked_pages = ["/command-center"]

    if "hormuz" in msg or "disruption" in msg or active_scenario == "hormuz_closure":
        answer = "Hormuz Strait transit routes are blocked. 8.5 MMT crude shortfall predicted over 30 days."
        evidence = "Daily supply gap: 2.4 million barrels. vizag / Mangaluru operational caverns have 16.7 MMT combined usable stocks."
        actions = [
            "Initiate 8.5 MMT drawdown from Visakhapatnam and Mangaluru SPR",
            "Reroute 4 contracted VLCCs via West Africa spot agreements"
        ]
        linked_pages = ["/spr-planner", "/procurement", "/executive-board"]
    elif "refinery" in msg or "compatibility" in msg:
        answer = "Refinery compatibility models indicate high fit for Bonny Light crude across West Coast terminals."
        evidence = "Jamnagar refinery exhibits 95% compatibility score; Mumbai refinery requires a 30% light-heavy blend."
        actions = ["Adjust procurement blend profile", "Direct Russian crude spot matches to Haldia terminal"]
        linked_pages = ["/refinery-compatibility"]
    elif "spr" in msg or "drawdown" in msg:
        answer = "SPR cavern capacities are overall at 72%. Drawdown pathways can cover up to 21 days of total cargo delays."
        evidence = "Total current inventory: 6.71 MMT usable across Visakhapatnam, Mangaluru, and Padur."
        actions = ["Optimize drawdown parameters", "Request Executive Cabinet vote"]
        linked_pages = ["/spr-planner"]

    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action=f"AI Copilot Query: '{request.message[:40]}...'",
        module="AI Copilot",
        event_type="AI",
        details={"query": request.message, "active_scenario": active_scenario}
    )

    return {
        "answer": answer,
        "evidence": evidence,
        "recommended_actions": actions,
        "linked_pages": linked_pages,
        "chart_data": {
            "labels": ["SPR Usable", "SPR Drawdown", "Commercial Stocks"],
            "values": [6.71, 1.8, 14.2]
        }
    }


# ─── 4. Explainable AI ────────────────────────────────────────────────────────
@router.get("/explainability")
def get_explainability(decision: str = "west_africa", db: Session = Depends(get_db)):
    state = db.query(ScenarioState).filter(ScenarioState.id == 1).first()
    active_scenario = state.active_scenario_id if state else None

    # Deterministic answer explaining decision logic
    if decision == "west_africa":
        question = "Why did the system prioritize routing spot cargoes via West Africa?"
        answer = (
            "West Africa route provides a secure physical shipping lane bypassing the Hormuz conflict region. "
            "Although transport freight costs increase by $1.85/bbl, the risk premium on Middle East routes has risen to $7.40/bbl."
        )
        graph = {
            "nodes": [
                {"id": "n1", "label": "Hormuz Blockage Detected"},
                {"id": "n2", "label": "Freight Cost Delta (+$1.85)"},
                {"id": "n3", "label": "Middle East Risk Premium (+$7.40)"},
                {"id": "n4", "label": "Net Benefit: +$5.55/bbl"},
                {"id": "n5", "label": "Recommended: West Africa Route"}
            ],
            "edges": [
                {"from": "n1", "to": "n2"},
                {"from": "n1", "to": "n3"},
                {"from": "n2", "to": "n4"},
                {"from": "n3", "to": "n4"},
                {"from": "n4", "to": "n5"}
            ]
        }
        evidence = "Freight surcharge: +12% vs standard, Risk reduction index: 84% safer."
        confidence = 0.92
        contributions = [
            {"factor": "Geopolitical Safety", "weight": 55},
            {"factor": "Metallurgical Compatibility", "weight": 25},
            {"factor": "Freight Premium Delta", "weight": -12},
            {"factor": "Compliance Sanction Clearance", "weight": 12}
        ]
        alternatives = [
            {"option": "West Africa Route", "cost_cr": 4200, "safety": "HIGH", "selected": True},
            {"option": "Suez Canal / Med Spot", "cost_cr": 5800, "safety": "MEDIUM", "selected": False},
            {"option": "Maintain Basrah Route", "cost_cr": 7200, "safety": "CRITICAL", "selected": False}
        ]
    else:
        question = f"Why did the system make the decision '{decision}'?"
        answer = "Decision matches standard operating procedures to maintain 60-day buffer volumes."
        graph = {"nodes": [], "edges": []}
        evidence = "Cavern levels: 72% full."
        confidence = 0.85
        contributions = [{"factor": "Buffer Safety", "weight": 80}]
        alternatives = []

    return {
        "question": question,
        "answer": answer,
        "reason_graph": graph,
        "evidence": evidence,
        "confidence": confidence,
        "factor_contributions": contributions,
        "alternatives": alternatives
    }


# ─── 5. Reports Library ───────────────────────────────────────────────────────
@router.get("/reports")
def get_reports(db: Session = Depends(get_db)):
    reports = db.query(DBReport).order_by(DBReport.timestamp.desc()).all()
    return reports

@router.post("/reports/generate")
def generate_report(db: Session = Depends(get_db)):
    report_id = f"REP-{uuid.uuid4().hex[:4].upper()}"
    title = f"Energy Resilience Assessment — {datetime.now(timezone.utc).strftime('%B %Y')}"
    new_report = DBReport(
        id=report_id,
        title=title,
        format="PDF",
        generated_by="Commander Arjun Mehta",
        size="2.8 MB",
        status="READY"
    )
    db.add(new_report)
    db.commit()
    db.refresh(new_report)

    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action=f"Generated Intelligence Report: {title}",
        module="Reports Library",
        event_type="USER",
        details={"report_id": report_id}
    )

    return new_report


# ─── 6. User Management ───────────────────────────────────────────────────────
@router.get("/users")
def get_users(db: Session = Depends(get_db)):
    users = db.query(DBUser).all()
    return users

@router.post("/users/invite")
def invite_user(request: InviteUserRequest, db: Session = Depends(get_db)):
    user_id = request.name.lower().replace(" ", "_")
    
    # Check duplicate
    existing = db.query(DBUser).filter(DBUser.id == user_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already invited.")

    new_user = DBUser(
        id=user_id,
        name=request.name,
        email=request.email,
        role=request.role,
        status="ACTIVE",
        avatar="".join([w[0] for w in request.name.split() if w])[:2].upper()
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action=f"Invited Team Member: {request.name}",
        module="User Management",
        event_type="SECURITY",
        details={"email": request.email, "role": request.role}
    )

    return new_user

@router.patch("/users/{id}")
def update_user(id: str, request: UpdateUserRequest, db: Session = Depends(get_db)):
    user = db.query(DBUser).filter(DBUser.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    if request.name is not None:
        user.name = request.name
    if request.email is not None:
        user.email = request.email
    if request.role is not None:
        user.role = request.role
    if request.status is not None:
        user.status = request.status

    db.commit()
    db.refresh(user)

    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action=f"Modified User Profile: {id}",
        module="User Management",
        event_type="SECURITY",
        details={"id": id, "new_details": request.dict(exclude_none=True)}
    )

    return user

@router.delete("/users/{id}")
def delete_user(id: str, db: Session = Depends(get_db)):
    user = db.query(DBUser).filter(DBUser.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    db.delete(user)
    db.commit()

    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action=f"Deleted User: {id}",
        module="User Management",
        event_type="SECURITY"
    )

    return {"success": True, "message": f"User {id} deleted successfully."}


# ─── 7. Data Sources ──────────────────────────────────────────────────────────
@router.get("/data-sources")
def get_data_sources(db: Session = Depends(get_db)):
    return db.query(DBDataSource).all()

@router.post("/data-sources/refresh")
def refresh_data_source(payload: Dict[str, str], db: Session = Depends(get_db)):
    source_id = payload.get("id")
    source = db.query(DBDataSource).filter(DBDataSource.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Data source not found.")

    source.last_sync_time = "Just now"
    source.records_count += 450
    db.commit()
    db.refresh(source)

    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action=f"Refreshed Telemetry Data Link: {source.name}",
        module="Data Sources",
        event_type="USER",
        details={"source_id": source_id}
    )

    return source


# ─── 8. Collaboration Rooms & Message Feed ───────────────────────────────────
@router.get("/collaboration/rooms")
def get_collab_rooms(db: Session = Depends(get_db)):
    return db.query(DBCollaborationRoom).all()

@router.get("/collaboration/rooms/{id}/messages")
def get_collab_messages(id: str, db: Session = Depends(get_db)):
    messages = db.query(DBCollaborationMessage).filter(DBCollaborationMessage.room_id == id).all()
    return messages

@router.post("/collaboration/rooms/{id}/messages")
def add_collab_message(id: str, request: AddMessageRequest, db: Session = Depends(get_db)):
    new_msg = DBCollaborationMessage(
        room_id=id,
        sender=request.sender,
        sender_role=request.sender_role,
        message=request.message,
        timestamp=datetime.now().strftime("%I:%M %p"),
        avatar=request.avatar
    )
    db.add(new_msg)
    db.commit()

    return db.query(DBCollaborationMessage).filter(DBCollaborationMessage.room_id == id).all()

@router.post("/collaboration/approvals")
def record_collab_approval(request: ApprovalRequest, db: Session = Depends(get_db)):
    approval = DBCollaborationApproval(
        motion_id=request.motion_id,
        status=request.status,
        requested_by="NEMC Board",
        approved_by=request.approved_by
    )
    db.add(approval)
    db.commit()

    create_audit_entry(
        db=db,
        user=request.approved_by,
        action=f"Crisis Approval Registered: {request.motion_id} — {request.status}",
        module="Collaboration Board",
        event_type="USER",
        details={"motion": request.motion_id}
    )

    return {"success": True, "status": request.status}


# ─── 9. User Profile Preferences ──────────────────────────────────────────────
@router.get("/profile")
def get_profile(db: Session = Depends(get_db)):
    pref = db.query(DBProfilePreference).filter(DBProfilePreference.id == 1).first()
    if not pref:
        # Fallback seeder
        pref = DBProfilePreference(id=1, user_id="arjun_mehta", theme="dark", notifications_enabled=True, high_contrast=False, refresh_interval_seconds=30)
        db.add(pref)
        db.commit()
        db.refresh(pref)

    return {
        "id": "arjun_mehta",
        "name": "Arjun Mehta",
        "role": "Commander, NEMC",
        "email": "arjun.mehta@nemc.gov.in",
        "avatar": "AM",
        "preferences": pref
    }

@router.put("/profile/preferences")
def update_preferences(request: PreferenceUpdateRequest, db: Session = Depends(get_db)):
    pref = db.query(DBProfilePreference).filter(DBProfilePreference.id == 1).first()
    if not pref:
        pref = DBProfilePreference(id=1, user_id="arjun_mehta")
        db.add(pref)

    pref.theme = request.theme
    pref.notifications_enabled = request.notifications_enabled
    pref.high_contrast = request.high_contrast
    pref.refresh_interval_seconds = request.refresh_interval_seconds
    db.commit()
    db.refresh(pref)

    return pref


# ─── 10. Help Center ──────────────────────────────────────────────────────────
@router.get("/help-center")
def get_help_center(query: Optional[str] = None):
    articles = [
        {"id": "art-1", "title": "Strategic Petroleum Reserve Drawdown Guidelines", "category": "SPR Operations", "summary": "Detailed protocol for initiating staged cavern releases during supply disruptions."},
        {"id": "art-2", "title": "Refinery Chemistry Blending Advisory Manual", "category": "Refinery Fit", "summary": "Reference charts mapping API gravity and sulfur tolerances for major coastal facilities."},
        {"id": "art-3", "title": "Audit Logs Compliance Auditing Guide", "category": "Compliance", "summary": "Procedure for exporting verified audit chains to international oversight boards."},
        {"id": "art-4", "title": "AI Copilot Command Syntax Reference", "category": "AI Copilot", "summary": "Keywords and semantic flags to customize scenario projection outputs."}
    ]

    if query:
        q = query.lower()
        articles = [a for a in articles if q in a["title"].lower() or q in a["summary"].lower() or q in a["category"].lower()]

    return articles


# ─── 11. General System Settings ──────────────────────────────────────────────
@router.get("/settings")
def get_general_settings(db: Session = Depends(get_db)):
    # Serve deterministic settings state
    return {
        "api_endpoint": "http://localhost:8000/api",
        "auto_refresh": True,
        "active_security_profile": "Standard NATO-Level AES256",
        "alert_emails": "alerts@nemc.gov.in",
        "engines": {
            "scenario": "ACTIVE",
            "risk": "ACTIVE",
            "compliance": "ACTIVE",
            "redteam": "ACTIVE"
        }
    }

@router.put("/settings")
def update_general_settings(request: GeneralSettingsRequest, db: Session = Depends(get_db)):
    create_audit_entry(
        db=db,
        user="Commander Arjun Mehta",
        action="Updated Platform General Settings",
        module="Settings Workspace",
        event_type="USER",
        details=request.dict(exclude_none=True)
    )

    return {
        "success": True,
        "updated_settings": request.dict(exclude_none=True),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
