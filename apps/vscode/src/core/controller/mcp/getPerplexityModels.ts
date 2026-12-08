import type { McpServer } from "@/shared/mcp"
import type { EmptyRequest } from "@/shared/proto/cline/common"
import { PerplexityModelOption, PerplexityModelsResponse } from "@/shared/proto/cline/mcp"
import { Controller } from ".."

function findConnectedPerplexityServer(servers: McpServer[]): McpServer | undefined {
	const enabled = servers.filter((s) => !s.disabled && s.status === "connected")
	const byName = enabled.find((s) => /perplexity/i.test(s.name))
	if (byName) return byName
	return enabled.find((s) => s.tools?.some((t) => /perplexity/i.test(t.name)))
}

function parsePerplexityModelsMarkdown(text: string): Array<{ id: string; label: string }> {
	const results: Array<{ id: string; label: string }> = []
	const seen = new Set<string>()
	const tierMatch = text.match(/\*\*Account tier:\*\*\s*(\S+)/i)
	const accountTier = tierMatch ? tierMatch[1].trim().toLowerCase() : ""
	const lines = text.split(/\r?\n/)
	let currentSection = ""

	for (const line of lines) {
		const sectionMatch = line.match(/^##\s+(.+)$/)
		if (sectionMatch) {
			currentSection = sectionMatch[1].trim().toLowerCase()
			continue
		}

		// Stop at Default Models / Rate Limits sections
		if (currentSection === "default models" || currentSection === "rate limits") {
			continue
		}
		// Skip ASI / Computer / Browser-agent sections — they don't run as standard perplexity_ask chat models
		if (/asi|computer|browser/i.test(currentSection)) {
			continue
		}

		// Matches lines like: - **Claude 4.6 Sonnet** [PRO]: `claude46sonnet`, `claude46sonnetthinking`
		const labelMatch = line.match(/^\s*-\s+\*\*([^*]+)\*\*([^:]*):\s*(.+)$/)
		if (!labelMatch) continue

		const baseLabel = labelMatch[1].trim()
		const badges = labelMatch[2] || ""
		const isMaxOnly = /\[MAX\]/i.test(badges)
		if (isMaxOnly && accountTier && accountTier !== "max") {
			// Skip Max-only models on non-Max accounts so Perplexity doesn't silently fall back
			continue
		}

		const idsPart = labelMatch[3]
		const idMatches = [...idsPart.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean)

		for (const id of idMatches) {
			if (seen.has(id)) continue
			if (/^(pplx_asi|comet_browser_agent)/i.test(id)) continue
			seen.add(id)
			const isThinking = /thinking/i.test(id) && !/thinking/i.test(baseLabel)
			const thinkingSuffix = idMatches.length > 1 && isThinking ? " (Thinking)" : ""
			const maxBadge = isMaxOnly ? " [MAX]" : ""
			const label = `${baseLabel}${thinkingSuffix}${maxBadge}`
			results.push({ id, label })
		}
	}

	return results
}

/**
 * Fetches live Perplexity models from the connected Perplexity MCP server's `perplexity_models` tool.
 */
export async function getPerplexityModels(controller: Controller, _request: EmptyRequest): Promise<PerplexityModelsResponse> {
	const servers = controller.mcpHub?.getServers() ?? []
	const server = findConnectedPerplexityServer(servers)
	if (!server) {
		return PerplexityModelsResponse.create({ models: [] })
	}

	const modelsTool = server.tools?.find((t) => t.name === "perplexity_models")
	if (!modelsTool) {
		return PerplexityModelsResponse.create({ models: [] })
	}

	try {
		const result = await controller.mcpHub.callTool(server.name, modelsTool.name, {}, "perplexity-models")
		const text = (result.content ?? [])
			.map((block) => (block.type === "text" ? block.text : ""))
			.filter(Boolean)
			.join("\n")

		const parsed = parsePerplexityModelsMarkdown(text)
		return PerplexityModelsResponse.create({
			models: parsed.map((m) => PerplexityModelOption.create(m)),
		})
	} catch {
		return PerplexityModelsResponse.create({ models: [] })
	}
}
