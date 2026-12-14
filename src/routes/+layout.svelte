<script lang="ts">
	import '../lib/theme/tokens.css';
	import { onMount } from 'svelte';
	import { clearSession, getAccessToken, updateSessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';

	let { children } = $props();

	onMount(() => {
		const savedTheme = localStorage.getItem('theme');
		if (
			savedTheme === 'dark' ||
			(!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
		) {
			document.documentElement.classList.add('dark');
		} else {
			document.documentElement.classList.remove('dark');
		}

		const token = getAccessToken();
		if (token) {
			hrApi
				.me()
				.then((me) => {
					updateSessionUser({
						id: me.id,
						name: me.name,
						email: me.email,
						role: me.role
					});
				})
				.catch(() => {
					clearSession();
				});
		}
	});
</script>

<svelte:head>
	<title>Texas HR Portal</title>
</svelte:head>

{@render children()}
