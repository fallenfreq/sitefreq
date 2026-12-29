/** What a form's field gives the control in it (FormField.vue), as the attributes it has. */
export interface FormControl {
	id: string
	class: { 'sf-is-error': boolean }
	'aria-labelledby': string
	'aria-describedby'?: string
	'aria-invalid'?: 'true'
}
