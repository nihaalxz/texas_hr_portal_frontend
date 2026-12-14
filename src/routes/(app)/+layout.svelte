<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getAccessToken } from '$lib/auth/session';
	import Sidebar from '$lib/components/layout/Sidebar.svelte';
	import Header from '$lib/components/layout/Header.svelte';
	import MobileBottomNav from '$lib/components/layout/MobileBottomNav.svelte';

	let { children } = $props();
	let authorized = $state(false);

	onMount(async () => {
		if (!getAccessToken()) {
			await goto('/login', { replaceState: true });
			return;
		}
		authorized = true;
	});
</script>

{#if authorized}
	<div
		class="min-h-[100dvh] h-[100dvh] bg-background text-foreground antialiased flex flex-row overflow-hidden"
	>
		<div class="hidden lg:block h-[100dvh] sticky top-0 z-40">
			<Sidebar />
		</div>
		<div class="flex-1 flex flex-col min-w-0 h-[100dvh] overflow-hidden">
			<Header />
			<main class="flex-1 overflow-y-auto px-6 pt-6 pb-24 lg:pb-6 bg-muted/10">
				{@render children()}
			</main>
		</div>
	</div>
	<MobileBottomNav />
{:else}
	<div class="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
		Checking HR session...
	</div>
{/if}
