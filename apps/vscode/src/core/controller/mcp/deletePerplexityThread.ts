import { Empty, type StringRequest } from "@/shared/proto/cline/common"
import { Controller } from ".."

export async function deletePerplexityThread(controller: Controller, request: StringRequest): Promise<Empty> {
	const existing = controller.stateManager.getGlobalStateKey("perplexityHistory") || []
	const next = existing.filter((item) => item.id !== request.value)
	controller.stateManager.setGlobalState("perplexityHistory", next)
	await controller.stateManager.flushPendingState?.()
	await controller.postStateToWebview?.()
	return Empty.create()
}
