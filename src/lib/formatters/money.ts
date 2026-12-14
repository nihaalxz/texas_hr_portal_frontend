export function formatMoney(value: number | null | undefined, currency = 'BHD'): string {
	const num = Number(value ?? 0);
	const safe = Number.isFinite(num) ? num : 0;
	return `${currency} ${safe.toLocaleString('en-US', {
		minimumFractionDigits: 3,
		maximumFractionDigits: 3
	})}`;
}

export function formatSignedMoney(value: number | null | undefined, currency = 'BHD'): string {
	const num = Number(value ?? 0);
	const safe = Number.isFinite(num) ? num : 0;
	const prefix = safe > 0 ? '+' : safe < 0 ? '-' : '';
	return `${prefix}${formatMoney(Math.abs(safe), currency)}`;
}
