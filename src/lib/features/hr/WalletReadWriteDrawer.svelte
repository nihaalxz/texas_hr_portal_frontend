<script lang="ts">
	import { AlertCircle, Download, Plus, Wallet } from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { canWriteHr, sessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { formatDateTime, formatMonthYear, todayIsoDate } from '$lib/formatters/date';
	import { formatMoney, formatSignedMoney } from '$lib/formatters/money';
	import type { StaffWalletStatement } from '$lib/types/hr';

	interface Props {
		open: boolean;
		salaryProfileId: number | null;
		staffName?: string;
		onClose: () => void;
		onWalletChanged?: () => void;
	}

	let { open, salaryProfileId, staffName = '', onClose, onWalletChanged }: Props = $props();

	let statement = $state<StaffWalletStatement | null>(null);
	let loading = $state(false);
	let error = $state('');
	let banner = $state('');

	let adjType = $state<'Deduction' | 'ExtraIncentive' | 'Adjustment' | 'OpeningBalance'>('Deduction');
	let adjAmount = $state('');
	let adjDescription = $state('');
	let adjRemarks = $state('');
	let adjDate = $state(todayIsoDate());
	let saving = $state(false);
	let saveError = $state('');

	async function loadStatement() {
		if (!salaryProfileId) return;
		loading = true;
		error = '';
		try {
			statement = await hrApi.getWalletStatement(salaryProfileId);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to load staff salary wallet.';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		if (open && salaryProfileId) {
			banner = '';
			saveError = '';
			adjAmount = '';
			adjDescription = '';
			adjRemarks = '';
			adjDate = todayIsoDate();
			loadStatement();
		} else if (!open) {
			statement = null;
		}
	});

	async function handleAdjustment(e: SubmitEvent) {
		e.preventDefault();
		if (!salaryProfileId) return;
		saveError = '';
		saving = true;
		try {
			await hrApi.recordWalletAdjustment(salaryProfileId, {
				adjustmentType: adjType,
				amount: Number(adjAmount) || 0,
				description: adjDescription.trim(),
				remarks: adjRemarks.trim() || null,
				transactionDate: adjDate
			});
			adjAmount = '';
			adjDescription = '';
			adjRemarks = '';
			banner = 'Staff salary wallet updated successfully.';
			await loadStatement();
			onWalletChanged?.();
		} catch (err) {
			saveError = err instanceof Error ? err.message : 'Failed to post wallet entry.';
		} finally {
			saving = false;
		}
	}
</script>

<Modal
	{open}
	title={`Salary Wallet · ${statement?.profile.employeeName || staffName || 'Staff'}`}
	subtitle={statement
		? `${statement.profile.portalType} · ${statement.profile.employeeCode}`
		: 'Read balance & post wallet adjustments'}
	maxWidth="max-w-3xl"
	{onClose}
