import type { LocalModelProfile } from "@shared/ExtensionMessage"
import { Empty } from "@/shared/proto/cline/common"
import { SaveLocalModelProfileRequest } from "@/shared/proto/cline/models"
import { type LocalProfileController, readProfileApiKeysMap, writeProfileApiKeysMap } from "./localModelProfileStore"
import { parseModeRequest, parseProviderIdRequest } from "./providerCatalogShared"

export async function saveLocalModelProfile(
	controller: LocalProfileController,
	request: SaveLocalModelProfileRequest,
): Promise<Empty> {
	const profiles = [...(controller.stateManager.getGlobalStateKey("localModelProfiles") || [])]
	const apiKeys = { ...readProfileApiKeysMap(controller) }

	const existingIndex = request.id ? profiles.findIndex((p) => p.id === request.id) : -1
	const id = request.id?.trim() || `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
	const providerIdStr = request.providerId.trim() || "openai"
	const providerId = parseProviderIdRequest(providerIdStr)
	const mode = request.mode ? parseModeRequest(request.mode) : "act"

	const store = controller.getProviderConfigStore()
	const effective = store.read(providerId)
	const selection = store.readSelection(providerId, mode)
	const apiConfiguration = controller.stateManager.getApiConfiguration?.()

	if (request.clearApiKey) {
		delete apiKeys[id]
	} else if (request.apiKey !== undefined && request.apiKey.length > 0) {
		apiKeys[id] = request.apiKey
	} else if (!apiKeys[id] && effective.apiKey) {
		apiKeys[id] = effective.apiKey
	}

	const hasApiKey = Boolean(apiKeys[id])
	const nickname = request.nickname?.trim() || undefined
	const headers = effective.headers && Object.keys(effective.headers).length > 0 ? { ...effective.headers } : undefined
	const modelOverrides =
		selection?.overrides && Object.keys(selection.overrides).length > 0
			? ({ ...selection.overrides } as Record<string, unknown>)
			: undefined

	const nextProfile: LocalModelProfile = {
		id,
		providerId: providerIdStr,
		baseUrl: request.baseUrl.trim() || effective.baseUrl || "",
		modelId: request.modelId.trim() || selection?.modelId || "",
		nickname,
		hasApiKey,
		headers,
		reasoningEffort: effective.reasoningEffort,
		modelOverrides,
		azureApiVersion: apiConfiguration?.azureApiVersion,
	}

	if (existingIndex >= 0) {
		profiles[existingIndex] = nextProfile
	} else {
		profiles.push(nextProfile)
	}

	controller.stateManager.setGlobalState("localModelProfiles", profiles)
	writeProfileApiKeysMap(controller, apiKeys)
	await controller.stateManager.flushPendingState?.()
	await controller.postStateToWebview?.()
	return Empty.create()
}
