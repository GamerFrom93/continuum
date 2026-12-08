import { SVGProps } from "react"
import type { Environment } from "../../../src/shared/config-types"
import { getEnvironmentColor } from "../utils/environmentColors"

/**
 * Shared monochrome Continuum infinity/Mobius SVG path (viewBox 0 0 113 113).
 */
export const CONTINUUM_INFINITY_PATH =
	"M32.5 34.5C19.5 34.5 9.5 44.3 9.5 56.5C9.5 68.7 19.5 78.5 32.5 78.5C43.2 78.5 50.6 71.1 56.5 63.3C62.4 71.1 69.8 78.5 80.5 78.5C93.5 78.5 103.5 68.7 103.5 56.5C103.5 44.3 93.5 34.5 80.5 34.5C69.8 34.5 62.4 41.9 56.5 49.7C50.6 41.9 43.2 34.5 32.5 34.5ZM32.5 44.5C39.8 44.5 45.2 49.7 50.6 56.5C45.2 63.3 39.8 68.5 32.5 68.5C25.2 68.5 19.5 63.2 19.5 56.5C19.5 49.8 25.2 44.5 32.5 44.5ZM80.5 44.5C87.8 44.5 93.5 49.8 93.5 56.5C93.5 63.2 87.8 68.5 80.5 68.5C73.2 68.5 67.8 63.3 62.4 56.5C67.8 49.7 73.2 44.5 80.5 44.5Z"

/**
 * ClineLogoVariable component renders the monochrome Continuum logo with automatic theme adaptation
 * and environment-based color indicators.
 */
const ClineLogoVariable = (props: SVGProps<SVGSVGElement> & { environment?: Environment }) => {
	const { environment, ...svgProps } = props
	const fillColor = environment ? getEnvironmentColor(environment) : "var(--vscode-icon-foreground)"

	return (
		<svg fill="none" height="50" role="img" viewBox="0 0 113 113" width="50" xmlns="http://www.w3.org/2000/svg" {...svgProps}>
			<title>Continuum</title>
			<path clipRule="evenodd" d={CONTINUUM_INFINITY_PATH} fill={fillColor} fillRule="evenodd" />
		</svg>
	)
}
export default ClineLogoVariable
