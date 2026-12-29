#!/usr/bin/env python3
"""OpenMontage MCP Server — Video production via OpenMontage pipeline.

Exposes OpenMontage capabilities as MCP tools:
  - list_pipelines: List available video production pipelines
  - create_project: Initialize a new video project
  - add_scene: Add a scene to a project timeline
  - render_video: Render the final video output
  - get_project_status: Check render/project status

Follows MCP stdio transport protocol (JSON-RPC 2.0 over stdin/stdout).
"""

import json
import os
import sys
import uuid
from pathlib import Path
from production import inspect_production_route, validate_anime_plan, render_motion_comic

# Add openmontage vendor to path
VENDORS_DIR = Path(__file__).resolve().parent.parent.parent.parent / "vendors"
OPENMONTAGE_DIR = VENDORS_DIR / "openmontage"
if OPENMONTAGE_DIR.exists():
    sys.path.insert(0, str(OPENMONTAGE_DIR))

SERVER_NAME = "openmontage-mcp"
SERVER_VERSION = "0.2.0"

# In-memory project store
_projects: dict[str, dict] = {}


def _list_pipelines() -> dict:
    """List available OpenMontage pipelines."""
    try:
        from lib.pipeline_loader import list_pipelines
        names = list_pipelines()
        return {"pipelines": names}
    except Exception as e:
        return {"pipelines": [], "note": f"Pipeline scan unavailable: {e}"}


def _create_project(name: str, pipeline: str = "default",
                    resolution: str = "1920x1080", fps: int = 30) -> dict:
    """Initialize a new video project."""
    project_id = str(uuid.uuid4())[:8]
    _projects[project_id] = {
        "id": project_id,
        "name": name,
        "pipeline": pipeline,
        "resolution": resolution,
        "fps": fps,
        "scenes": [],
        "status": "created",
    }
    return {"project_id": project_id, "status": "created", "name": name}


def _add_scene(project_id: str, description: str,
               duration_seconds: float = 5.0,
               style: str = "anime") -> dict:
    """Add a scene to a project timeline."""
    if project_id not in _projects:
        return {"error": f"Project {project_id} not found"}

    scene_id = str(uuid.uuid4())[:8]
    scene = {
        "id": scene_id,
        "description": description,
        "duration": duration_seconds,
        "style": style,
    }
    _projects[project_id]["scenes"].append(scene)
    return {
        "scene_id": scene_id,
        "project_id": project_id,
        "total_scenes": len(_projects[project_id]["scenes"]),
    }


def _render_video(project_id: str, output_path: str = "output/render.mp4",
                  codec: str = "libx264") -> dict:
    """Render the final video for a project."""
    if project_id not in _projects:
        return {"error": f"Project {project_id} not found"}

    project = _projects[project_id]
    if not project["scenes"]:
        return {"error": "No scenes in project. Add scenes first."}

    # The legacy adapter previously returned a filename without generating a file.
    # Keep planning available, but refuse unverified external render execution.
    project["status"] = "hold"
    return {"status": "HOLD", "error": "Existing OpenMontage runtime is unverified. Use render_motion_comic with approved local stills for a bounded actual proof; no provider was called."}


def _get_project_status(project_id: str) -> dict:
    """Get current status of a project."""
    if project_id not in _projects:
        return {"error": f"Project {project_id} not found"}
    p = _projects[project_id]
    return {
        "id": p["id"],
        "name": p["name"],
        "status": p["status"],
        "scene_count": len(p["scenes"]),
        "pipeline": p["pipeline"],
    }


# --- MCP Protocol ---

