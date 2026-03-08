"""
Surveillance router — district breakdown, active alerts, trends
"""
from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/locations")
async def get_locations(request: Request):
    db = request.app.state.db
    rows = await db.fetch(
        "SELECT DISTINCT state, district FROM surveillance_data ORDER BY state, district"
    )
    # Group by state for frontend convenience
    hierarchy = {}
    for r in rows:
        s = r['state']
        d = r['district']
        if s not in hierarchy: hierarchy[s] = []
        hierarchy[s].append(d)
    return {"states": hierarchy}


@router.get("/stats")
async def location_stats(request: Request, state: str = None, district: str = None):
    db = request.app.state.db
    query = "SELECT disease, SUM(case_count) AS total FROM surveillance_data WHERE 1=1"
    args = []
    
    if state:
        args.append(state)
        query += f" AND state = ${len(args)}"
    if district:
        args.append(district)
        query += f" AND district = ${len(args)}"
        
    query += " GROUP BY disease ORDER BY total DESC"
    rows = await db.fetch(query, *args)
    return {"diseases": [dict(r) for r in rows], "state": state, "district": district}


@router.get("/district/{district}")
async def district_breakdown(request: Request, district: str):
    db = request.app.state.db
    rows = await db.fetch(
        """SELECT disease, SUM(case_count) AS total
           FROM surveillance_data
           WHERE district=$1
           GROUP BY disease
           ORDER BY total DESC""",
        district,
    )
    return {"district": district, "diseases": [dict(r) for r in rows]}


@router.get("/alerts")
async def active_alerts(request: Request):
    db = request.app.state.db
    rows = await db.fetch(
        """SELECT id, district, state, disease, case_count, threshold, confidence, status, created_at
           FROM outbreak_alerts
           WHERE status = 'active'
           ORDER BY case_count DESC""",
    )
    return {"alerts": [dict(r) for r in rows]}


@router.get("/trends")
async def trends(request: Request, days: int = 30, state: str = None, district: str = None):
    db = request.app.state.db
    query = """SELECT date, disease, SUM(case_count) AS count
               FROM surveillance_data
               WHERE date >= CURRENT_DATE - ($1 || ' days')::INTERVAL"""
    args = [str(days)]
    
    if state:
        args.append(state)
        query += f" AND state = ${len(args)}"
    if district:
        args.append(district)
        query += f" AND district = ${len(args)}"
        
    query += " GROUP BY date, disease ORDER BY date ASC"
    rows = await db.fetch(query, *args)
    return {"days": days, "data": [dict(r) for r in rows]}
