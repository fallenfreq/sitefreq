/** The attributes a control is given, by a form's field (FormField.vue) or whatever holds it, with
 * what a screen reader calls it. */
export type ControlAttributes = Readonly<Record<string, string>>
	& ({ 'aria-label': string } | { 'aria-labelledby': string })
