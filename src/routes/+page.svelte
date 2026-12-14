<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { getAccessToken } from '$lib/auth/session';

	onMount(async () => {
		if (getAccessToken()) {
			await goto('/dashboard', { replaceState: true });
		} else {
			await goto('/login', { replaceState: true });
		}
	});
</script>

<div class="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
	Redirecting to Texas HR Portal...
</div>
