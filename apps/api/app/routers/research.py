from fastapi import APIRouter

from app.core.errors import not_found
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.schemas import ToolConnect, ToolKeyOut, ToolOut
from app.services.research import tools as service
from app.services.research.tools import TOOLS

router = APIRouter(prefix="/research", tags=["research"])


@router.get("/tools")
async def list_tools(user: CurrentUser, db: Db) -> list[ToolOut]:
    keys = {row.tool: ToolKeyOut.model_validate(row) for row in await service.list_tools(db, user.id)}
    return [
        ToolOut(id=tool.id, name=tool.name, about=tool.about, keys_url=tool.keys_url, key=keys.get(tool.id))
        for tool in TOOLS.values()
    ]


@router.post("/tools")
async def connect_tool(data: ToolConnect, user: CurrentUser, db: Db) -> ToolKeyOut:
    if data.tool not in TOOLS:
        raise not_found("This tool")
    await enforce_limit("ai-test", str(user.id), limit=10, window_seconds=3600)
    return ToolKeyOut.model_validate(await service.connect_tool(db, user.id, TOOLS[data.tool], data.key))


@router.post("/tools/{tool}/test")
async def test_tool(tool: str, user: CurrentUser, db: Db) -> ToolKeyOut:
    await enforce_limit("ai-test", str(user.id), limit=10, window_seconds=3600)
    return ToolKeyOut.model_validate(await service.recheck_tool(db, user.id, tool))


@router.delete("/tools/{tool}", status_code=204)
async def remove_tool(tool: str, user: CurrentUser, db: Db) -> None:
    await db.delete(await service.get_tool(db, user.id, tool))
    await db.commit()
