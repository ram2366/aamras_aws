"""
Knowledge router — treatment lookup and search
"""
from fastapi import APIRouter, Request
from services.knowledge_base import KnowledgeBase

router = APIRouter()


@router.get("/{disease}")
async def get_knowledge(request: Request, disease: str):
    kb = KnowledgeBase(request.app.state.redis)
    treatment = await kb.get_treatment(disease)
    return {"disease": disease, "protocol": treatment}


@router.get("")
async def search_knowledge(request: Request, q: str = ""):
    kb = KnowledgeBase(request.app.state.redis)
    treatment = await kb.get_treatment(q)
    return {"query": q, "protocol": treatment}
