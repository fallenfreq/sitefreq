// By code unit, not locale, so every machine sorts alike.
export const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
