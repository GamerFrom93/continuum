# Continuum

An independent, unofficial fork of [Cline](https://github.com/cline/cline) tailored for side-by-side use in VS Code, local LLM workflows, and direct Perplexity MCP integration.

> **Disclaimer:** Continuum is an independent fork and is **not associated with, endorsed by, or affiliated with Cline or Cline Bot Inc.**

## Upstream Project

- **Original Repository:** [https://github.com/cline/cline](https://github.com/cline/cline) (branched from `v4.1.28`)
- **Fork Repository:** [https://github.com/GamerFrom93/continuum](https://github.com/GamerFrom93/continuum)
- **License:** Apache License 2.0

## Key Differences from Upstream Cline

- **Side-by-side ready:** Uses its own extension ID (`GamerFrom93.continuum`), views, commands, and isolated `~/.continuum` storage/chat history.
- **Saved Local Model Profiles & Nicknames:** Save and switch between local OpenAI-compatible endpoints (e.g., different ports/keys/models) with an optional display nickname.
- **Direct Perplexity MCP Mode:** Third mode dial alongside Plan and Act for querying a connected Perplexity MCP server directly without an intermediary LLM.
- **ClinePass removed:** Subscription prompts and ClinePass provider entries have been removed.

## Optional Companion Extensions

- **Perplexity MCP (`Nskha.perplexity-vscode`)** — [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=Nskha.perplexity-vscode) — is **optional** for Continuum's Plan/Act coding modes, **but required** to use the **Perplexity** 3rd mode dial.
- Each user signs in with their own Perplexity account (`Perplexity: Login`) and enables the Perplexity MCP server in Continuum's MCP Servers tab.
