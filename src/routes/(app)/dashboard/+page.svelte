<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Users,
		Wallet,
		Calculator,
		AlertCircle,
		FileText,
		RefreshCw
	} from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import RunAccrualModal from '$lib/features/hr/RunAccrualModal.svelte';
	import { canWriteHr, sessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { formatMoney } from '$lib/formatters/money';
	import { formatDate, formatMonthYear } from '$lib/formatters/date';
	import type { HrDashboardResponse, RunMonthlyAccrualResponse } from '$lib/types/hr';

	let dashboard = $state<HrDashboardResponse | null>(null);
	let loading = $state(true);
	let error = $state('');
	let accrualOpen = $state(false);
	let banner = $state('');

	async function loadDashboard() {
		loading = true;
		error = '';
		try {
			dashboard = await hrApi.getDashboard();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to load HR dashboard.';
		} finally {
			loading = false;
		}
	}

	onMount(loadDashboard);

	function handleAccrualCompleted(res: RunMonthlyAccrualResponse) {
		banner = `Posted monthly accrual for ${formatMonthYear(res.payrollMonth, res.payrollYear)}: ${res.accruedCount} staff credited (${formatMoney(res.totalAccruedAmount)}).`;
		loadDashboard();
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<h1 class="text-2xl font-bold tracking-tight">Overview</h1>
		<div class="flex items-center gap-2.5">
			<button
				type="button"
				onclick={loadDashboard}
				class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				<RefreshCw class="h-3.5 w-3.5" />
				Refresh
			</button>
			{#if canWriteHr($sessionUser?.role)}
				<button
					type="button"
					onclick={() => (accrualOpen = true)}
					class="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-95 cursor-pointer"
				>
					<Calculator class="h-3.5 w-3.5" />
					Run Monthly Accrual
				</button>
			{/if}
		</div>
	</div>

	{#if banner}
		<div class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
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
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{#each [1, 2, 3, 4] as _}
				<div class="h-28 animate-pulse rounded-xl border bg-card"></div>
			{/each}
		</div>
	{:else if dashboard}
		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
			<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
				<div class="flex items-center justify-between text-xs font-medium text-muted-foreground">
					<span>Monthly Payroll</span>
					<Wallet class="h-4 w-4 text-primary" />
				</div>
				<div class="mt-2.5 text-2xl font-bold">{formatMoney(dashboard.monthlyPayrollCommitment)}</div>
				<div class="mt-1.5 text-xs text-muted-foreground">
					{dashboard.activeSalaryProfiles} active · {dashboard.totalDirectoryStaff} staff
				</div>
			</div>

			<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
				<div class="flex items-center justify-between text-xs font-medium text-muted-foreground">
					<span>Owed to Staff</span>
					<Badge variant="danger">{dashboard.owedStaffCount} staff</Badge>
				</div>
				<div class="mt-2.5 text-2xl font-bold text-red-600 dark:text-red-400">
					{formatMoney(dashboard.totalOwedToStaff)}
				</div>
			</div>

			<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
				<div class="flex items-center justify-between text-xs font-medium text-muted-foreground">
					<span>Advances</span>
					<Badge variant="info">{dashboard.advanceStaffCount} staff</Badge>
				</div>
				<div class="mt-2.5 text-2xl font-bold text-blue-600 dark:text-blue-400">
					{formatMoney(dashboard.totalAdvancesPaid)}
				</div>
				<div class="mt-1.5 text-xs text-muted-foreground">
					{dashboard.settledStaffCount} settled
				</div>
			</div>

			<div class="rounded-2xl border border-border bg-card p-5 shadow-xs">
				<div class="flex items-center justify-between text-xs font-medium text-muted-foreground">
					<span>Unconfigured Staff</span>
					<Users class="h-4 w-4 text-amber-500" />
				</div>
				<div class="mt-2.5 text-2xl font-bold">{dashboard.unconfiguredStaffCount}</div>
			</div>
		</div>

		<section class="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
			<div class="flex items-center justify-between border-b border-border px-6 py-4">
				<h2 class="text-base font-semibold">Recent Payouts</h2>
				<a href="/payments" class="text-xs font-medium text-primary hover:underline">
					View All
				</a>
			</div>

			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead class="border-b border-border bg-muted/40 text-xs text-muted-foreground">
						<tr>
							<th class="px-5 py-3.5 font-medium">Employee</th>
							<th class="px-5 py-3.5 font-medium">Portal</th>
							<th class="px-5 py-3.5 font-medium">Period</th>
							<th class="px-5 py-3.5 font-medium">Date</th>
							<th class="px-5 py-3.5 font-medium text-right">Net Amount</th>
							<th class="px-5 py-3.5 font-medium">Status</th>
							<th class="px-5 py-3.5 font-medium text-right">Payslip</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-border/60">
						{#if dashboard.recentPayments.length === 0}
							<tr>
								<td colspan="7" class="px-5 py-10 text-center text-sm text-muted-foreground">
									No salary payments recorded yet.
								</td>
							</tr>
						{:else}
							{#each dashboard.recentPayments as pay}
								<tr class="hover:bg-muted/20 transition-colors">
									<td class="px-5 py-3.5">
										<a
											href={`/staff/${pay.salaryProfileId}`}
											class="font-medium text-foreground hover:text-primary hover:underline"
										>
											{pay.employeeName}
										</a>
										<div class="text-xs text-muted-foreground">{pay.employeeCode}</div>
									</td>
									<td class="px-5 py-3.5 text-xs">{pay.portalType}</td>
									<td class="px-5 py-3.5 text-xs">{formatMonthYear(pay.payrollMonth, pay.payrollYear)}</td>
									<td class="px-5 py-3.5 text-xs">{formatDate(pay.paymentDate)}</td>
									<td class="px-5 py-3.5 text-right font-semibold">{formatMoney(pay.netSalary)}</td>
									<td class="px-5 py-3.5">
										<Badge
											variant={pay.status === 'Paid'
												? 'success'
												: pay.status === 'Cancelled'
													? 'danger'
													: 'warning'}
										>
											{pay.status}
										</Badge>
									</td>
									<td class="px-5 py-3.5 text-right">
										<button
											type="button"
											onclick={() => hrApi.openSalarySlipPdf(pay.id)}
											class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer"
										>
											<FileText class="h-3.5 w-3.5" />
											PDF
										</button>
									</td>
								</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>

<RunAccrualModal
	open={accrualOpen}
	onClose={() => (accrualOpen = false)}
	onCompleted={handleAccrualCompleted}
/>
