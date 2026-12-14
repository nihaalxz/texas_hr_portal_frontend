<script lang="ts">
	import { goto } from '$app/navigation';
	import { ShieldCheck, LogOut } from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import {
		canWriteHr,
		clearSession,
		formatRoleLabel,
		getRefreshToken,
		sessionUser
	} from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';

	async function handleLogout() {
		const refresh = getRefreshToken();
		try {
			await hrApi.logout(refresh);
		} catch {
			// ignore
		} finally {
			clearSession();
			await goto('/login');
		}
	}
</script>

<div class="max-w-2xl space-y-6">
	<h1 class="text-2xl font-bold tracking-tight">Profile</h1>

	{#if $sessionUser}
		<div class="rounded-2xl border border-border bg-card p-6 shadow-xs">
			<div class="flex items-start justify-between gap-4">
				<div>
					<h2 class="text-lg font-semibold">{$sessionUser.name}</h2>
					<p class="mt-0.5 text-sm text-muted-foreground">{$sessionUser.email}</p>
				</div>
				<Badge variant="primary">{formatRoleLabel($sessionUser.role)}</Badge>
			</div>

			<div class="mt-6 space-y-2 rounded-xl border border-border bg-background/60 p-4 text-xs">
				<div class="flex items-center gap-2 font-medium text-foreground">
					<ShieldCheck class="h-4 w-4 text-primary" />
					Permissions
				</div>
				<ul class="list-disc space-y-1 pl-5 text-muted-foreground">
					<li>View staff directory, salary dossiers, statements, and payslips</li>
					{#if canWriteHr($sessionUser.role)}
						<li>Manage salary profiles, wallet adjustments, accruals, and payouts</li>
					{:else}
						<li>Read-only access</li>
					{/if}
				</ul>
			</div>

			<div class="mt-6 flex justify-end">
				<button
					type="button"
					onclick={handleLogout}
					class="inline-flex h-9 items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 text-xs font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-300 cursor-pointer"
				>
					<LogOut class="h-4 w-4" />
					Sign Out
				</button>
			</div>
		</div>
	{/if}
</div>
