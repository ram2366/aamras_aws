"""
Cases router — ASHA worker case history + dashboard stats
"""
from fastapi import APIRouter, HTTPException, Request
from typing import Optional

router = APIRouter()


# ── GET /api/cases ────────────────────────────────────────────────────────────
@router.get("")
async def list_cases(
    request: Request,
    limit: int = 20,
    offset: int = 0,
    disease: Optional[str] = None,
    risk_level: Optional[str] = None,
):
    """All cases for the logged-in ASHA worker, newest first."""
    db = request.app.state.db
    asha_id = request.state.user_id

    filters = ["a.asha_id = $1"]
    params  = [asha_id]
    i = 2

    if disease:
        filters.append(f"p.disease ILIKE ${i}")
        params.append(f"%{disease}%")
        i += 1
    if risk_level:
        filters.append(f"p.risk_level = ${i}")
        params.append(risk_level.upper())
        i += 1

    where = " AND ".join(filters)

    rows = await db.fetch(
        f"""
        SELECT
            a.id,
            a.created_at,
            a.language,
            a.symptoms,
            pat.age         AS patient_age,
            pat.gender      AS patient_gender,
            pat.district,
            pat.state,
            p.disease,
            p.confidence,
            p.risk_level,
            p.treatment_plan,
            p.top_3_diseases
        FROM assessments a
        JOIN patients    pat ON pat.id = a.patient_id
        LEFT JOIN predictions p ON p.assessment_id = a.id
        WHERE {where}
        ORDER BY a.created_at DESC
        LIMIT ${i} OFFSET ${i+1}
        """,
        *params, limit, offset,
    )

    total = await db.fetchval(
        f"SELECT COUNT(*) FROM assessments a LEFT JOIN predictions p ON p.assessment_id=a.id WHERE {where}",
        *params,
    )

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "cases": [dict(r) for r in rows],
    }


# ── GET /api/cases/stats ──────────────────────────────────────────────────────
@router.get("/stats")
async def case_stats(request: Request):
    """
    Dashboard stats for the logged-in ASHA worker.
    Useful for hackathon demo — shows impact at a glance.
    """
    db = request.app.state.db
    asha_id = request.state.user_id

    stats = await db.fetchrow(
        """
        SELECT
            COUNT(*)                                            AS total_cases,
            COUNT(*) FILTER (WHERE p.risk_level = 'HIGH')      AS high_risk,
            COUNT(*) FILTER (WHERE p.risk_level = 'MEDIUM')    AS medium_risk,
            COUNT(*) FILTER (WHERE p.risk_level = 'ROUTINE')   AS routine,
            COUNT(*) FILTER (WHERE a.created_at >= NOW() - INTERVAL '7 days') AS last_7_days,
            COUNT(DISTINCT pat.district)                        AS districts_covered
        FROM assessments a
        JOIN patients pat    ON pat.id = a.patient_id
        LEFT JOIN predictions p ON p.assessment_id = a.id
        WHERE a.asha_id = $1
        """,
        asha_id,
    )

    top_diseases = await db.fetch(
        """
        SELECT p.disease, COUNT(*) AS count
        FROM assessments a
        JOIN predictions p ON p.assessment_id = a.id
        WHERE a.asha_id = $1
        GROUP BY p.disease
        ORDER BY count DESC
        LIMIT 5
        """,
        asha_id,
    )

    return {
        **dict(stats),
        "top_diseases": [dict(r) for r in top_diseases],
    }


# ── GET /api/cases/outbreaks ──────────────────────────────────────────────────
@router.get("/outbreaks")
async def active_outbreaks(request: Request):
    """
    Active outbreak alerts — killer hackathon feature showing
    real-time disease surveillance across districts.
    """
    db = request.app.state.db

    alerts = await db.fetch(
        """
        SELECT district, state, disease, case_count, threshold, confidence, created_at
        FROM outbreak_alerts
        ORDER BY created_at DESC
        LIMIT 20
        """
    )
    return {"outbreaks": [dict(r) for r in alerts]}


# ── GET /api/cases/{id} ───────────────────────────────────────────────────────
@router.get("/{case_id}")
async def get_case(request: Request, case_id: str):
    """Full detail for a single assessment."""
    db = request.app.state.db
    asha_id = request.state.user_id

    row = await db.fetchrow(
        """
        SELECT
            a.id, a.created_at, a.language, a.symptoms,
            pat.age, pat.gender, pat.district, pat.state,
            p.disease, p.confidence, p.risk_level,
            p.treatment_plan, p.top_3_diseases
        FROM assessments a
        JOIN patients pat ON pat.id = a.patient_id
        LEFT JOIN predictions p ON p.assessment_id = a.id
        WHERE a.id = $1 AND a.asha_id = $2
        """,
        case_id, asha_id,
    )
    if not row:
        raise HTTPException(404, "Case not found")
    return dict(row)
