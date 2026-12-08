import { SVGProps } from "react"
import { CONTINUUM_INFINITY_PATH } from "./ClineLogoVariable"

const ClineLogoWhite = (props: SVGProps<SVGSVGElement>) => (
	<svg fill="none" height="50" role="img" viewBox="0 0 113 113" width="50" xmlns="http://www.w3.org/2000/svg" {...props}>
		<title>Continuum</title>
		<path clipRule="evenodd" d={CONTINUUM_INFINITY_PATH} fill="white" fillRule="evenodd" />
	</svg>
)
export default ClineLogoWhite
