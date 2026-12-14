import { writable } from 'svelte/store';
import type { HrRole, LoginResponse } from '$lib/types/hr';

export interface HrSessionUser {
	id: number;
	name: string;
	email: string;
	role: HrRole | string;
}

const ACCESS_KEY = 'hr_access_token';
const REFRESH_KEY = 'hr_refresh_token';
const USER_KEY = 'hr_session_user';

function readStoredUser(): HrSessionUser | null {
	if (typeof window === 'undefined') return null;
	try {
		const raw = localStorage.getItem(USER_KEY);
		if (!raw) return null;
		return JSON.parse(raw) as HrSessionUser;
	} catch {
		return null;
	}
}

export const sessionUser = writable<HrSessionUser | null>(readStoredUser());

export function getAccessToken(): string | null {
	if (typeof window === 'undefined') return null;
	return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
	if (typeof window === 'undefined') return null;
	return localStorage.getItem(REFRESH_KEY);
}

export function saveLoginSession(res: LoginResponse): void {
	const user: HrSessionUser = {
		id: res.id,
		name: res.name,
		email: res.email,
		role: res.role
	};
	if (typeof window !== 'undefined') {
		localStorage.setItem(ACCESS_KEY, res.accessToken);
		localStorage.setItem(REFRESH_KEY, res.refreshToken);
		localStorage.setItem(USER_KEY, JSON.stringify(user));
	}
	sessionUser.set(user);
}

export function updateSessionUser(user: HrSessionUser): void {
	if (typeof window !== 'undefined') {
		localStorage.setItem(USER_KEY, JSON.stringify(user));
	}
	sessionUser.set(user);
}

export function clearSession(): void {
	if (typeof window !== 'undefined') {
		localStorage.removeItem(ACCESS_KEY);
		localStorage.removeItem(REFRESH_KEY);
		localStorage.removeItem(USER_KEY);
	}
	sessionUser.set(null);
}

export function canWriteHr(role: string | null | undefined): boolean {
	const normalized = (role ?? '').toLowerCase();
	return normalized === 'hr_admin' || normalized === 'hr_manager';
}

export function isHrAdmin(role: string | null | undefined): boolean {
	return (role ?? '').toLowerCase() === 'hr_admin';
}

export function formatRoleLabel(role: string | null | undefined): string {
	switch ((role ?? '').toLowerCase()) {
		case 'hr_admin':
			return 'HR Admin';
		case 'hr_manager':
			return 'HR Manager';
		case 'hr_viewer':
			return 'HR Viewer';
		default:
			return role || 'Staff';
	}
}
