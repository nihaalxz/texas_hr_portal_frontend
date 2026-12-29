<script lang="ts">
	import { onMount } from 'svelte';
	import { Plus, FileText, AlertCircle, RefreshCw } from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import RecordSalaryPaymentModal from '$lib/features/hr/RecordSalaryPaymentModal.svelte';
	import { canWriteHr, sessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { refreshNavBadges } from '$lib/stores/nav-badges';
	import { formatMoney } from '$lib/formatters/money';
	import { formatDate, formatMonthYear } from '$lib/formatters/date';
	import type { HrStaffDirectoryItem, SalaryPayment } from '$lib/types/hr';

	let payments = $state<SalaryPayment[]>([]);
	let staffDirectory = $state<HrStaffDirectoryItem[]>([]);
	let loading = $state(true);
	let error = $state('');
	let banner = $state('');

	let filterStatus = $state('');
	let filterPortal = $state('');
	let filterSource = $state('');
	let filterMonth = $state('');
	let filterYear = $state('');

	let payModalOpen = $state(false);

	function paymentSourceName(p: SalaryPayment): string {
		return (p.bankAccountName || p.cashAccountName || '').trim();
	}

	const availableSourceNames = $derived.by(() => {
		const names = new Set<string>();
		for (const p of payments) {
			const name = paymentSourceName(p);
			if (name) names.add(name);
		}
		return Array.from(names).sort((a, b) => a.localeCompare(b));
	});

	const hasUnassignedSource = $derived(
		payments.some((p) => !paymentSourceName(p))
	);

	const filteredPayments = $derived.by(() => {
		if (!filterSource) return payments;
		if (filterSource === '__unassigned__') {
			return payments.filter((p) => !paymentSourceName(p));
		}
		if (filterSource.startsWith('__method__:')) {
			const method = filterSource.slice('__method__:'.length);
			return payments.filter((p) => p.paymentMethod === method);
		}
		return payments.filter((p) => paymentSourceName(p) === filterSource);
	});

	const totalPaidAmount = $derived(
		filteredPayments.filter((p) => p.status === 'Paid').reduce((sum, p) => sum + p.netSalary, 0)
	);
	const totalPendingAmount = $derived(
		filteredPayments
			.filter((p) => p.status === 'Pending' || p.status === 'PendingAccount')
			.reduce((sum, p) => sum + p.netSalary, 0)
	);
	const hasActiveFilters = $derived(
		Boolean(filterStatus || filterPortal || filterSource || filterMonth || filterYear)
	);

	async function loadPayments() {
		loading = true;
		error = '';
		try {
			const [pays, staff] = await Promise.all([
				hrApi.getPayments({
					status: filterStatus || undefined,
					portalType: filterPortal || undefined,
					month: filterMonth ? Number(filterMonth) : null,
					year: filterYear ? Number(filterYear) : null
				}),
				staffDirectory.length === 0 ? hrApi.getStaffDirectory() : Promise.resolve(staffDirectory)
			]);
			payments = pays;
			staffDirectory = staff;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to load salary payments.';
		} finally {
			loading = false;
		}
	}

	onMount(loadPayments);

	async function cancelPayment(id: number) {
		try {
			await hrApi.updatePaymentStatus(id, 'Cancelled');
			banner = `Payout #${id} cancelled.`;
			await loadPayments();
			void refreshNavBadges(true);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to cancel payout.';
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
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<h1 class="text-2xl font-bold tracking-tight">Payouts</h1>
		<div class="flex items-center gap-2.5">
			<button
				type="button"
				onclick={loadPayments}
				class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				<RefreshCw class="h-3.5 w-3.5" />
				Refresh
			</button>
			{#if canWriteHr($sessionUser?.role)}
				<button
					type="button"
					onclick={() => (payModalOpen = true)}
					class="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-95 cursor-pointer"
				>
					<Plus class="h-3.5 w-3.5" />
					Record Payout
				</button>
			{/if}
		</div>
	</div>

	{#if banner}
		<div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
			{banner}
		</div>
	{/if}

	<div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
		<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
			<div class="text-xs text-muted-foreground">Records</div>
			<div class="mt-2 text-2xl font-bold">{filteredPayments.length}</div>
		</div>
		<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
			<div class="text-xs text-muted-foreground">Paid</div>
			<div class="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
				{formatMoney(totalPaidAmount)}
			</div>
		</div>
		<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
			<div class="text-xs text-muted-foreground">Pending</div>
			<div class="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
				{formatMoney(totalPendingAmount)}
			</div>
		</div>
	</div>

	<div class="rounded-2xl border border-border bg-card p-4 shadow-xs">
		<div class="flex flex-wrap items-center gap-3">
			<select
				id="pf-status"
				aria-label="Filter by status"
				bind:value={filterStatus}
				onchange={loadPayments}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="">All Statuses</option>
				<option value="PendingAccount">Needs Account</option>
				<option value="Pending">Pending Approval</option>
				<option value="Paid">Paid</option>
				<option value="Cancelled">Cancelled</option>
			</select>

			<select
				id="pf-portal"
				aria-label="Filter by portal"
				bind:value={filterPortal}
				onchange={loadPayments}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="">All Portals</option>
				<option value="Account">Accounts</option>
				<option value="Sales">Sales</option>
				<option value="Operational">Operations</option>
				<option value="Other">Other</option>
			</select>

			<select
				id="pf-source"
				aria-label="Filter by source"
				bind:value={filterSource}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="">All Sources</option>
				<optgroup label="By Payment Type">
					<option value="__method__:Bank Account">All Bank Accounts</option>
					<option value="__method__:Cash Account">All Cash Accounts</option>
					{#if hasUnassignedSource}
						<option value="__unassigned__">Awaiting Accountant</option>
					{/if}
				</optgroup>
				{#if availableSourceNames.length > 0}
					<optgroup label="Accounts">
						{#each availableSourceNames as src}
							<option value={src}>{src}</option>
						{/each}
					</optgroup>
				{/if}
			</select>

			<input
				id="pf-month"
				type="number"
				min="1"
				max="12"
				placeholder="Month"
				aria-label="Filter by month"
				bind:value={filterMonth}
				class="h-9 w-24 rounded-xl border border-border bg-background px-3 text-xs"
			/>

			<input
				id="pf-year"
				type="number"
				min="2020"
				max="2100"
				placeholder="Year"
				aria-label="Filter by year"
				bind:value={filterYear}
				class="h-9 w-28 rounded-xl border border-border bg-background px-3 text-xs"
			/>

			<button
				type="button"
				onclick={loadPayments}
				class="h-9 rounded-xl bg-secondary px-4 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				Apply
			</button>

			{#if hasActiveFilters}
				<button
					type="button"
					onclick={() => {
						filterStatus = '';
						filterPortal = '';
						filterSource = '';
						filterMonth = '';
						filterYear = '';
						loadPayments();
					}}
					class="h-9 rounded-xl border border-border px-3 text-xs font-semibold hover:bg-muted cursor-pointer"
				>
					Reset
				</button>
			{/if}
		</div>
	</div>

	{#if error}
		<div class="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{/if}

	<div class="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-border bg-muted/40 text-xs text-muted-foreground">
					<tr>
						<th class="px-5 py-3.5 font-medium">Employee</th>
						<th class="px-5 py-3.5 font-medium">Reference / Type</th>
						<th class="px-5 py-3.5 font-medium">Period</th>
						<th class="px-5 py-3.5 font-medium">Date</th>
						<th class="px-5 py-3.5 font-medium">Source</th>
						<th class="px-5 py-3.5 font-medium text-right">Net Amount</th>
						<th class="px-5 py-3.5 font-medium">Status</th>
						<th class="px-5 py-3.5 font-medium text-right">Actions</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border/60">
					{#if loading}
						<tr>
							<td colspan="8" class="px-5 py-12 text-center text-muted-foreground">Loading payouts...</td>
						</tr>
					{:else if filteredPayments.length === 0}
						<tr>
							<td colspan="8" class="px-5 py-12 text-center text-muted-foreground">
								No salary payouts match the current filters.
							</td>
						</tr>
					{:else}
						{#each filteredPayments as pay}
							<tr class="hover:bg-muted/20 transition-colors">
								<td class="px-5 py-4">
									<a href={`/staff/${pay.salaryProfileId}`} class="font-medium hover:text-primary hover:underline">
										{pay.employeeName}
									</a>
									<div class="text-xs text-muted-foreground">
										{pay.portalType} · {pay.employeeCode}
									</div>
								</td>
								<td class="px-5 py-4">
									<div class="font-mono text-xs">{pay.transactionReference}</div>
									<div class="text-[11px] text-muted-foreground">{pay.payoutType || 'SalaryPayout'}</div>
								</td>
								<td class="px-5 py-4 text-xs">{formatMonthYear(pay.payrollMonth, pay.payrollYear)}</td>
								<td class="px-5 py-4 text-xs">{formatDate(pay.paymentDate)}</td>
								<td class="px-5 py-4 text-xs">
									{#if pay.bankAccountName || pay.cashAccountName}
										{pay.bankAccountName || pay.cashAccountName}
									{:else}
										<span class="italic text-muted-foreground">Awaiting Accountant</span>
									{/if}
								</td>
								<td class="px-5 py-4 text-right font-semibold">{formatMoney(pay.netSalary)}</td>
								<td class="px-5 py-4">
									<Badge variant={paymentStatusVariant(pay.status)}>
										{paymentStatusLabel(pay.status)}
									</Badge>
								</td>
								<td class="px-5 py-4 text-right">
									<div class="inline-flex items-center gap-2">
										{#if canWriteHr($sessionUser?.role) && pay.status === 'PendingAccount'}
											<button
												type="button"
												onclick={() => cancelPayment(pay.id)}
												class="rounded-lg border border-red-500/40 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 cursor-pointer"
											>
												Cancel
											</button>
										{/if}
										<button
											type="button"
											onclick={() => hrApi.openSalarySlipPdf(pay.id)}
											class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer"
										>
											<FileText class="h-3.5 w-3.5" />
											PDF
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
</div>

<RecordSalaryPaymentModal
	open={payModalOpen}
	staffOptions={staffDirectory}
	onClose={() => (payModalOpen = false)}
	onCreated={() => {
		banner = 'Salary payout request submitted to Accounts Portal.';
		loadPayments();
		void refreshNavBadges(true);
	}}
/>
