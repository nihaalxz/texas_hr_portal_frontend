<script lang="ts">
	import type { Snippet } from 'svelte';

	type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'muted' | 'teal';

	interface Props {
		variant?: BadgeVariant;
		class?: string;
		children: Snippet;
	}

	let { variant = 'default', class: className = '', children }: Props = $props();

	const classes: Record<BadgeVariant, string> = {
		default: 'bg-secondary text-secondary-foreground border-border',
		primary: 'bg-primary/15 text-primary border-primary/30',
		success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
		warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
		danger: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
		info: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
		teal: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
		muted: 'bg-muted text-muted-foreground border-border'
	};
</script>

<span
	class={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${classes[variant]} ${className}`}
>
	{@render children()}
</span>
