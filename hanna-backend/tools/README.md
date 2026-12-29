# Hanna MCP Tools

Model Context Protocol (MCP) servers that give Agent Hanna access to creative production tools.

## Architecture

```
┌─────────────────────────────────────────────┐
│           Hermes Agent (Hanna)              │
│         (vendors/hermes-agent)              │
└─────────────┬───────────────────────────────┘
              │ JSON-RPC 2.0 (stdio)
              ▼
┌─────────────────────────────────────────────┐
│              MCP Servers                     │
├──────────────┬──────────────┬───────────────┤
│ openmontage  │ manga-creator│   blender     │
│ (video prod) │ (RTL manga)  │ (3D/avatars)  │
├──────────────┼──────────────┼───────────────┤
│ char-creator │   browser    │   supabase    │
│ (CC4/Reallu) │ (CDP autom.) │ (database)    │
└──────────────┴──────────────┴───────────────┘
```

## Servers

| Server | Port | Tools | Description |
|--------|------|-------|-------------|
| openmontage-mcp | stdio | 8 | Private local video planning, validated W8 route and actual silent still-to-motion proof; external render HOLD |
| manga-creator-mcp | stdio | 6 | Private artist-owned RTL page assembly and actual PDF/CBZ exports |
| blender-mcp | stdio | 5 | Anime avatars, Kupuri shaders, 3D rendering |
| character-creator-mcp | stdio | 5 | Reallusion CC4 template management |
| browser-mcp | stdio | 6 | Chrome DevTools Protocol automation |
| supabase-mcp | stdio | - | Database operations (external package) |

## Running

Each server is launched by Hermes Agent via stdio transport:

```bash
# Example: run openmontage server
python tools/openmontage-mcp/server.py

# Example: run manga server
python tools/manga-creator-mcp/server.py
```

## Protocol

All servers implement MCP (Model Context Protocol) version `2024-11-05`:
- Transport: stdio (stdin/stdout)
- Format: JSON-RPC 2.0
- Methods: `initialize`, `tools/list`, `tools/call`

## Private local studio proof

Read [Hana video production](../skills/hana-video-production/SKILL.md) and [Hana manga](../skills/hana-comimi-manga-reader/SKILL.md). Configure owner-selected `HANA_VIDEO_WORKSPACE` and `HANA_MANGA_WORKSPACE` locally. Use approved assets only; no API keys are needed for these local tools. Install each tool's requirements only in an approved isolated environment, with local Node/FFmpeg/ffprobe available for the production tool. Existing remote/paid providers remain HOLD. Test with `python -m unittest -v test_production` or `python -m unittest -v test_local_manga` in the corresponding directory. No auto-render on startup.

## Configuration

Server connections are registered in `../.mcp.json`. Environment variables are documented in `../../.env.example`.

## Persona

The `hermes-config/persona.yaml` file configures Hermes Agent to act as Hanna (花), including personality, guardrails, memory settings, and youth protection rules.

