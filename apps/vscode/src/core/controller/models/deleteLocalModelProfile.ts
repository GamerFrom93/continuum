import { Empty, StringRequest } from "@/shared/proto/cline/common"
import { type LocalProfileController, readProfileApiKeysMap, writeProfileApiKeysMap } from "./localModelProfileStore"

export async function deleteLocalModelProfile(controller: LocalProfileController, request: StringRequest): Promise<Empty> {
	const profiles = (controller.stateManager.getGlobalStateKey("localModelProfiles") || []).filter((p) => p.id !== request.value)
	const apiKeys = { ...readProfileApiKeysMap(controller) }
	delete apiKeys[request.value]

	controller.stateManager.setGlobalState("localModelProfiles", profiles)
	writeProfileApiKeysMap(controller, apiKeys)
	await controller.stateManager.flushPendingState?.()
	await controller.postStateToWebview?.()
	return Empty.create()
}
