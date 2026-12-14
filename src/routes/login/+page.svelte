<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { Eye, EyeOff, Loader2, Lock } from '@lucide/svelte';
	import { getAccessToken, saveLoginSession } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let rememberMe = $state(false);
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	onMount(async () => {
		if (getAccessToken()) {
			await goto('/dashboard', { replaceState: true });
		}
	});

	async function handleLogin(e: SubmitEvent) {
		e.preventDefault();
		if (!email.trim() || !password) return;

		errorMessage = null;
		loading = true;
		try {
			const res = await hrApi.login({ email: email.trim(), password });
			saveLoginSession(res);
			await goto('/dashboard');
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Invalid email or password.';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>HR Portal — Sign In</title>
	<meta name="description" content="Sign in to the Texas Travels HR Portal." />
</svelte:head>

<div
	class="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[#f8fafc] dark:bg-background overflow-y-auto px-4 py-8"
>
	<div
		class="w-full max-w-[440px] bg-card border border-border rounded-[24px] p-8 md:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-col"
	>
		<!-- Lock Icon Header -->
		<div class="flex justify-center">
			<div class="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
				<Lock class="w-6 h-6 text-primary" />
			</div>
		</div>

		<h1 class="text-[26px] font-bold text-foreground text-center mt-5 leading-tight">
			Texas HR Portal
		</h1>
		<p class="text-xs text-muted-foreground text-center mt-1.5 font-medium">
			Sign in to access staff salary & payroll systems
		</p>

		{#if errorMessage}
			<div
				class="mt-5 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold leading-relaxed flex items-start gap-2"
				role="alert"
			>
				<span class="mt-0.5 shrink-0 text-sm">⚠️</span>
				<span>{errorMessage}</span>
			</div>
		{/if}

		<form onsubmit={handleLogin} class="mt-6 space-y-5">
			<div class="space-y-1.5">
				<label for="hr-email" class="block text-[13px] font-semibold text-muted-foreground">
					Email Address
				</label>
				<input
					id="hr-email"
					type="email"
					bind:value={email}
					required
					autocomplete="email"
					placeholder="name@texastravels.com"
					class="w-full border border-input rounded-xl px-4 py-3 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 bg-background transition-all font-medium"
				/>
			</div>

			<div class="space-y-1.5">
				<label for="hr-password" class="block text-[13px] font-semibold text-muted-foreground">
					Password
				</label>
				<div class="relative">
					<input
						id="hr-password"
						type={showPassword ? 'text' : 'password'}
						bind:value={password}
						required
						autocomplete="current-password"
						placeholder="Enter your password"
						class="w-full border border-input rounded-xl px-4 py-3 pr-12 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 bg-background transition-all font-medium"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
						aria-label={showPassword ? 'Hide password' : 'Show password'}
					>
						{#if showPassword}
							<EyeOff class="h-4.5 w-4.5" />
						{:else}
							<Eye class="h-4.5 w-4.5" />
						{/if}
					</button>
				</div>
			</div>

			<div class="flex items-center gap-2">
				<input
					id="hr-remember"
					type="checkbox"
					bind:checked={rememberMe}
					class="w-4 h-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
				/>
				<label
					for="hr-remember"
					class="text-xs font-semibold text-muted-foreground cursor-pointer select-none"
				>
					Remember Me
				</label>
			</div>

			<button
				type="submit"
				disabled={loading}
				class="w-full flex items-center justify-center gap-2 bg-primary hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed text-primary-foreground font-semibold py-3.5 px-6 rounded-3xl text-sm transition-all duration-200 shadow-md shadow-primary/15 cursor-pointer"
			>
				{#if loading}
					<Loader2 class="h-4 w-4 animate-spin" />
					<span>Signing in...</span>
				{:else}
					<span>Sign In</span>
				{/if}
			</button>
		</form>
	</div>

	<p class="text-[11px] font-semibold text-muted-foreground mt-6 tracking-wide">
		© 2026 Texas Travels. All rights reserved.
	</p>
</div>
