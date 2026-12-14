<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';

	interface Props {
		open: boolean;
		title: string;
		subtitle?: string;
		maxWidth?: string;
		onClose: () => void;
		children: Snippet;
	}

	let {
		open,
		title,
		subtitle = '',
		maxWidth = 'max-w-lg',
		onClose,
		children
	}: Props = $props();
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
		role="dialog"
		aria-modal="true"
	>
		<button
			type="button"
			aria-label="Close backdrop"
			class="fixed inset-0 cursor-default"
			onclick={onClose}
		></button>
		<div
			class={`relative z-10 w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-2xl`}
		>
			<div class="mb-5 flex items-start justify-between gap-4 border-b border-border pb-4">
				<div>
					<h2 class="text-lg font-semibold tracking-tight">{title}</h2>
					{#if subtitle}
						<p class="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
					{/if}
				</div>
				<button
					type="button"
					onclick={onClose}
					class="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
					aria-label="Close modal"
				>
					<X class="h-4 w-4" />
				</button>
			</div>
			{@render children()}
		</div>
	</div>
{/if}
