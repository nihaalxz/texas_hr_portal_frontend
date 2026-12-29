<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/stores';
	import { afterNavigate, goto } from '$app/navigation';
	import {
		LayoutDashboard,
		CalendarOff,
		Banknote,
		BarChart3,
		Bell,
		LogOut,
		ChevronLeft,
		ChevronRight
	} from '@lucide/svelte';
	import {
		clearSession,
		formatRoleLabel,
		getRefreshToken,
		sessionUser
	} from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import {
		getNavBadgeCount,
		navBadges,
		refreshNavBadges,
		resetNavBadges
	} from '$lib/stores/nav-badges';

	let collapsed = $state(false);
	let pollInterval: ReturnType<typeof setInterval> | null = null;

	onMount(() => {
		try {
			collapsed = localStorage.getItem('hr_sidebar_collapsed') === 'true';
		} catch {
			// ignore storage errors
		}
		void refreshNavBadges();
		pollInterval = setInterval(() => {
			if (!document.hidden) {
				void refreshNavBadges();
			}
		}, 60_000);
	});

	afterNavigate(() => {
		void refreshNavBadges();
	});

	onDestroy(() => {
		if (pollInterval) {
			clearInterval(pollInterval);
			pollInterval = null;
		}
	});

	function toggleCollapse() {
		collapsed = !collapsed;
		try {
			localStorage.setItem('hr_sidebar_collapsed', String(collapsed));
		} catch {
			// ignore storage errors
		}
	}

	const navItems = [
		{ href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
		{ href: '/leave-requests', label: 'Leave Requests', icon: CalendarOff },
		{ href: '/reminders', label: 'Reminders', icon: Bell },
		{ href: '/payments', label: 'Payouts', icon: Banknote },
		{ href: '/reports/salesmen', label: 'Salesmen Report', icon: BarChart3 }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/dashboard') return pathname === '/dashboard';
		return pathname === href || pathname.startsWith(`${href}/`);
	}

	const userInitials = $derived.by(() => {
		const name = $sessionUser?.name ?? '';
		return (
			name
				.split(' ')
				.map((w) => w[0])
				.slice(0, 2)
				.join('')
				.toUpperCase() || 'HR'
		);
	});

	async function handleLogout() {
		const refresh = getRefreshToken();
		try {
			await hrApi.logout(refresh);
		} catch {
			// ignore
		} finally {
			clearSession();
			resetNavBadges();
			await goto('/login');
		}
	}
</script>

<aside
	class={`relative flex h-full shrink-0 flex-col border-r border-border bg-card transition-all duration-300 select-none z-40 ${
		collapsed ? 'w-[74px]' : 'w-64'
	}`}
>
	<!-- Collapse Toggle Button matching Sales / Accounts Portals -->
	<button
		type="button"
		onclick={toggleCollapse}
		title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
		aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
		class="hidden lg:flex items-center justify-center absolute -right-3.5 top-5 z-50 h-7 w-7 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted shadow-xs transition-colors cursor-pointer"
	>
		{#if collapsed}
			<ChevronRight class="h-3.5 w-3.5" />
		{:else}
			<ChevronLeft class="h-3.5 w-3.5" />
		{/if}
	</button>

	<!-- Brand / Logo Header -->
	<div
		class={`flex h-16 items-center border-b border-border overflow-hidden transition-all duration-300 ${
			collapsed ? 'justify-center px-2' : 'gap-2.5 px-4'
		}`}
	>
		<a
			href="/dashboard"
			class="flex items-center gap-2.5 outline-none group shrink-0"
			title="Texas Travels HR Portal"
		>
			<div
				class="h-9 bg-white flex items-center justify-center rounded-lg shadow-xs border border-border overflow-hidden p-1 px-1.5 shrink-0"
			>
				<img src="/texas-logo.png" class="h-7 w-auto object-contain" alt="Texas Travels" />
			</div>
			{#if !collapsed}
				<div class="flex flex-col overflow-hidden">
					<span
						class="font-bold text-xs tracking-tight text-foreground whitespace-nowrap group-hover:text-primary transition-colors"
					>
						Texas Travels
					</span>
					<span class="text-[9px] uppercase tracking-wider font-semibold text-primary leading-none mt-0.5">
						HR Portal
					</span>
				</div>
			{/if}
		</a>
	</div>

	<!-- Navigation Links -->
	<nav class={`flex-1 overflow-y-auto py-4 space-y-1 ${collapsed ? 'px-2' : 'px-3'}`}>
		{#each navItems as item (item.href)}
			{@const Icon = item.icon}
			{@const active = isActive(item.href, $page.url.pathname)}
			{@const badgeCount = getNavBadgeCount($navBadges, item.href)}
			<a
				href={item.href}
				title={collapsed ? (badgeCount > 0 ? `${item.label} (${badgeCount})` : item.label) : undefined}
				class={`flex items-center rounded-xl text-xs font-semibold transition-all duration-200 ${
					collapsed
						? `justify-center h-10 ${
								active
									? 'bg-primary text-primary-foreground'
									: 'text-muted-foreground hover:bg-muted hover:text-foreground'
							}`
						: `gap-3 px-3 py-2.5 border-l-2 ${
								active
									? 'bg-primary/10 text-primary border-primary font-bold'
									: 'text-muted-foreground border-transparent hover:text-foreground hover:bg-muted'
							}`
				}`}
			>
				<span class="relative inline-flex shrink-0">
					<Icon class="h-4.5 w-4.5 shrink-0" />
					{#if collapsed && badgeCount > 0}
						<span
							class="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-card"
							aria-hidden="true"
						></span>
					{/if}
				</span>
				{#if !collapsed}
					<span class="truncate flex-1">{item.label}</span>
					{#if badgeCount > 0}
						<span class="ml-auto inline-flex items-center gap-1.5 shrink-0" title="{badgeCount} pending">
							<span class="h-2 w-2 rounded-full bg-red-500" aria-hidden="true"></span>
							<span
								class="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500/12 px-1.5 text-[10px] font-bold text-red-600 tabular-nums"
							>
								{badgeCount > 99 ? '99+' : badgeCount}
							</span>
						</span>
					{/if}
				{/if}
			</a>
		{/each}
	</nav>

	<!-- User Session Footer -->
	<div class="p-3 border-t border-border bg-muted/20">
		{#if collapsed}
			<button
				type="button"
				onclick={handleLogout}
				title="Sign Out"
				aria-label="Sign Out"
				class="w-full h-10 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 flex items-center justify-center cursor-pointer"
			>
				<LogOut class="h-4 w-4" />
			</button>
		{:else}
			<div class="flex items-center justify-between gap-2">
				<div class="flex items-center gap-2 overflow-hidden">
					<div
						class="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 border border-primary/10"
					>
						{userInitials}
					</div>
					<div class="flex flex-col overflow-hidden">
						<span class="text-xs font-semibold text-foreground truncate">
							{$sessionUser?.name || 'HR User'}
						</span>
						<span class="text-[10px] text-muted-foreground truncate">
							{formatRoleLabel($sessionUser?.role)}
						</span>
					</div>
				</div>
				<button
					type="button"
					onclick={handleLogout}
					title="Sign out"
					aria-label="Sign out"
					class="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
				>
					<LogOut class="h-4 w-4" />
				</button>
			</div>
		{/if}
	</div>
</aside>
