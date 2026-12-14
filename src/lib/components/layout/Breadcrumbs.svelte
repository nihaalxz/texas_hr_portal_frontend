<script lang="ts">
	import { page } from '$app/stores';
	import { ChevronRight } from '@lucide/svelte';

	const segmentLabels: Record<string, string> = {
		dashboard: 'Overview',
		staff: 'Staff',
		'leave-requests': 'Leave Requests',
		reminders: 'Reminders',
		payments: 'Payouts',
		reports: 'Reports',
		salesmen: 'Salesmen Report',
		profile: 'Profile'
	};

	const crumbs = $derived.by(() => {
		const parts = $page.url.pathname.split('/').filter(Boolean);
		let acc = '';
		return parts.map((segment, idx) => {
			acc += `/${segment}`;
			const label = segmentLabels[segment] || (/^\d+$/.test(segment) ? `Profile #${segment}` : segment);
			return {
				label,
				href: acc,
				isLast: idx === parts.length - 1
			};
		});
	});
</script>

{#if crumbs.length > 0}
	<nav aria-label="Breadcrumb" class="flex items-center gap-1.5 text-xs select-none">
		<a href="/dashboard" class="text-muted-foreground hover:text-foreground transition-colors">
			Home
		</a>
		{#each crumbs as crumb (crumb.href)}
			<ChevronRight class="h-3.5 w-3.5 text-muted-foreground/60" />
			{#if crumb.isLast}
				<span class="font-semibold text-foreground">{crumb.label}</span>
			{:else if crumb.href === '/staff'}
				<span class="text-muted-foreground">{crumb.label}</span>
			{:else}
				<a href={crumb.href} class="text-muted-foreground hover:text-foreground transition-colors">
					{crumb.label}
				</a>
			{/if}
		{/each}
	</nav>
{/if}
