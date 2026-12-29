<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import {
		ArrowLeft,
		Pencil,
		Plus,
		Download,
		FileText,
		AlertCircle,
		Banknote,
		RefreshCw
	} from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import RecordSalaryPaymentModal from '$lib/features/hr/RecordSalaryPaymentModal.svelte';
	import { canWriteHr, sessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { refreshNavBadges } from '$lib/stores/nav-badges';
	import { formatMoney, formatSignedMoney } from '$lib/formatters/money';
	import { formatDate, formatDateTime, formatMonthYear, todayIsoDate } from '$lib/formatters/date';
	import type { HrEmployeeDossier, HrStaffDirectoryItem } from '$lib/types/hr';

	const profileId = $derived(Number($page.params.profileId));

	let dossier = $state<HrEmployeeDossier | null>(null);
	let loading = $state(true);
	let error = $state('');
	let banner = $state('');
	let activeTab = $state<'wallet' | 'payments' | 'revisions'>('wallet');

	// Statement filters
	let filterMonth = $state<string>('');
	let filterYear = $state<string>('');
	let filterType = $state<string>('');

	// Edit / Revise Salary modal
	let editOpen = $state(false);
	let editBasic = $state('0');
	let editIncentive = $state('0');
	let editReason = $state('');
	let editDate = $state(todayIsoDate());
	let editRemarks = $state('');
	let savingEdit = $state(false);
	let editError = $state('');

	// Wallet Adjustment modal
	let adjustOpen = $state(false);
	let adjType = $state<'ExtraIncentive' | 'Deduction' | 'OpeningBalance' | 'Adjustment'>('ExtraIncentive');
	let adjAmount = $state('0');
	let adjDescription = $state('');
	let adjRemarks = $state('');
	let adjDate = $state(todayIsoDate());
	let savingAdj = $state(false);
	let adjError = $state('');

	// Payment modal
	let payOpen = $state(false);

	const staffOptionList = $derived.by<HrStaffDirectoryItem[]>(() => {
		if (!dossier) return [];
		const p = dossier.profile;
		return [
			{
				portalType: p.portalType,
				portalUserId: p.portalUserId,
				name: p.employeeName,
				email: p.employeeEmail,
				portalRole: p.designation,
				hasSalaryProfile: true,
				salaryProfileId: p.id,
				employeeCode: p.employeeCode,
				designation: p.designation,
				basicSalary: p.basicSalary,
				defaultMonthlyIncentive: p.defaultMonthlyIncentive,
				monthlyPackage: p.basicSalary + p.defaultMonthlyIncentive,
				currency: p.currency,
				wallet: p.wallet,
				walletStatus: dossier.statement.profile.walletStatus,
				profileStatus: p.status,
				effectiveFrom: p.effectiveFrom
			}
		];
	});

	async function loadDossier() {
		if (!profileId || Number.isNaN(profileId)) return;
		loading = true;
		error = '';
		try {
			dossier = await hrApi.getEmployeeDossier(profileId, {
				month: filterMonth ? Number(filterMonth) : null,
				year: filterYear ? Number(filterYear) : null,
				type: filterType || undefined
			});
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to load employee dossier.';
		} finally {
			loading = false;
		}
	}

	onMount(loadDossier);

	function openEditModal() {
		if (!dossier) return;
		editBasic = String(dossier.profile.basicSalary);
		editIncentive = String(dossier.profile.defaultMonthlyIncentive);
		editReason = '';
		editDate = todayIsoDate();
		editRemarks = dossier.profile.remarks || '';
		editError = '';
		editOpen = true;
	}

	async function handleSaveRevision(e: SubmitEvent) {
		e.preventDefault();
		if (!dossier) return;
		editError = '';
		savingEdit = true;
		try {
			await hrApi.updateProfile(dossier.profile.id, {
				newBasicSalary: Number(editBasic) || 0,
				newMonthlyIncentive: Number(editIncentive) || 0,
				reason: editReason.trim(),
				effectiveDate: editDate,
				remarks: editRemarks.trim() || null
			});
			editOpen = false;
			banner = 'Salary compensation updated and revision recorded.';
			await loadDossier();
		} catch (err) {
			editError = err instanceof Error ? err.message : 'Failed to update salary profile.';
		} finally {
			savingEdit = false;
		}
	}

	async function handleToggleStatus() {
		if (!dossier) return;
		const nextStatus = dossier.profile.status === 'Active' ? 'Inactive' : 'Active';
		try {
			await hrApi.updateProfileStatus(dossier.profile.id, nextStatus);
			banner = `Salary profile marked as ${nextStatus}.`;
			await loadDossier();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to update status.';
		}
	}

	function openAdjustModal() {
		adjType = 'ExtraIncentive';
		adjAmount = '0';
		adjDescription = '';
		adjRemarks = '';
		adjDate = todayIsoDate();
		adjError = '';
		adjustOpen = true;
	}

	async function handleSaveAdjustment(e: SubmitEvent) {
		e.preventDefault();
		if (!dossier) return;
		adjError = '';
		savingAdj = true;
		try {
			await hrApi.recordWalletAdjustment(dossier.profile.id, {
				adjustmentType: adjType,
				amount: Number(adjAmount) || 0,
				description: adjDescription.trim(),
				remarks: adjRemarks.trim() || null,
				transactionDate: adjDate
			});
			adjustOpen = false;
			banner = 'Wallet adjustment posted.';
			await loadDossier();
		} catch (err) {
			adjError = err instanceof Error ? err.message : 'Failed to post adjustment.';
		} finally {
			savingAdj = false;
		}
	}

	async function handleCancelPayment(paymentId: number) {
		try {
			await hrApi.updatePaymentStatus(paymentId, 'Cancelled');
			banner = `Salary payout #${paymentId} cancelled.`;
			await loadDossier();
			void refreshNavBadges(true);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to cancel payout.';
		}
	}

	function paymentStatusLabel(status: string): string {
		if (status === 'PendingAccount') return 'Needs Account';
		if (status === 'Pending') return 'Pending Approval';
		return status;
	}

	function paymentStatusVariant(status: string): 'success' | 'danger' | 'info' | 'warning' {
		if (status === 'Paid') return 'success';
		if (status === 'Cancelled') return 'danger';
		if (status === 'PendingAccount') return 'info';
		return 'warning';
	}

	function walletVariant(status: string): 'danger' | 'info' | 'success' {
		if (status === 'Owed') return 'danger';
		if (status === 'Advance') return 'info';
		return 'success';
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<a
			href="/dashboard"
			class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
		>
			<ArrowLeft class="h-4 w-4" />
			Back to Overview
		</a>

		<button
			type="button"
			onclick={loadDossier}
			class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold hover:bg-muted cursor-pointer"
		>
			<RefreshCw class="h-3.5 w-3.5" />
			Refresh
		</button>
	</div>

	{#if banner}
		<div class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
			{banner}
		</div>
	{/if}

	{#if error}
		<div class="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{/if}

	{#if loading}
		<div class="h-44 animate-pulse rounded-xl border bg-card"></div>
	{:else if dossier}
		{@const p = dossier.profile}
		{@const wallet = dossier.statement.profile}

		<div class="rounded-2xl border border-border bg-card p-6 shadow-xs">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div>
					<div class="flex flex-wrap items-center gap-2">
						<h1 class="text-2xl font-bold tracking-tight">{p.employeeName}</h1>
						<Badge variant="primary">{p.portalType}</Badge>
						<Badge variant={p.status === 'Active' ? 'success' : 'muted'}>{p.status}</Badge>
						<Badge variant={walletVariant(wallet.walletStatus)}>{wallet.walletStatus}</Badge>
					</div>
					<div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
						<span><strong class="font-mono text-foreground">{p.employeeCode}</strong></span>
						<span>{p.employeeEmail || '—'}</span>
						<span>{p.designation || 'Staff'}</span>
						<span>Since {formatDate(p.effectiveFrom)}</span>
					</div>
				</div>

				{#if canWriteHr($sessionUser?.role)}
					<div class="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onclick={openEditModal}
							class="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium hover:bg-muted"
						>
							<Pencil class="h-3.5 w-3.5" />
							Revise Salary
						</button>
						<button
							type="button"
							onclick={openAdjustModal}
							class="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-medium hover:bg-muted"
						>
							<Plus class="h-3.5 w-3.5" />
							Wallet Adjustment
						</button>
						<button
							type="button"
							onclick={() => (payOpen = true)}
							class="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-95"
						>
							<Banknote class="h-3.5 w-3.5" />
							Record Payout
						</button>
						<button
							type="button"
							onclick={handleToggleStatus}
							class="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted"
						>
							{p.status === 'Active' ? 'Deactivate' : 'Activate'}
						</button>
					</div>
				{/if}
			</div>

			<div class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<div class="rounded-xl border border-border bg-background/60 p-4">
					<div class="text-xs text-muted-foreground">Basic Salary</div>
					<div class="mt-1.5 text-lg font-bold">{formatMoney(p.basicSalary, p.currency)}</div>
				</div>
				<div class="rounded-xl border border-border bg-background/60 p-4">
					<div class="text-xs text-muted-foreground">Monthly Incentive</div>
					<div class="mt-1.5 text-lg font-bold">
						{formatMoney(p.defaultMonthlyIncentive, p.currency)}
					</div>
				</div>
				<div class="rounded-xl border border-border bg-background/60 p-4">
					<div class="text-xs text-muted-foreground">Monthly Package</div>
					<div class="mt-1.5 text-lg font-bold text-primary">
						{formatMoney(p.basicSalary + p.defaultMonthlyIncentive, p.currency)}
					</div>
				</div>
				<div class="rounded-xl border border-border bg-background/60 p-4">
					<div class="text-xs text-muted-foreground">Wallet Balance</div>
					<div
						class={`mt-1.5 text-lg font-bold ${
							wallet.wallet < 0
								? 'text-red-600 dark:text-red-400'
								: wallet.wallet > 0
									? 'text-blue-600 dark:text-blue-400'
									: ''
						}`}
					>
						{formatSignedMoney(wallet.wallet, p.currency)}
					</div>
				</div>
			</div>
		</div>

		<div class="border-b">
			<div class="flex flex-wrap gap-2">
				<button
					type="button"
					onclick={() => (activeTab = 'wallet')}
					class={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
						activeTab === 'wallet'
							? 'border-primary text-primary'
							: 'border-transparent text-muted-foreground hover:text-foreground'
					}`}
				>
					Wallet Statement ({dossier.statement.transactions.length})
				</button>
				<button
					type="button"
					onclick={() => (activeTab = 'payments')}
					class={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
						activeTab === 'payments'
							? 'border-primary text-primary'
							: 'border-transparent text-muted-foreground hover:text-foreground'
					}`}
				>
					Payouts & Payslips ({dossier.payments.length})
				</button>
				<button
					type="button"
					onclick={() => (activeTab = 'revisions')}
					class={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
						activeTab === 'revisions'
							? 'border-primary text-primary'
							: 'border-transparent text-muted-foreground hover:text-foreground'
					}`}
				>
					Salary Revisions ({dossier.revisions.length})
				</button>
			</div>
		</div>

		{#if activeTab === 'wallet'}
			<div class="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div class="flex flex-wrap items-end gap-3">
						<div>
							<label for="wf-month" class="mb-1 block text-[11px] font-medium text-muted-foreground">
								Month
							</label>
							<input
								id="wf-month"
								type="number"
								min="1"
								max="12"
								placeholder="All"
								bind:value={filterMonth}
								class="w-20 rounded-lg border bg-background px-2.5 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label for="wf-year" class="mb-1 block text-[11px] font-medium text-muted-foreground">
								Year
							</label>
							<input
								id="wf-year"
								type="number"
								min="2020"
								max="2100"
								placeholder="All"
								bind:value={filterYear}
								class="w-24 rounded-lg border bg-background px-2.5 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label for="wf-type" class="mb-1 block text-[11px] font-medium text-muted-foreground">
								Type
							</label>
							<select
								id="wf-type"
								bind:value={filterType}
								class="rounded-lg border bg-background px-2.5 py-1.5 text-sm"
							>
								<option value="">All Types</option>
								<option value="MonthlyAccrual">MonthlyAccrual</option>
								<option value="SalaryPayout">SalaryPayout</option>
								<option value="Advance">Advance</option>
								<option value="ExtraIncentive">ExtraIncentive</option>
								<option value="Deduction">Deduction</option>
								<option value="OpeningBalance">OpeningBalance</option>
								<option value="Adjustment">Adjustment</option>
							</select>
						</div>
						<button
							type="button"
							onclick={loadDossier}
							class="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
						>
							Apply
						</button>
					</div>

					<button
						type="button"
						onclick={() =>
							hrApi.downloadWalletStatementPdf(p.id, {
								month: filterMonth ? Number(filterMonth) : null,
								year: filterYear ? Number(filterYear) : null,
								type: filterType || undefined
							})}
						class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-muted"
					>
						<Download class="h-3.5 w-3.5" />
						Wallet Statement PDF
					</button>
				</div>

				<div class="overflow-x-auto rounded-lg border">
					<table class="w-full text-left text-xs">
						<thead class="border-b bg-muted/50 text-muted-foreground">
							<tr>
								<th class="px-3 py-2.5 font-medium">Date</th>
								<th class="px-3 py-2.5 font-medium">Type</th>
								<th class="px-3 py-2.5 font-medium">Description</th>
								<th class="px-3 py-2.5 font-medium">Period</th>
								<th class="px-3 py-2.5 font-medium text-right">Amount</th>
								<th class="px-3 py-2.5 font-medium text-right">Balance After</th>
							</tr>
						</thead>
						<tbody class="divide-y">
							{#if dossier.statement.transactions.length === 0}
								<tr>
									<td colspan="6" class="px-3 py-8 text-center text-muted-foreground">
										No wallet ledger entries match these filters.
									</td>
								</tr>
							{:else}
								{#each dossier.statement.transactions as tx}
									<tr>
										<td class="px-3 py-2.5 whitespace-nowrap">{formatDateTime(tx.createdAt)}</td>
										<td class="px-3 py-2.5">
											<Badge variant="default">{tx.transactionType}</Badge>
										</td>
										<td class="px-3 py-2.5">
											<div>{tx.description}</div>
											{#if tx.remarks}
												<div class="text-[11px] text-muted-foreground">{tx.remarks}</div>
											{/if}
										</td>
										<td class="px-3 py-2.5">{formatMonthYear(tx.payrollMonth, tx.payrollYear)}</td>
										<td
											class={`px-3 py-2.5 text-right font-semibold ${
												tx.amount < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'
											}`}
										>
											{formatSignedMoney(tx.amount, p.currency)}
										</td>
										<td class="px-3 py-2.5 text-right font-mono">
											{formatSignedMoney(tx.balanceAfter, p.currency)}
										</td>
									</tr>
								{/each}
							{/if}
						</tbody>
					</table>
				</div>
			</div>
		{:else if activeTab === 'payments'}
			<div class="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
				<div class="overflow-x-auto">
					<table class="w-full text-left text-sm">
						<thead class="border-b bg-muted/50 text-xs text-muted-foreground">
							<tr>
								<th class="px-4 py-3 font-medium">Ref / Type</th>
								<th class="px-4 py-3 font-medium">Period</th>
								<th class="px-4 py-3 font-medium">Date</th>
								<th class="px-4 py-3 font-medium">Source</th>
								<th class="px-4 py-3 font-medium text-right">Net Salary</th>
								<th class="px-4 py-3 font-medium">Status</th>
								<th class="px-4 py-3 font-medium text-right">Actions</th>
							</tr>
						</thead>
						<tbody class="divide-y">
							{#if dossier.payments.length === 0}
								<tr>
									<td colspan="7" class="px-4 py-8 text-center text-sm text-muted-foreground">
										No salary payments recorded for this employee.
									</td>
								</tr>
							{:else}
								{#each dossier.payments as pay}
									<tr>
										<td class="px-4 py-3">
											<div class="font-mono text-xs font-semibold">{pay.transactionReference}</div>
											<div class="text-xs text-muted-foreground">{pay.payoutType || 'SalaryPayout'}</div>
										</td>
										<td class="px-4 py-3 text-xs">{formatMonthYear(pay.payrollMonth, pay.payrollYear)}</td>
										<td class="px-4 py-3 text-xs">{formatDate(pay.paymentDate)}</td>
										<td class="px-4 py-3 text-xs">
											{#if pay.bankAccountName || pay.cashAccountName}
												{pay.bankAccountName || pay.cashAccountName}
											{:else}
												<span class="italic text-muted-foreground">Awaiting Accountant</span>
											{/if}
										</td>
										<td class="px-4 py-3 text-right font-semibold">
											{formatMoney(pay.netSalary, p.currency)}
										</td>
										<td class="px-4 py-3">
											<Badge variant={paymentStatusVariant(pay.status)}>
												{paymentStatusLabel(pay.status)}
											</Badge>
										</td>
										<td class="px-4 py-3 text-right">
											<div class="inline-flex items-center gap-1.5">
												{#if canWriteHr($sessionUser?.role) && pay.status === 'PendingAccount'}
													<button
														type="button"
														onclick={() => handleCancelPayment(pay.id)}
														class="rounded border border-red-500/40 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 cursor-pointer"
													>
														Cancel
													</button>
												{/if}
												<button
													type="button"
													onclick={() => hrApi.openSalarySlipPdf(pay.id)}
													class="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium hover:bg-muted"
												>
													<FileText class="h-3.5 w-3.5" />
													Payslip
												</button>
											</div>
										</td>
									</tr>
								{/each}
							{/if}
						</tbody>
					</table>
				</div>
			</div>
		{:else}
			<div class="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
				<div class="overflow-x-auto">
					<table class="w-full text-left text-sm">
						<thead class="border-b bg-muted/50 text-xs text-muted-foreground">
							<tr>
								<th class="px-4 py-3 font-medium">Effective Date</th>
								<th class="px-4 py-3 font-medium text-right">Basic Salary Change</th>
								<th class="px-4 py-3 font-medium text-right">Incentive Change</th>
								<th class="px-4 py-3 font-medium">Reason</th>
								<th class="px-4 py-3 font-medium">Recorded</th>
							</tr>
						</thead>
						<tbody class="divide-y">
							{#if dossier.revisions.length === 0}
								<tr>
									<td colspan="5" class="px-4 py-8 text-center text-sm text-muted-foreground">
										No salary revisions logged yet.
									</td>
								</tr>
							{:else}
								{#each dossier.revisions as rev}
									<tr>
										<td class="px-4 py-3 text-xs font-medium">{formatDate(rev.effectiveDate)}</td>
										<td class="px-4 py-3 text-right text-xs">
											<span class="text-muted-foreground">{formatMoney(rev.oldBasicSalary, p.currency)}</span>
											<span class="mx-1">→</span>
											<span class="font-semibold">{formatMoney(rev.newBasicSalary, p.currency)}</span>
										</td>
										<td class="px-4 py-3 text-right text-xs">
											<span class="text-muted-foreground">{formatMoney(rev.oldMonthlyIncentive, p.currency)}</span>
											<span class="mx-1">→</span>
											<span class="font-semibold">{formatMoney(rev.newMonthlyIncentive, p.currency)}</span>
										</td>
										<td class="px-4 py-3 text-xs">{rev.reason}</td>
										<td class="px-4 py-3 text-xs text-muted-foreground">{formatDateTime(rev.createdAt)}</td>
									</tr>
								{/each}
							{/if}
						</tbody>
					</table>
				</div>
			</div>
		{/if}
	{/if}
</div>

<Modal
	open={editOpen}
	title="Revise Salary"
	onClose={() => (editOpen = false)}
>
	{#if editError}
		<div class="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
			{editError}
		</div>
	{/if}
	<form onsubmit={handleSaveRevision} class="space-y-4">
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="rev-basic" class="mb-1 block text-xs font-medium">New Basic Salary *</label>
				<input
					id="rev-basic"
					type="number"
					step="0.001"
					min="0"
					bind:value={editBasic}
					required
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
			<div>
				<label for="rev-inc" class="mb-1 block text-xs font-medium">New Monthly Incentive</label>
				<input
					id="rev-inc"
					type="number"
					step="0.001"
					min="0"
					bind:value={editIncentive}
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
		</div>
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="rev-date" class="mb-1 block text-xs font-medium">Effective Date *</label>
				<input
					id="rev-date"
					type="date"
					bind:value={editDate}
					required
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
			<div>
				<label for="rev-reason" class="mb-1 block text-xs font-medium">Revision Reason *</label>
				<input
					id="rev-reason"
					type="text"
					bind:value={editReason}
					required
					placeholder="e.g. Annual Appraisal / Promotion"
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
		</div>
		<div>
			<label for="rev-remarks" class="mb-1 block text-xs font-medium">Profile Remarks</label>
			<input
				id="rev-remarks"
				type="text"
				bind:value={editRemarks}
				class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
			/>
		</div>
		<div class="flex justify-end gap-2 border-t pt-4">
			<button type="button" onclick={() => (editOpen = false)} class="rounded-lg border px-4 py-2 text-sm">
				Cancel
			</button>
			<button
				type="submit"
				disabled={savingEdit}
				class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
			>
				{savingEdit ? 'Saving...' : 'Save Revision'}
			</button>
		</div>
	</form>
</Modal>

<Modal
	open={adjustOpen}
	title="Wallet Adjustment"
	onClose={() => (adjustOpen = false)}
>
	{#if adjError}
		<div class="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
			{adjError}
		</div>
	{/if}
	<form onsubmit={handleSaveAdjustment} class="space-y-4">
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<div>
				<label for="adj-type" class="mb-1 block text-xs font-medium">Adjustment Type *</label>
				<select
					id="adj-type"
					bind:value={adjType}
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				>
					<option value="ExtraIncentive">Extra Incentive / Bonus</option>
					<option value="Deduction">Deduction</option>
					<option value="OpeningBalance">Opening Balance</option>
					<option value="Adjustment">Manual Adjustment</option>
				</select>
			</div>
			<div>
				<label for="adj-amt" class="mb-1 block text-xs font-medium">Amount *</label>
				<input
					id="adj-amt"
					type="number"
					step="0.001"
					bind:value={adjAmount}
					required
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
			<div>
				<label for="adj-date" class="mb-1 block text-xs font-medium">Transaction Date</label>
				<input
					id="adj-date"
					type="date"
					bind:value={adjDate}
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
		</div>
		<div>
			<label for="adj-desc" class="mb-1 block text-xs font-medium">Description *</label>
			<input
				id="adj-desc"
				type="text"
				bind:value={adjDescription}
				required
				placeholder="Reason for bonus, deduction, or balance adjustment"
				class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
			/>
		</div>
		<div>
			<label for="adj-rem" class="mb-1 block text-xs font-medium">Remarks</label>
			<input
				id="adj-rem"
				type="text"
				bind:value={adjRemarks}
				class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
			/>
		</div>
		<div class="flex justify-end gap-2 border-t pt-4">
			<button type="button" onclick={() => (adjustOpen = false)} class="rounded-lg border px-4 py-2 text-sm">
				Cancel
			</button>
			<button
				type="submit"
				disabled={savingAdj}
				class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
			>
				{savingAdj ? 'Posting...' : 'Post Adjustment'}
			</button>
		</div>
	</form>
</Modal>

<RecordSalaryPaymentModal
	open={payOpen}
	staffOptions={staffOptionList}
	fixedProfileId={profileId}
	onClose={() => (payOpen = false)}
	onCreated={() => {
		banner = 'Salary payout request submitted to Accounts Portal.';
		loadDossier();
		void refreshNavBadges(true);
	}}
/>
