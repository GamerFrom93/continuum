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

function buildToolArguments(tool: McpTool, query: string, model?: string, followUpContext?: string): Record<string, unknown> {
	const args: Record<string, unknown> = {}
	if (tool.inputSchema) {
		try {
			const schema = typeof tool.inputSchema === "string" ? JSON.parse(tool.inputSchema) : tool.inputSchema
			const properties = schema?.properties as Record<string, { type?: string }> | undefined
			if (properties) {
				if ("messages" in properties) {
					args.messages = [{ role: "user", content: query }]
				} else {
					let matchedKey = false
					for (const key of ["query", "prompt", "question", "input", "search_query", "text"]) {
						if (key in properties) {
							args[key] = query
							matchedKey = true
							break
						}
					}
					if (!matchedKey) {
						const required = Array.isArray(schema?.required) ? schema.required : []
						if (required.length > 0 && typeof required[0] === "string") {
							args[required[0]] = query
						} else {
							args.query = query
						}
					}
				}
				if (model && "model" in properties) {
					args.model = model
				}
				if (followUpContext && "follow_up_context" in properties) {
					args.follow_up_context = followUpContext
				}
				return args
			}
		} catch {
			// Fall back to default query payload if schema cannot be parsed
		}
	}
	return { query }
}

function parseAndCleanPerplexityResponse(
	rawText: string,
	includeThreadUrl: boolean,
): {
	cleanText: string
	threadUrl?: string
	followUpContext?: string
} {
	let cleanText = rawText
	let threadUrl: string | undefined
	let followUpContext: string | undefined

	// Extract and always strip the Follow-up context JSON block from visible chat output
	const followUpRegex = /\n*---\s*\n\*\*Follow-up context:\*\*\s*\n```json\s*\n([\s\S]*?)\n```\s*$/i
	const followUpMatch = cleanText.match(followUpRegex)
	if (followUpMatch) {
		followUpContext = followUpMatch[1].trim()
		cleanText = cleanText.replace(followUpRegex, "").trim()
	}

	// Extract Full thread URL (handles optional markdown bold like **Full thread:**);
	// keep it only on the first message unless requested via /thread.
	const threadUrlRegex =
		/\n*\s*\*{0,2}Full thread:\*{0,2}\s*(?:\[)?(https:\/\/www\.perplexity\.ai\/[^\s)\]]+)(?:\]\([^)]+\))?\s*/i
	const threadMatch = cleanText.match(threadUrlRegex)
	if (threadMatch) {
		threadUrl = threadMatch[1].trim()
		if (!includeThreadUrl) {
			cleanText = cleanText.replace(threadUrlRegex, "\n").trim()
		}
	}

	return { cleanText: cleanText.trim(), threadUrl, followUpContext }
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

	const args = buildToolArguments(tool, query, request.model || undefined, request.followUpContext || undefined)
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

		const rawText = textParts.join("\n\n").trim() || "(Perplexity MCP returned an empty response.)"
		const { cleanText, threadUrl, followUpContext } = parseAndCleanPerplexityResponse(
			rawText,
			request.isFirstMessage !== false,
		)
		const modelLabel = request.model?.trim() || "pplx_pro (Default)"
		const bodyText = cleanText || "(Perplexity MCP returned an empty response.)"
		const isError = Boolean(result.isError)
		const responseText = isError ? bodyText : `**Model:** \`${modelLabel}\`\n\n${bodyText}`

		let resolvedThreadId = request.threadId?.trim() || ""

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
		} else if (!isError) {
			const now = Date.now()
			const history = [...(controller.stateManager.getGlobalStateKey("perplexityHistory") || [])]
			resolvedThreadId = resolvedThreadId || `pplx-${now}`
			const idx = history.findIndex((item) => item.id === resolvedThreadId)
			const prevItem = idx >= 0 ? history[idx] : undefined
			const isFirst = !prevItem || prevItem.messages.length === 0
			const newMessages = [
				...(prevItem?.messages || []),
				{
					ts: now,
					type: "say" as const,
					say: (isFirst ? "task" : "user_feedback") as "task" | "user_feedback",
					text: query,
					partial: false,
				},
				{
					ts: now + 1,
					type: "say" as const,
					say: "text" as const,
					text: responseText,
					partial: false,
				},
			]
			const nextItem = {
				id: resolvedThreadId,
				ts: now,
				title: prevItem?.title || query,
				threadUrl: threadUrl || prevItem?.threadUrl,
				followUpContext: followUpContext || prevItem?.followUpContext,
				model: request.model?.trim() || prevItem?.model,
				messages: newMessages,
			}
			const remaining = idx >= 0 ? history.filter((_, i) => i !== idx) : history
			const updated = [nextItem, ...remaining].slice(0, 50)
			controller.stateManager.setGlobalState("perplexityHistory", updated)
			await controller.stateManager.flushPendingState?.()
			await controller.postStateToWebview?.()
		}

		return CallPerplexityMcpResponse.create({
			responseText,
			serverName: server.name,
			toolName: tool.name,
			isError,
			threadUrl,
			followUpContext,
			threadId: resolvedThreadId || undefined,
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
