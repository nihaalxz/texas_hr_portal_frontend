<script lang="ts">
	import { AlertCircle, CheckCircle2 } from '@lucide/svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import { formatMoney } from '$lib/formatters/money';
	import { formatMonthYear } from '$lib/formatters/date';
	import { hrApi } from '$lib/features/hr/hrApi';
	import type { MonthlyAccrualPreviewItem, RunMonthlyAccrualResponse } from '$lib/types/hr';

	interface Props {
		open: boolean;
		onClose: () => void;
		onCompleted: (result: RunMonthlyAccrualResponse) => void;
	}

	let { open, onClose, onCompleted }: Props = $props();

	const now = new Date();
	let month = $state(now.getMonth() + 1);
	let year = $state(now.getFullYear());
	let preview = $state<MonthlyAccrualPreviewItem[]>([]);
	let loading = $state(false);
	let running = $state(false);
	let error = $state('');

	const eligibleCount = $derived(preview.filter((x) => !x.alreadyAccrued).length);
	const totalNewAccrual = $derived(
		preview
			.filter((x) => !x.alreadyAccrued)
			.reduce((sum, x) => sum + x.basicSalary + x.defaultMonthlyIncentive, 0)
	);

	async function loadPreview() {
		loading = true;
		error = '';
		try {
			preview = await hrApi.previewAccruals(Number(month), Number(year));
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to preview accruals.';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (open) {
			loadPreview();
		}
	});

	async function handleRun() {
		running = true;
		error = '';
		try {
			const res = await hrApi.runAccruals(Number(month), Number(year));
			onCompleted(res);
			onClose();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to execute monthly accrual.';
		} finally {
			running = false;
		}
	}
</script>

<Modal
	{open}
	title="Run Monthly Accrual"
	maxWidth="max-w-3xl"
	{onClose}
>
	{#if error}
		<div class="mb-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{/if}

	<div class="mb-4 flex flex-wrap items-end gap-3">
		<div>
			<label for="acc-month" class="mb-1 block text-xs font-medium">Payroll Month</label>
			<input
				id="acc-month"
				type="number"
				min="1"
				max="12"
				bind:value={month}
				class="w-24 rounded-lg border bg-background px-3 py-2 text-sm"
			/>
		</div>
		<div>
			<label for="acc-year" class="mb-1 block text-xs font-medium">Payroll Year</label>
			<input
				id="acc-year"
				type="number"
				min="2020"
				max="2100"
				bind:value={year}
				class="w-28 rounded-lg border bg-background px-3 py-2 text-sm"
			/>
		</div>
		<button
			type="button"
			onclick={loadPreview}
			disabled={loading}
			class="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
		>
			{loading ? 'Refreshing...' : 'Preview Period'}
		</button>
		<div class="ml-auto text-right">
			<div class="text-xs text-muted-foreground">
				Eligible for {formatMonthYear(month, year)}: <strong>{eligibleCount}</strong> staff
			</div>
			<div class="text-sm font-semibold text-primary">
				Total Credit: {formatMoney(totalNewAccrual)}
			</div>
		</div>
	</div>

	<div class="max-h-72 overflow-y-auto rounded-lg border">
		<table class="w-full text-left text-xs">
			<thead class="sticky top-0 border-b bg-muted/70 text-muted-foreground">
				<tr>
					<th class="px-3 py-2.5 font-medium">Employee</th>
					<th class="px-3 py-2.5 font-medium">Portal</th>
					<th class="px-3 py-2.5 font-medium text-right">Basic</th>
					<th class="px-3 py-2.5 font-medium text-right">Incentive</th>
					<th class="px-3 py-2.5 font-medium">Period Status</th>
				</tr>
			</thead>
			<tbody class="divide-y">
				{#if loading}
					<tr>
						<td colspan="5" class="px-3 py-6 text-center text-muted-foreground">Loading accrual preview...</td>
					</tr>
				{:else if preview.length === 0}
					<tr>
						<td colspan="5" class="px-3 py-6 text-center text-muted-foreground">No active salary profiles found.</td>
					</tr>
				{:else}
					{#each preview as item}
						<tr>
							<td class="px-3 py-2">
								<div class="font-medium">{item.employeeName}</div>
								<div class="text-[11px] text-muted-foreground">{item.employeeCode}</div>
							</td>
							<td class="px-3 py-2">{item.portalType}</td>
							<td class="px-3 py-2 text-right">{formatMoney(item.basicSalary)}</td>
							<td class="px-3 py-2 text-right">{formatMoney(item.defaultMonthlyIncentive)}</td>
							<td class="px-3 py-2">
								{#if item.alreadyAccrued}
									<Badge variant="muted">Already Accrued</Badge>
								{:else}
									<Badge variant="success">
										<CheckCircle2 class="h-3 w-3" />
										Ready
									</Badge>
								{/if}
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<div class="mt-4 flex justify-end gap-2 border-t pt-4">
		<button
			type="button"
			onclick={onClose}
			class="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted"
		>
			Close
		</button>
		<button
			type="button"
			onclick={handleRun}
			disabled={running || eligibleCount === 0}
			class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
		>
			{running ? 'Running Accrual...' : `Post Accrual (${eligibleCount} Staff)`}
		</button>
	</div>
</Modal>
