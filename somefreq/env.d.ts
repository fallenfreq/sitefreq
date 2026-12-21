/// <reference types="vite/client" />

interface Window {
	// What Google Maps calls when it refuses the key (its docs, "Error messages"); its types
	// don't list it.
	gm_authFailure?: () => void
}
