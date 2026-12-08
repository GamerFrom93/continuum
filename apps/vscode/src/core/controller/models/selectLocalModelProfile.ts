import { toLegacyApiProvider } from "@/shared/model-catalog/provider-helpers"
import { Empty } from "@/shared/proto/cline/common"
import { SelectLocalModelProfileRequest } from "@/shared/proto/cline/models"
import { getProviderModelIdKey } from "@/shared/storage/provider-keys"
import { type LocalProfileController, readProfileApiKeysMap } from "./localModelProfileStore"
import { parseModeRequest, parseProviderIdRequest } from "./providerCatalogShared"

export async function selectLocalModelProfile(
	controller: LocalProfileController,
	request: SelectLocalModelProfileRequest,
): Promise<Empty> {
	const profiles = controller.stateManager.getGlobalStateKey("localModelProfiles") || []
	const profile = profiles.find((p) => p.id === request.profileId)
	if (!profile) {
		throw new Error(`Local model profile not found: ${request.profileId}`)
	}

	const mode = parseModeRequest(request.mode)
	const providerId = parseProviderIdRequest(profile.providerId || "openai")
	const apiKeys = readProfileApiKeysMap(controller)
	const apiKey = apiKeys[profile.id] ?? ""

	const previousApiConfiguration = controller.stateManager.getApiConfiguration?.()

	// Apply baseUrl and apiKey to ProviderConfigStore
	controller.getProviderConfigStore().write(providerId, {
		baseUrl: profile.baseUrl,
		apiKey,
	})

	// Commit model selection for the active mode
	if (profile.modelId) {
		const cachedModels = controller.getProviderCatalog().peekModels(providerId)
		const baseModelInfoHint = cachedModels?.ok ? cachedModels.models.get(profile.modelId) : undefined
		if (baseModelInfoHint) {
			controller
				.getProviderConfigStore()
				.commitSelection(providerId, mode, { providerId, modelId: profile.modelId }, baseModelInfoHint)
		} else {
			controller.getProviderConfigStore().commitSelection(providerId, mode, { providerId, modelId: profile.modelId })
		}
	}

	const legacyProvider = toLegacyApiProvider(providerId.toString())
	const nicknameKey = mode === "plan" ? "planModeOpenAiModelNickname" : "actModeOpenAiModelNickname"
	controller.stateManager.setGlobalStateBatch({
		[`${mode}ModeApiProvider`]: legacyProvider,
		...(profile.modelId ? { [getProviderModelIdKey(legacyProvider, mode)]: profile.modelId } : {}),
		[nicknameKey]: profile.nickname?.trim() || undefined,
	})

	if (providerId.toString() === "openai" || providerId.toString() === "openai-compatible") {
		controller.stateManager.setGlobalState("openAiBaseUrl", profile.baseUrl)
		controller.stateManager.setSecret("openAiApiKey", apiKey || undefined)
	}

	await controller.stateManager.flushPendingState?.()
	const nextApiConfiguration = controller.stateManager.getApiConfiguration?.()
	if (nextApiConfiguration) {
		controller.handleApiConfigurationChanged?.(previousApiConfiguration ?? {}, nextApiConfiguration)
	}
	await controller.postStateToWebview?.()
	return Empty.create()
}
