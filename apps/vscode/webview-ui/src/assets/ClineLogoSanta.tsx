import { SVGProps } from "react"
import type { Environment } from "../../../src/shared/config-types"
import { getEnvironmentColor } from "../utils/environmentColors"
import { CONTINUUM_INFINITY_PATH } from "./ClineLogoVariable"

/**
 * ClineLogoSanta component renders the monochrome Continuum logo with automatic theme adaptation.
 */
const ClineLogoSanta = (props: SVGProps<SVGSVGElement> & { environment?: Environment }) => {
	const { environment, ...svgProps } = props
	const fillColor = environment ? getEnvironmentColor(environment) : "var(--vscode-icon-foreground)"

	return (
		<svg fill="none" height="50" role="img" viewBox="0 0 113 113" width="50" xmlns="http://www.w3.org/2000/svg" {...svgProps}>
			<title>Continuum</title>
			<path clipRule="evenodd" d={CONTINUUM_INFINITY_PATH} fill={fillColor} fillRule="evenodd" />
		</svg>
	)
}
export default ClineLogoSanta
