import { Empty } from "@/shared/proto/cline/common"
import { SetOpenAiModelNicknameRequest } from "@/shared/proto/cline/models"
import type { LocalProfileController } from "./localModelProfileStore"
import { parseModeRequest } from "./providerCatalogShared"

export async function setOpenAiModelNickname(
	controller: LocalProfileController,
	request: SetOpenAiModelNicknameRequest,
): Promise<Empty> {
	const mode = parseModeRequest(request.mode)
	const nicknameKey = mode === "plan" ? "planModeOpenAiModelNickname" : "actModeOpenAiModelNickname"
	controller.stateManager.setGlobalState(nicknameKey, request.nickname.trim() || undefined)
	await controller.stateManager.flushPendingState?.()
	await controller.postStateToWebview?.()
	return Empty.create()
}
