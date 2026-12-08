import { ulid } from "ulid"
import type { McpServer, McpTool } from "@/shared/mcp"
import { CallPerplexityMcpRequest, CallPerplexityMcpResponse } from "@/shared/proto/cline/mcp"
import { Controller } from ".."

const PREFERRED_TOOL_NAMES = ["perplexity_ask", "perplexity_search", "perplexity_research", "perplexity_reason", "ask", "search"]

function findPerplexityServer(servers: McpServer[], requestedServerName?: string): McpServer | undefined {
	if (requestedServerName) {
		return servers.find((s) => s.name === requestedServerName)
	}
	const enabled = servers.filter((s) => !s.disabled && s.status === "connected")
	const byName = enabled.find((s) => /perplexity/i.test(s.name))
	if (byName) {
		return byName
	}
	return enabled.find((s) => s.tools?.some((t) => /perplexity/i.test(t.name)))
}

function selectPerplexityTool(server: McpServer, requestedToolName?: string): McpTool | undefined {
	const tools = server.tools ?? []
	if (requestedToolName) {
		return tools.find((t) => t.name === requestedToolName)
	}
	for (const preferred of PREFERRED_TOOL_NAMES) {
		const match = tools.find((t) => t.name.toLowerCase() === preferred)
		if (match) {
			return match
		}
	}
	return tools[0]
}

function buildToolArguments(tool: McpTool, query: string): Record<string, unknown> {
	if (tool.inputSchema) {
		try {
			const schema = typeof tool.inputSchema === "string" ? JSON.parse(tool.inputSchema) : tool.inputSchema
			const properties = schema?.properties as Record<string, { type?: string }> | undefined
			if (properties) {
				if ("messages" in properties) {
					return { messages: [{ role: "user", content: query }] }
				}
				for (const key of ["query", "prompt", "question", "input", "search_query", "text"]) {
					if (key in properties) {
						return { [key]: query }
					}
				}
				const required = Array.isArray(schema?.required) ? schema.required : []
				if (required.length > 0 && typeof required[0] === "string") {
					return { [required[0]]: query }
				}
			}
		} catch {
			// Fall back to default query payload if schema cannot be parsed
		}
	}
	return { query }
}

/**
 * Calls a connected Perplexity MCP server directly without an in-between LLM model.
 */
export async function callPerplexityMcp(
	controller: Controller,
	request: CallPerplexityMcpRequest,
): Promise<CallPerplexityMcpResponse> {
	const query = request.query.trim()
	if (!query) {
		return CallPerplexityMcpResponse.create({
			responseText: "Please enter a question for Perplexity.",
			serverName: "",
			toolName: "",
			isError: true,
		})
	}

	const servers = controller.mcpHub?.getServers() ?? []
	const server = findPerplexityServer(servers, request.serverName)

	if (!server) {
		return CallPerplexityMcpResponse.create({
			responseText:
				"No connected Perplexity MCP server was found. Open the **MCP Servers** tab and add/enable a Perplexity MCP server, then try again.",
			serverName: "",
			toolName: "",
			isError: true,
		})
	}

	if (server.disabled || server.status !== "connected") {
		return CallPerplexityMcpResponse.create({
			responseText: `Perplexity MCP server "${server.name}" is currently ${server.disabled ? "disabled" : server.status}.`,
			serverName: server.name,
			toolName: "",
			isError: true,
		})
	}

	const tool = selectPerplexityTool(server, request.toolName)
	if (!tool) {
		return CallPerplexityMcpResponse.create({
			responseText: `Perplexity MCP server "${server.name}" has no available tools.`,
			serverName: server.name,
			toolName: "",
			isError: true,
		})
	}

	const args = buildToolArguments(tool, query)
	const callId = controller.task?.ulid || ulid()

	try {
		const result = await controller.mcpHub.callTool(server.name, tool.name, args, callId)
		const textParts = (result.content ?? [])
			.map((block) => {
				if (block.type === "text") {
					return block.text
				}
				if (block.type === "resource" && "text" in block.resource && typeof block.resource.text === "string") {
					return block.resource.text
				}
				return ""
			})
			.filter(Boolean)

		const responseText = textParts.join("\n\n").trim() || "(Perplexity MCP returned an empty response.)"
		const isError = Boolean(result.isError)

		if (controller.task?.messageStateHandler) {
			const now = Date.now()
			controller.task.messageStateHandler.addMessages([
				{
					ts: now,
					type: "say",
					say: "user_feedback",
					text: query,
					partial: false,
				},
				{
					ts: now + 1,
					type: "say",
					say: "text",
					text: responseText,
					partial: false,
				},
			])
			await controller.postStateToWebview?.()
		}

		return CallPerplexityMcpResponse.create({
			responseText,
			serverName: server.name,
			toolName: tool.name,
			isError,
		})
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		return CallPerplexityMcpResponse.create({
			responseText: `Perplexity MCP error (${server.name}/${tool.name}): ${message}`,
			serverName: server.name,
			toolName: tool.name,
			isError: true,
		})
	}
}
