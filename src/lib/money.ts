/** ₹ → paise. Rounds to avoid float noise (12.5 → 1250). */
export const toPaise = (rupees: number): number => Math.round(rupees * 100);

const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 123400 → "₹1,234", 123450 → "₹1,234.50" (Indian digit grouping). */
export const formatINR = (paise: number): string => (paise % 100 === 0 ? whole : exact).format(paise / 100);
