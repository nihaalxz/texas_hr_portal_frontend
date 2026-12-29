import { writable } from 'svelte/store';
import { getAccessToken } from '$lib/auth/session';
import { hrApi } from '$lib/features/hr/hrApi';

export interface NavBadges {
	pendingLeavesCount: number;
	dueRemindersCount: number;
	pendingPayoutsCount: number;
}

const DEFAULT_BADGES: NavBadges = {
	pendingLeavesCount: 0,
	dueRemindersCount: 0,
	pendingPayoutsCount: 0
};

export const navBadges = writable<NavBadges>({ ...DEFAULT_BADGES });

const REFRESH_COOLDOWN_MS = 10_000;
let lastFetchedAt = 0;
let inFlightPromise: Promise<void> | null = null;
let activeRefreshId = 0;

/** Map a sidebar/bottom-nav href to its pending notification count. */
export function getNavBadgeCount(badges: NavBadges, href: string): number {
	switch (href) {
		case '/leave-requests':
			return badges.pendingLeavesCount;
		case '/reminders':
			return badges.dueRemindersCount;
		case '/payments':
			return badges.pendingPayoutsCount;
		default:
			return 0;
	}
}

/** Reset cached badge counts (e.g. on logout). */
export function resetNavBadges(): void {
	activeRefreshId += 1;
	inFlightPromise = null;
	lastFetchedAt = 0;
	navBadges.set({ ...DEFAULT_BADGES });
}

/** Refresh pending counts for HR sidebar badges, throttled unless forced. */
export async function refreshNavBadges(force = false): Promise<void> {
	if (typeof window === 'undefined' || !getAccessToken()) return;

	const now = Date.now();
	if (!force && now - lastFetchedAt < REFRESH_COOLDOWN_MS) {
		return inFlightPromise ?? Promise.resolve();
	}

	if (inFlightPromise && !force) {
		return inFlightPromise;
	}

	const refreshId = ++activeRefreshId;
	const run = (async () => {
		try {
			const [leavesRes, remindersRes, paymentsRes] = await Promise.allSettled([
				hrApi.getLeaveRequests({ status: 'Pending' }),
				hrApi.getStaffReminders({ isActive: true }),
				hrApi.getPayments()
			]);

			if (refreshId !== activeRefreshId) return;

			navBadges.update((prev) => ({
				pendingLeavesCount:
					leavesRes.status === 'fulfilled' ? leavesRes.value.length : prev.pendingLeavesCount,
				dueRemindersCount:
					remindersRes.status === 'fulfilled'
						? remindersRes.value.filter(
								(r) =>
									!r.isCompletedForCycle &&
									(r.dueState === 'Overdue' || r.dueState === 'DueToday' || r.dueState === 'DueSoon')
							).length
						: prev.dueRemindersCount,
				pendingPayoutsCount:
					paymentsRes.status === 'fulfilled'
						? paymentsRes.value.filter(
								(p) => p.status === 'PendingAccount' || p.status === 'Pending'
							).length
						: prev.pendingPayoutsCount
			}));
			lastFetchedAt = Date.now();
		} finally {
			if (refreshId === activeRefreshId) {
				inFlightPromise = null;
			}
		}
	})();

	inFlightPromise = run;
	return run;
}
