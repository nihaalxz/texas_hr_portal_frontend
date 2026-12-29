<script lang="ts">
	import { tick } from 'svelte';
	import { Search, ChevronDown, Check, X } from '@lucide/svelte';

	export interface SearchableSelectOption {
		id: string | number;
		name: string;
		subtext?: string;
	}

	let {
		options = [],
		value = $bindable(),
		placeholder = '-- Select --',
		searchPlaceholder = 'Search...',
		id = '',
		disabled = false,
		onchange
	}: {
		options: SearchableSelectOption[];
		value: string | number;
		placeholder?: string;
		searchPlaceholder?: string;
		id?: string;
		disabled?: boolean;
		onchange?: (val: string | number) => void;
	} = $props();

	let open = $state(false);
	let searchQuery = $state('');
	let containerRef = $state<HTMLDivElement | null>(null);
	let searchInputRef = $state<HTMLInputElement | null>(null);

	const selectedOption = $derived(
		options.find((opt) => String(opt.id) === String(value)) ?? null
	);

	const filteredOptions = $derived(
		options.filter((opt) => {
			if (!searchQuery.trim()) return true;
			const q = searchQuery.toLowerCase().trim();
			return (
				opt.name.toLowerCase().includes(q) ||
				(opt.subtext ? opt.subtext.toLowerCase().includes(q) : false)
			);
		})
	);

	async function toggleOpen() {
		if (disabled) return;
		open = !open;
		if (open) {
			await tick();
			searchInputRef?.focus();
		} else {
			searchQuery = '';
		}
	}

	function selectOption(opt: SearchableSelectOption) {
		value = opt.id;
		open = false;
		searchQuery = '';
		if (onchange) onchange(opt.id);
	}

	function handleOutsideClick(e: MouseEvent) {
		if (containerRef && !containerRef.contains(e.target as Node)) {
			open = false;
			searchQuery = '';
		}
	}

	function handleKeyDown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			open = false;
			searchQuery = '';
		}
	}
</script>

<svelte:window onclick={handleOutsideClick} onkeydown={handleKeyDown} />

<div class="relative w-full" bind:this={containerRef}>
	<button
		type="button"
		{id}
		{disabled}
		aria-expanded={open}
		onclick={toggleOpen}
		class={[
			'h-10 w-full bg-background border rounded-xl px-3 flex items-center justify-between transition-all text-sm font-medium text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20',
			open ? 'border-primary ring-2 ring-primary/20' : 'border-border hover:border-muted-foreground/40',
			disabled ? 'opacity-60 cursor-not-allowed bg-muted' : ''
		].join(' ')}
	>
		<span class="truncate pr-2 text-foreground">
			{#if selectedOption}
				{selectedOption.name}
			{:else}
				<span class="text-muted-foreground font-normal">{placeholder}</span>
			{/if}
		</span>
		<ChevronDown
			class={`h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200 ${
				open ? 'rotate-180 text-primary' : ''
			}`}
		/>
	</button>

	{#if open}
		<div
			class="absolute left-0 right-0 top-full mt-1 z-50 bg-popover border border-border rounded-xl shadow-xl overflow-hidden p-1.5 space-y-1"
		>
			<div class="relative p-1">
				<Search class="pointer-events-none h-3.5 w-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
				<input
					bind:this={searchInputRef}
					type="text"
					bind:value={searchQuery}
					placeholder={searchPlaceholder}
					class="h-8 w-full bg-muted/40 border border-border/80 rounded-lg pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
				/>
				{#if searchQuery}
					<button
						type="button"
						onclick={() => {
							searchQuery = '';
							searchInputRef?.focus();
						}}
						aria-label="Clear search"
						class="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground rounded cursor-pointer"
					>
						<X class="h-3 w-3" />
					</button>
				{/if}
			</div>

			<div class="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
				{#if filteredOptions.length === 0}
					<div class="py-4 text-center text-xs text-muted-foreground font-medium">
						No results found
					</div>
				{:else}
					{#each filteredOptions as opt (opt.id)}
						{@const isSelected = String(opt.id) === String(value)}
						<button
							type="button"
							onclick={() => selectOption(opt)}
							class={[
								'w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer text-xs',
								isSelected ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-muted text-foreground'
							].join(' ')}
						>
							<div class="min-w-0 flex-1">
								<div class="truncate">{opt.name}</div>
								{#if opt.subtext}
									<div class="text-[10px] text-muted-foreground truncate mt-0.5">{opt.subtext}</div>
								{/if}
							</div>
							{#if isSelected}
								<Check class="h-3.5 w-3.5 text-primary shrink-0 ml-2" />
							{/if}
						</button>
					{/each}
				{/if}
			</div>
		</div>
	{/if}
</div>
