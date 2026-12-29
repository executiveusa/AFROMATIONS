#!/usr/bin/env python3
"""Manga Creator MCP Server — Right-to-left Japanese manga page generation.

Japanese manga defaults to right-to-left (右から左); left-to-right is available
for Western comics. Local assembly uses actual authorized artwork and returns
verified file hashes. No model, billing, network or publishing calls.

Tools:
  - create_manga: Start a new manga project
  - add_page: Add a page with panel layout
  - add_panel: Add art + dialogue to a specific panel
  - add_text_bubble: Place text bubble on a panel
  - render_page: Render a single page as image
  - export_manga: Export full manga as PDF
"""

import json
import sys

SERVER_NAME = "manga-creator-mcp"
SERVER_VERSION = "0.2.0"

from local_manga import (
    create_manga as _create_manga,
    add_page as _add_page,
    add_panel as _add_panel,
    add_text_bubble as _add_text_bubble,
    render_page as _render_page,
    export_manga as _export_manga,
)

# --- MCP Protocol ---

TOOLS = [
    {
        "name": "create_manga",
        "description": "Start a new manga project. Default: right-to-left Japanese reading order.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Manga title"},
                "author": {"type": "string", "default": "AFROMATIONS Studios"},
                "reading_direction": {"type": "string", "enum": ["rtl", "ltr"], "default": "rtl"},
                "page_size": {"type": "string", "enum": ["B5", "A4", "US-comic"], "default": "B5"},
            },
            "required": ["title"],
        },
    },
    {
        "name": "add_page",
        "description": "Add a page with a panel layout. Layouts: single, two-horizontal, two-vertical, three-strip, four-grid, six-grid",
        "inputSchema": {
            "type": "object",
            "properties": {
                "manga_id": {"type": "string"},
                "layout": {"type": "string", "default": "four-grid"},
                "bleed": {"type": "boolean", "default": True},
            },
            "required": ["manga_id"],
        },
    },
    {
        "name": "add_panel",
        "description": "Add art prompt and dialogue to a specific panel. Panel index follows RTL reading order.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "manga_id": {"type": "string"},
                "page_id": {"type": "string"},
                "panel_index": {"type": "integer", "description": "0-based, RTL order"},
                "art_prompt": {"type": "string", "description": "Optional planning prompt only; does not generate art", "default": ""},
                "art_file": {"type": "string", "description": "Artist-owned PNG/JPEG/WebP relative to private workspace inbox"},
                "rights_confirmed": {"type": "boolean", "default": False, "description": "Artist confirms rights for this artwork"},
                "fit": {"type": "string", "enum": ["contain", "cover"], "default": "contain", "description": "Contain preserves the entire image; cover crops a derivative only"},
                "dialogue": {"type": "string", "default": ""},
                "sfx": {"type": "string", "default": "", "description": "Sound effect text (e.g. ドカーン)"},
                "emotion": {"type": "string", "default": "neutral"},
            },
            "required": ["manga_id", "page_id", "panel_index"],
        },
    },
    {
        "name": "add_text_bubble",
        "description": "Place a text bubble on a panel. Japanese text uses vertical direction.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "manga_id": {"type": "string"},
                "page_id": {"type": "string"},
                "panel_index": {"type": "integer"},
                "text": {"type": "string"},
                "bubble_type": {"type": "string", "enum": ["speech", "thought", "narration", "sfx", "whisper", "shout"], "default": "speech"},
                "position": {"type": "string", "default": "top-right"},
                "language": {"type": "string", "enum": ["ja", "en", "es"], "default": "ja"},
            },
            "required": ["manga_id", "page_id", "panel_index", "text"],
        },
    },
    {
        "name": "render_page",
        "description": "Render a single manga page as an image (PNG/JPEG)",
        "inputSchema": {
            "type": "object",
            "properties": {
                "manga_id": {"type": "string"},
                "page_id": {"type": "string"},
                "output_format": {"type": "string", "enum": ["png", "jpeg"], "default": "png"},
                "dpi": {"type": "integer", "default": 300},
            },
            "required": ["manga_id", "page_id"],
        },
    },
    {
        "name": "export_manga",
        "description": "Export full manga as PDF. Pages ordered for right-to-left reading with right-side binding.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "manga_id": {"type": "string"},
                "output_format": {"type": "string", "enum": ["pdf", "cbz"], "default": "pdf"},
            },
            "required": ["manga_id"],
        },
    },
]

TOOL_HANDLERS = {
    "create_manga": lambda args: _create_manga(
        title=args["title"],
        author=args.get("author", "AFROMATIONS Studios"),
        reading_direction=args.get("reading_direction", "rtl"),
        page_size=args.get("page_size", "B5"),
    ),
    "add_page": lambda args: _add_page(
        manga_id=args["manga_id"],
        layout=args.get("layout", "four-grid"),
        bleed=args.get("bleed", True),
    ),
    "add_panel": lambda args: _add_panel(
        manga_id=args["manga_id"],
        page_id=args["page_id"],
        panel_index=args["panel_index"],
        art_prompt=args.get("art_prompt", ""),
        art_file=args.get("art_file"),
        rights_confirmed=args.get("rights_confirmed", False),
        fit=args.get("fit", "contain"),
        dialogue=args.get("dialogue", ""),
        sfx=args.get("sfx", ""),
        emotion=args.get("emotion", "neutral"),
    ),
    "add_text_bubble": lambda args: _add_text_bubble(
        manga_id=args["manga_id"],
        page_id=args["page_id"],
        panel_index=args["panel_index"],
        text=args["text"],
        bubble_type=args.get("bubble_type", "speech"),
        position=args.get("position", "top-right"),
        language=args.get("language", "ja"),
    ),
    "render_page": lambda args: _render_page(
        manga_id=args["manga_id"],
        page_id=args["page_id"],
        output_format=args.get("output_format", "png"),
        dpi=args.get("dpi", 300),
    ),
    "export_manga": lambda args: _export_manga(
        manga_id=args["manga_id"],
        output_format=args.get("output_format", "pdf"),
    ),
}


def handle_request(request: dict) -> dict | None:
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
        return None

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
            return {"jsonrpc": "2.0", "id": req_id, "result": {"content": [{"type": "text", "text": str(exc)}], "isError": True}}
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "content": [{"type": "text", "text": json.dumps(result, indent=2)}],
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

