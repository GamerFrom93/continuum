import { Empty } from "@/shared/proto/cline/common"
import { SaveLocalModelProfileRequest } from "@/shared/proto/cline/models"
import { type LocalProfileController, readProfileApiKeysMap, writeProfileApiKeysMap } from "./localModelProfileStore"

export async function saveLocalModelProfile(
	controller: LocalProfileController,
	request: SaveLocalModelProfileRequest,
): Promise<Empty> {
	const profiles = [...(controller.stateManager.getGlobalStateKey("localModelProfiles") || [])]
	const apiKeys = { ...readProfileApiKeysMap(controller) }

	const existingIndex = request.id ? profiles.findIndex((p) => p.id === request.id) : -1
	const id = request.id?.trim() || `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

	if (request.clearApiKey) {
		delete apiKeys[id]
	} else if (request.apiKey !== undefined && request.apiKey.length > 0) {
		apiKeys[id] = request.apiKey
	}

	const hasApiKey = Boolean(apiKeys[id])
	const nickname = request.nickname?.trim() || undefined

	const nextProfile = {
		id,
		providerId: request.providerId.trim() || "openai",
		baseUrl: request.baseUrl.trim(),
		modelId: request.modelId.trim(),
		nickname,
		hasApiKey,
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
