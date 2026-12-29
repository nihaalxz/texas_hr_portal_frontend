<script lang="ts">
	import { page } from '$app/stores';
	import { LayoutDashboard, CalendarOff, Bell, Banknote, BarChart3 } from '@lucide/svelte';
	import { sessionUser } from '$lib/auth/session';
	import { getNavBadgeCount, navBadges } from '$lib/stores/nav-badges';

	const items = [
		{ href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
		{ href: '/leave-requests', label: 'Leave', icon: CalendarOff },
		{ href: '/reminders', label: 'Reminders', icon: Bell },
		{ href: '/payments', label: 'Payouts', icon: Banknote },
		{ href: '/reports/salesmen', label: 'Salesmen', icon: BarChart3 }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/dashboard') return pathname === '/dashboard';
		return pathname === href || pathname.startsWith(`${href}/`);
	}
</script>

{#if $sessionUser}
	<div
		class="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md lg:hidden shadow-lg select-none"
		style="padding-bottom: env(safe-area-inset-bottom);"
	>
		<nav class="flex items-center justify-around h-16 w-full px-1" aria-label="Mobile Navigation">
			{#each items as item (item.href)}
				{@const Icon = item.icon}
				{@const active = isActive(item.href, $page.url.pathname)}
				{@const badgeCount = getNavBadgeCount($navBadges, item.href)}
				<a
					href={item.href}
					class={`flex flex-col items-center justify-center flex-1 h-full gap-1 transition-all duration-200 text-center ${
						active ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
					}`}
				>
					<span class="relative inline-flex shrink-0">
						<Icon class="h-5 w-5 shrink-0" />
						{#if badgeCount > 0}
							<span
								class="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-card"
								aria-label="{badgeCount} pending"
							></span>
						{/if}
					</span>
					<span class="text-[10px] font-medium tracking-tight">{item.label}</span>
				</a>
			{/each}
		</nav>
	</div>
{/if}
