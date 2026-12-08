import { Empty } from "@/shared/proto/cline/common"
import { SetModelNicknameRequest } from "@/shared/proto/cline/models"
import { Controller } from ".."
import { parseModeRequest } from "./providerCatalogShared"

/**
 * Updates the optional display nickname for any provider/model in the given mode.
 */
export async function setModelNickname(controller: Controller, request: SetModelNicknameRequest): Promise<Empty> {
	const mode = parseModeRequest(request.mode)
	const key = `${request.provider}:${request.modelId}`
	const stateKey = mode === "plan" ? "planModeModelNicknames" : "actModeModelNicknames"
	const current = { ...(controller.stateManager.getGlobalStateKey(stateKey) || {}) }
	const trimmed = request.nickname.trim()

	if (trimmed) {
		current[key] = trimmed
	} else {
		delete current[key]
	}

	controller.stateManager.setGlobalState(stateKey, current)
	await controller.stateManager.flushPendingState?.()
	await controller.postStateToWebview?.()
	return Empty.create()
}
