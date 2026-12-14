import { dev } from '$app/environment';
import { env } from '$env/dynamic/public';
import { goto } from '$app/navigation';
import {
	clearSession,
	getAccessToken,
	getRefreshToken,
	saveLoginSession
} from '$lib/auth/session';
import type { LoginResponse } from '$lib/types/hr';

export class ApiError extends Error {
	status: number;
	payload: unknown;

	constructor(message: string, status: number, payload: unknown = null) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.payload = payload;
	}
}

export function getApiBaseUrl(): string {
	const fallback = dev ? 'http://localhost:5030' : 'https://api-hr.texastravels.cloud';
	const configured = env.PUBLIC_BACKEND_API_URL?.trim();
	return (configured || fallback).replace(/\/+$/, '');
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
	if (refreshPromise) return refreshPromise;

	const refreshToken = getRefreshToken();
	if (!refreshToken) return null;

	refreshPromise = (async () => {
		try {
			const res = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ refreshToken })
			});
			if (!res.ok) {
				clearSession();
				return null;
			}
			const data = (await res.json()) as LoginResponse;
			saveLoginSession(data);
			return data.accessToken;
		} catch {
			clearSession();
			return null;
		} finally {
			refreshPromise = null;
		}
	})();

	return refreshPromise;
}

function extractErrorMessage(payload: unknown, fallbackStatus: number): string {
	if (payload && typeof payload === 'object') {
		const obj = payload as Record<string, unknown>;
		if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
		if (typeof obj.Message === 'string' && obj.Message.trim()) return obj.Message;
		if (typeof obj.detail === 'string' && obj.detail.trim()) return obj.detail;
		if (typeof obj.title === 'string' && obj.title.trim()) return obj.title;
	}
	return `Request failed with status ${fallbackStatus}`;
}

export interface ApiFetchOptions extends RequestInit {
	skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
	const { skipAuthRefresh, headers: customHeaders, ...rest } = options;
	const url = path.startsWith('http') ? path : `${getApiBaseUrl()}${path}`;

	const headers = new Headers(customHeaders ?? {});
	if (!headers.has('Content-Type') && !(rest.body instanceof FormData)) {
		headers.set('Content-Type', 'application/json');
	}

	const token = getAccessToken();
	if (token && !headers.has('Authorization')) {
		headers.set('Authorization', `Bearer ${token}`);
	}

	let response = await fetch(url, { ...rest, headers });

	if (response.status === 401 && !skipAuthRefresh) {
		const refreshed = await refreshAccessToken();
		if (refreshed) {
			headers.set('Authorization', `Bearer ${refreshed}`);
			response = await fetch(url, { ...rest, headers });
		} else if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
			clearSession();
			await goto('/login');
			throw new ApiError('Session expired. Please sign in again.', 401);
		}
	}

	if (!response.ok) {
		let payload: unknown = null;
		try {
			const text = await response.text();
			payload = text ? JSON.parse(text) : null;
		} catch {
			payload = null;
		}
		throw new ApiError(extractErrorMessage(payload, response.status), response.status, payload);
	}

	if (response.status === 204) {
		return undefined as T;
	}

	return (await response.json()) as T;
}

export async function apiFetchBlob(path: string): Promise<Blob> {
	const url = path.startsWith('http') ? path : `${getApiBaseUrl()}${path}`;
	const headers = new Headers();
	let token = getAccessToken();
	if (token) headers.set('Authorization', `Bearer ${token}`);

	let response = await fetch(url, { headers });
	if (response.status === 401) {
		token = await refreshAccessToken();
		if (token) {
			headers.set('Authorization', `Bearer ${token}`);
			response = await fetch(url, { headers });
		}
	}

	if (!response.ok) {
		throw new ApiError(`Failed to download document (${response.status})`, response.status);
	}

	return await response.blob();
}
