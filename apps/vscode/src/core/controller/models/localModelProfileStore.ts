import type { ApiConfiguration } from "@shared/api"
import type { LocalModelProfile } from "@shared/ExtensionMessage"
import type { GlobalStateAndSettings, SecretKey, Secrets } from "@shared/storage/state-keys"
import type { ProviderCatalogController } from "./providerCatalogShared"

export interface LocalProfileController extends ProviderCatalogController {
	stateManager: {
		getGlobalStateKey(key: "localModelProfiles"): LocalModelProfile[]
		setGlobalState<K extends keyof GlobalStateAndSettings>(key: K, value: GlobalStateAndSettings[K]): void
		setGlobalStateBatch(updates: Partial<GlobalStateAndSettings>): void
		getSecretKey<K extends SecretKey>(key: K): Secrets[K]
		setSecret<K extends SecretKey>(key: K, value: Secrets[K]): void
		flushPendingState?(): Promise<void>
		getApiConfiguration?(): ApiConfiguration
	}
	handleApiConfigurationChanged?(previous: ApiConfiguration, next: ApiConfiguration): void
	postStateToWebview?(): Promise<void>
}

export function readProfileApiKeysMap(controller: LocalProfileController): Record<string, string> {
	const raw = controller.stateManager.getSecretKey("localModelProfileApiKeys")
	if (!raw) return {}
	try {
		const parsed = JSON.parse(raw)
		return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}
	} catch {
		return {}
	}
}

export function writeProfileApiKeysMap(controller: LocalProfileController, map: Record<string, string>): void {
	const serialized = Object.keys(map).length > 0 ? JSON.stringify(map) : undefined
	controller.stateManager.setSecret("localModelProfileApiKeys", serialized)
}
