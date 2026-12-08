# Continuum

An independent, unofficial fork of [Cline](https://github.com/cline/cline) tailored for side-by-side use in VS Code, local LLM workflows, and direct Perplexity MCP integration.

> **Disclaimer:** Continuum is an independent fork maintained by [GamerFrom93](https://github.com/GamerFrom93/continuum) and is **not associated with, endorsed by, or affiliated with Cline or Cline Bot Inc.**

---

## Upstream Project

- **Original Repository:** [https://github.com/cline/cline](https://github.com/cline/cline) (branched from `v4.1.28`)
- **License:** [Apache License 2.0](./LICENSE)

---

## Modifications from Upstream Cline

In accordance with Section 4 of the Apache License 2.0, the following changes have been made in this fork:

1. **Side-by-Side Extension Identity (`apps/vscode/package.json`):**
   - Rebranded extension `name` (`continuum`), `displayName` (`Continuum`), `publisher` (`GamerFrom93`), Activity Bar container (`continuum-ActivityBar`), view ID (`continuum.SidebarProvider`), and `continuum.*` command/keybinding/menu registrations so Continuum can run alongside Cline without collisions.
2. **Isolated Storage & Chat History (`apps/vscode/src/extension.ts`, `storage-context.ts`, `disk.ts`):**
   - Redirected Continuum's home/data directory to `~/.continuum` (overridable via `CONTINUUM_DIR`) so chat history, tasks, settings, and secrets remain separate from Cline's `~/.cline`.
3. **Saved Local Model Profiles & Optional Nickname (`apps/vscode/proto/cline/models.proto`, `src/core/controller/models/`, `webview-ui`):**
   - Added saved profiles for OpenAI-compatible local servers (Base URL/port, encrypted API key in VS Code `SecretStorage`, Model ID, and optional **Model Nickname** that falls back to Model ID when left blank).
4. **Direct Perplexity MCP Mode (`apps/vscode/src/core/controller/mcp/callPerplexityMcp.ts`, `webview-ui`):**
   - Added a third **Perplexity** mode dial alongside Plan and Act to call a connected Perplexity MCP server directly without an intermediary LLM.
5. **ClinePass Removal (`webview-ui`):**
   - Removed ClinePass subscription prompts, banners, onboarding options, and provider entries.

---

## Optional Companion Extensions

- **Perplexity MCP (`Nskha.perplexity-vscode`)** — [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Nskha.perplexity-vscode) — is **optional** for Continuum's Plan/Act coding modes, **but required** to use the **Perplexity** 3rd mode dial.
- Each user signs in with their own Perplexity account (`Perplexity: Login`) and enables the Perplexity MCP server in Continuum's MCP Servers tab.

## Building from Source

```powershell
bun install
bun run build:sdk
cd apps/vscode
bunx @vscode/vsce package --no-dependencies
```
