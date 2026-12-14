import { describe, expect, it } from 'vitest';
import { formatMoney, formatSignedMoney } from './formatters/money';
import { formatMonthYear } from './formatters/date';
import { canWriteHr, formatRoleLabel, isHrAdmin } from './auth/session';

describe('HR Portal formatters and RBAC helpers', () => {
	it('formats BHD money and signed wallet balances to 3 decimal places', () => {
		expect(formatMoney(450.5)).toBe('BHD 450.500');
		expect(formatSignedMoney(-125.25)).toBe('-BHD 125.250');
		expect(formatSignedMoney(75)).toBe('+BHD 75.000');
		expect(formatSignedMoney(0)).toBe('BHD 0.000');
	});

	it('formats payroll periods', () => {
		expect(formatMonthYear(12, 2026)).toBe('Dec 2026');
		expect(formatMonthYear(1, 2027)).toBe('Jan 2027');
		expect(formatMonthYear(null, 2026)).toBe('—');
	});

	it('evaluates HR role capabilities accurately', () => {
		expect(canWriteHr('hr_admin')).toBe(true);
		expect(canWriteHr('hr_manager')).toBe(true);
		expect(canWriteHr('hr_viewer')).toBe(false);
		expect(isHrAdmin('hr_admin')).toBe(true);
		expect(isHrAdmin('hr_manager')).toBe(false);
		expect(formatRoleLabel('hr_admin')).toBe('HR Admin');
		expect(formatRoleLabel('hr_manager')).toBe('HR Manager');
		expect(formatRoleLabel('hr_viewer')).toBe('HR Viewer');
	});
});