TOOLS = [
    {"name": "inspect_production_route", "description": "Resolve one Hana/Vibe production workflow; planning only.",
     "inputSchema": {"type": "object", "properties": {
         "route": {"type":"string","enum":["anime-short","motion-comic","storyboard","world","finishing","shorts","motion-graphics"]},
         "stage": {"type":"string","enum":["board","look","motion","finish","proof"]}
     }, "required":["route","stage"]}},
    {"name": "validate_anime_plan", "description": "Run exact pinned Vibe local plan validator; never renders.",
     "inputSchema": {"type": "object", "properties": {"plan":{"type":"object"}}, "required":["plan"]}},
    {"name": "render_motion_comic", "description": "Create silent private MP4 from approved still images. Actual artifact and decode proof; no generated character motion or external calls.",
     "inputSchema": {"type": "object", "properties": {
         "shots":{"type":"array","maxItems":6,"items":{"type":"object","properties":{
           "art_file":{"type":"string","description":"PNG/JPEG/WebP relative to creator's private inbox"},
           "seconds":{"type":"integer","minimum":1,"maximum":8},
           "camera":{"type":"string","enum":["hold","push-in"]},
           "rights_confirmed":{"type":"boolean"}
         },"required":["art_file","seconds","rights_confirmed"]}},
         "width":{"type":"integer","default":1280},"height":{"type":"integer","default":720},
         "fps":{"type":"integer","default":24}
     },"required":["shots"]}},

    {
        "name": "list_pipelines",
        "description": "List available OpenMontage video production pipelines",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "create_project",
        "description": "Initialize a new video project with name, pipeline, resolution, and fps",
        "inputSchema": {
            "type": "object",
            "properties": {
                "name": {"type": "string", "description": "Project name"},
                "pipeline": {"type": "string", "default": "default"},
                "resolution": {"type": "string", "default": "1920x1080"},
                "fps": {"type": "integer", "default": 30},
            },
            "required": ["name"],
        },
    },
    {
        "name": "add_scene",
        "description": "Add a scene to a project timeline",
        "inputSchema": {
            "type": "object",
            "properties": {
                "project_id": {"type": "string"},
                "description": {"type": "string", "description": "Scene description / prompt"},
                "duration_seconds": {"type": "number", "default": 5.0},
                "style": {"type": "string", "default": "anime"},
            },
            "required": ["project_id", "description"],
        },
    },
    {
        "name": "render_video",
        "description": "Render the final video for a project",
        "inputSchema": {
            "type": "object",
            "properties": {
                "project_id": {"type": "string"},
                "output_path": {"type": "string", "default": "output/render.mp4"},
                "codec": {"type": "string", "default": "libx264"},
            },
            "required": ["project_id"],
        },
    },
    {
        "name": "get_project_status",
        "description": "Get current status of a video project",
        "inputSchema": {
            "type": "object",
            "properties": {
                "project_id": {"type": "string"},
            },
            "required": ["project_id"],
        },
    },
]

TOOL_HANDLERS = {
    "inspect_production_route": lambda args: inspect_production_route(args["route"],args["stage"]),
    "validate_anime_plan": lambda args: validate_anime_plan(args["plan"]),
    "render_motion_comic": lambda args: render_motion_comic(args["shots"],args.get("width",1280),args.get("height",720),args.get("fps",24)),

    "list_pipelines": lambda args: _list_pipelines(),
    "create_project": lambda args: _create_project(
        name=args["name"],
        pipeline=args.get("pipeline", "default"),
        resolution=args.get("resolution", "1920x1080"),
        fps=args.get("fps", 30),
    ),
    "add_scene": lambda args: _add_scene(
        project_id=args["project_id"],
        description=args["description"],
        duration_seconds=args.get("duration_seconds", 5.0),
        style=args.get("style", "anime"),
    ),
    "render_video": lambda args: _render_video(
        project_id=args["project_id"],
        output_path=args.get("output_path", "output/render.mp4"),
        codec=args.get("codec", "libx264"),
    ),
    "get_project_status": lambda args: _get_project_status(
        project_id=args["project_id"],
    ),
}


def handle_request(request: dict) -> dict:
    """Handle a JSON-RPC 2.0 request."""
    method = request.get("method", "")
    req_id = request.get("id")
    params = request.get("params", {})

    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
            },
        }

    if method == "notifications/initialized":
        return None  # No response for notifications

    if method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {"tools": TOOLS},
        }

    if method == "tools/call":
        tool_name = params.get("name", "")
        arguments = params.get("arguments", {})
        handler = TOOL_HANDLERS.get(tool_name)
        if not handler:
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": f"Unknown tool: {tool_name}"}],
                    "isError": True,
                },
            }
        try:
            result = handler(arguments)
        except Exception as exc:
            return {"jsonrpc":"2.0","id":req_id,"result":{"content":[{"type":"text","text":str(exc)}],"isError":True}}
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "content": [{"type": "text", "text": json.dumps(result, indent=2)}],
                "isError": bool(result.get("error")) or result.get("status") == "INVALID",
            },
        }

    return {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }


def main():
    """MCP stdio transport loop."""
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            request = json.loads(line)
        except json.JSONDecodeError:
            continue

        response = handle_request(request)
        if response is not None:
            sys.stdout.write(json.dumps(response) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()

