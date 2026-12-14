<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Sun, Moon, User, LogOut } from '@lucide/svelte';
	import Breadcrumbs from './Breadcrumbs.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import {
		canWriteHr,
		clearSession,
		formatRoleLabel,
		getRefreshToken,
		sessionUser
	} from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';

	let isDark = $state(false);
	let menuOpen = $state(false);
	let menuContainer = $state<HTMLDivElement | null>(null);

	onMount(() => {
		isDark = document.documentElement.classList.contains('dark');
	});

	function toggleTheme() {
		isDark = !isDark;
		document.documentElement.classList.toggle('dark', isDark);
		localStorage.setItem('theme', isDark ? 'dark' : 'light');
	}

	function handleWindowClick(e: MouseEvent) {
		if (menuOpen && menuContainer && !menuContainer.contains(e.target as Node)) {
			menuOpen = false;
		}
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (menuOpen && e.key === 'Escape') {
			menuOpen = false;
		}
	}

	async function handleLogout() {
		menuOpen = false;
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
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<header
	class="flex items-center justify-between px-6 border-b border-border bg-card sticky top-0 z-30 select-none"
	style="padding-top: env(safe-area-inset-top, 0px); height: calc(4rem + env(safe-area-inset-top, 0px));"
>
	<div class="flex items-center gap-4">
		<!-- Mobile branding -->
		<a href="/dashboard" class="flex items-center gap-2 lg:hidden group shrink-0">
			<div
				class="h-8 bg-white flex items-center justify-center rounded-lg shadow-xs border border-border overflow-hidden p-0.5 px-1 shrink-0"
			>
				<img src="/texas-logo.png" class="h-6 w-auto object-contain" alt="Texas Travels" />
			</div>
			<div class="flex flex-col">
				<span class="font-bold text-xs leading-none text-foreground">Texas Travels</span>
				<span class="text-[9px] uppercase tracking-wider font-semibold text-primary leading-none mt-0.5">
					HR Portal
				</span>
			</div>
		</a>

		<!-- Desktop Breadcrumbs -->
		<div class="hidden lg:block">
			<Breadcrumbs />
		</div>
	</div>

	<div class="flex items-center gap-3">
		{#if $sessionUser}
			<div class="hidden sm:block">
				<Badge variant={canWriteHr($sessionUser.role) ? 'primary' : 'muted'}>
					{formatRoleLabel($sessionUser.role)}
					{#if !canWriteHr($sessionUser.role)}· Read-only{/if}
				</Badge>
			</div>
		{/if}

		<button
			type="button"
			onclick={toggleTheme}
			class="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
			aria-label="Toggle theme mode"
		>
			{#if isDark}
				<Sun class="h-4.5 w-4.5" />
			{:else}
				<Moon class="h-4.5 w-4.5" />
			{/if}
		</button>

		<div class="h-6 w-[1px] bg-border"></div>

		{#if $sessionUser}
			<div class="relative" bind:this={menuContainer}>
				<button
					type="button"
					onclick={() => (menuOpen = !menuOpen)}
					aria-haspopup="menu"
					aria-expanded={menuOpen}
					aria-label="User profile menu"
					class="flex items-center gap-2 rounded-lg p-1 hover:opacity-85 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer"
				>
					<div class="hidden sm:flex flex-col text-right">
						<span class="text-xs font-semibold leading-none">
							{$sessionUser.name}
						</span>
						<span class="text-[10px] text-muted-foreground mt-0.5">
							{formatRoleLabel($sessionUser.role)}
						</span>
					</div>
					<div
						class="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0 border border-primary/15"
					>
						{userInitials}
					</div>
				</button>

				{#if menuOpen}
					<div
						role="menu"
						class="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg z-50"
					>
						<div class="px-2.5 py-2">
							<p class="text-xs font-semibold leading-none truncate">{$sessionUser.name}</p>
							<p class="mt-1 text-[11px] text-muted-foreground truncate">{$sessionUser.email}</p>
						</div>
						<div class="my-1 border-t border-border"></div>
						<button
							type="button"
							role="menuitem"
							onclick={() => {
								menuOpen = false;
								goto('/profile');
							}}
							class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
						>
							<User class="h-4 w-4 text-muted-foreground" />
							<span>Profile</span>
						</button>
						<div class="my-1 border-t border-border"></div>
						<button
							type="button"
							role="menuitem"
							onclick={handleLogout}
							class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
						>
							<LogOut class="h-4 w-4" />
							<span>Sign Out</span>
						</button>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</header>