>
	{#if !salaryProfileId}
		<div class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-200">
			No Salary Profile configured for this staff member.
		</div>
	{:else if loading}
		<div class="h-40 animate-pulse rounded-xl border bg-muted/40"></div>
	{:else if error}
		<div class="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{:else if statement}
		{@const p = statement.profile}
		<div class="space-y-5">
			{#if banner}
				<div class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
					{banner}
				</div>
			{/if}

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<div class="rounded-xl border bg-background p-3.5">
					<div class="text-[11px] font-medium text-muted-foreground">Monthly Basic + Incentive</div>
					<div class="mt-1 text-base font-bold">
						{formatMoney(p.basicSalary + p.defaultMonthlyIncentive, p.currency)}
					</div>
					<div class="text-[11px] text-muted-foreground">
						Basic {formatMoney(p.basicSalary, p.currency)} · Daily ≈ {formatMoney(p.basicSalary / 30, p.currency)}
					</div>
				</div>

				<div class="rounded-xl border bg-background p-3.5">
					<div class="text-[11px] font-medium text-muted-foreground">Current Wallet Balance</div>
					<div
						class={`mt-1 text-base font-bold ${
							p.wallet < 0
								? 'text-red-600 dark:text-red-400'
								: p.wallet > 0
									? 'text-blue-600 dark:text-blue-400'
									: ''
						}`}
					>
						{formatSignedMoney(p.wallet, p.currency)}
					</div>
					<div class="mt-0.5">
						<Badge variant={p.walletStatus === 'Owed' ? 'danger' : p.walletStatus === 'Advance' ? 'info' : 'success'}>
							{p.walletStatus}
						</Badge>
					</div>
				</div>

				<div class="flex flex-col justify-between rounded-xl border bg-background p-3.5">
					<div class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
						<Wallet class="h-3.5 w-3.5 text-primary" />
						Statement & Dossier
					</div>
					<div class="mt-2 flex flex-wrap gap-2">
						<button
							type="button"
							onclick={() => hrApi.downloadWalletStatementPdf(p.salaryProfileId)}
							class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-muted"
						>
							<Download class="h-3.5 w-3.5" />
							PDF
						</button>
						<a
							href={`/staff/${p.salaryProfileId}`}
							class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-primary hover:bg-muted"
						>
							Full Dossier
						</a>
					</div>
				</div>
			</div>

			{#if canWriteHr($sessionUser?.role)}
				<form onsubmit={handleAdjustment} class="space-y-3 rounded-xl border bg-muted/20 p-4">
					<div class="flex items-center gap-1.5 text-xs font-semibold">
						<Plus class="h-3.5 w-3.5 text-primary" />
						Write Wallet Entry
					</div>
					{#if saveError}
						<div class="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
							{saveError}
						</div>
					{/if}
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<div>
							<label for="drawer-adj-type" class="mb-1 block text-[11px] font-medium">Entry Type</label>
							<select
								id="drawer-adj-type"
								bind:value={adjType}
								class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
							>
								<option value="Deduction">Deduction (e.g. Unpaid Leave)</option>
								<option value="ExtraIncentive">Extra Incentive / Bonus</option>
								<option value="Adjustment">Manual Signed Adjustment</option>
								<option value="OpeningBalance">Opening Balance</option>
							</select>
						</div>
						<div>
							<label for="drawer-adj-amt" class="mb-1 block text-[11px] font-medium">
								Amount ({p.currency}) *
							</label>
							<input
								id="drawer-adj-amt"
								type="number"
								step="0.001"
								bind:value={adjAmount}
								required
								placeholder="0.000"
								class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
							/>
						</div>
						<div>
							<label for="drawer-adj-date" class="mb-1 block text-[11px] font-medium">Date</label>
							<input
								id="drawer-adj-date"
								type="date"
								bind:value={adjDate}
								class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
							/>
						</div>
					</div>
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div>
							<label for="drawer-adj-desc" class="mb-1 block text-[11px] font-medium">Description *</label>
							<input
								id="drawer-adj-desc"
								type="text"
								bind:value={adjDescription}
								required
								placeholder="Reason for deduction / adjustment"
								class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
							/>
						</div>
						<div>
							<label for="drawer-adj-rem" class="mb-1 block text-[11px] font-medium">Remarks</label>
							<input
								id="drawer-adj-rem"
								type="text"
								bind:value={adjRemarks}
								placeholder="Optional note"
								class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
							/>
						</div>
					</div>
					<div class="flex justify-end">
						<button
							type="submit"
							disabled={saving}
							class="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
						>
							{saving ? 'Posting...' : 'Post to Salary Wallet'}
						</button>
					</div>
				</form>
			{/if}

			<div>
				<h3 class="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
					Recent Wallet Ledger ({statement.transactions.length})
				</h3>
				<div class="max-h-60 overflow-y-auto rounded-lg border">
					<table class="w-full text-left text-xs">
						<thead class="sticky top-0 border-b bg-muted/60 text-muted-foreground">
							<tr>
								<th class="px-3 py-2 font-medium">Date</th>
								<th class="px-3 py-2 font-medium">Type</th>
								<th class="px-3 py-2 font-medium">Description</th>
								<th class="px-3 py-2 font-medium">Period</th>
								<th class="px-3 py-2 font-medium text-right">Amount</th>
								<th class="px-3 py-2 font-medium text-right">Balance</th>
							</tr>
						</thead>
						<tbody class="divide-y">
							{#if statement.transactions.length === 0}
								<tr>
									<td colspan="6" class="px-3 py-6 text-center text-muted-foreground">
										No transactions yet.
									</td>
								</tr>
							{:else}
								{#each statement.transactions as tx}
									<tr>
										<td class="px-3 py-2 whitespace-nowrap">{formatDateTime(tx.createdAt)}</td>
										<td class="px-3 py-2"><Badge variant="default">{tx.transactionType}</Badge></td>
										<td class="px-3 py-2">{tx.description}</td>
										<td class="px-3 py-2">{formatMonthYear(tx.payrollMonth, tx.payrollYear)}</td>
										<td
											class={`px-3 py-2 text-right font-semibold ${
												tx.amount < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
											}`}
										>
											{formatSignedMoney(tx.amount, p.currency)}
										</td>
										<td class="px-3 py-2 text-right font-mono">
											{formatSignedMoney(tx.balanceAfter, p.currency)}
										</td>
									</tr>
								{/each}
							{/if}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	{/if}
</Modal>
