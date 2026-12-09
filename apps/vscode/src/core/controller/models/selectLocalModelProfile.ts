import type { ModelSelectionOverrides } from "@/sdk/model-catalog/contracts"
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

	// Apply baseUrl, apiKey, headers, and reasoningEffort to ProviderConfigStore
	controller.getProviderConfigStore().write(providerId, {
		baseUrl: profile.baseUrl,
		apiKey,
		headers: profile.headers ?? {},
		reasoning: profile.reasoningEffort ? { enabled: true, effort: profile.reasoningEffort } : null,
	})

	// Commit model selection (and saved advanced overrides) for the active mode
	if (profile.modelId) {
		const overrides = profile.modelOverrides as ModelSelectionOverrides | undefined
		const cachedModels = controller.getProviderCatalog().peekModels(providerId)
		const baseModelInfoHint = cachedModels?.ok ? cachedModels.models.get(profile.modelId) : undefined
		const selection = {
			providerId,
			modelId: profile.modelId,
			...(overrides ? { overrides } : {}),
		}
		if (baseModelInfoHint) {
			controller.getProviderConfigStore().commitSelection(providerId, mode, selection, baseModelInfoHint)
		} else {
			controller.getProviderConfigStore().commitSelection(providerId, mode, selection)
		}
	}

	const legacyProvider = toLegacyApiProvider(providerId.toString())
	const nicknameKey = mode === "plan" ? "planModeOpenAiModelNickname" : "actModeOpenAiModelNickname"
	controller.stateManager.setGlobalStateBatch({
		[`${mode}ModeApiProvider`]: legacyProvider,
		...(profile.modelId ? { [getProviderModelIdKey(legacyProvider, mode)]: profile.modelId } : {}),
		[nicknameKey]: profile.nickname?.trim() || undefined,
		...(profile.azureApiVersion !== undefined ? { azureApiVersion: profile.azureApiVersion } : {}),
	})

	if (providerId.toString() === "openai" || providerId.toString() === "openai-compatible") {
		controller.stateManager.setGlobalState("openAiBaseUrl", profile.baseUrl)
		controller.stateManager.setSecret("openAiApiKey", apiKey || undefined)
		controller.stateManager.setGlobalState("openAiHeaders", profile.headers ?? {})
	}

	await controller.stateManager.flushPendingState?.()
	const nextApiConfiguration = controller.stateManager.getApiConfiguration?.()
	if (nextApiConfiguration) {
		controller.handleApiConfigurationChanged?.(previousApiConfiguration ?? {}, nextApiConfiguration)
	}
	await controller.postStateToWebview?.()
	return Empty.create()
}
