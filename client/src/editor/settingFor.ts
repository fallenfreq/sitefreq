/**
 * Beside a block's setting that only some of its kind can have (an icon's name, of the spans):
 * which, by their settings. The Attributes panel offers it on those alone.
 */
export interface SettingFor {
	isFor: (attributes: Record<string, unknown>) => boolean
}
