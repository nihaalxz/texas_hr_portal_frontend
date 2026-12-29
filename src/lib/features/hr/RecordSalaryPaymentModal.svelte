<script lang="ts">
	import { AlertCircle } from '@lucide/svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import SearchableSelect from '$lib/components/ui/SearchableSelect.svelte';
	import { todayIsoDate } from '$lib/formatters/date';
	import { formatMoney, formatSignedMoney } from '$lib/formatters/money';
	import { hrApi } from '$lib/features/hr/hrApi';
	import type { HrStaffDirectoryItem, SalaryPayment } from '$lib/types/hr';

	interface Props {
		open: boolean;
		staffOptions: HrStaffDirectoryItem[];
		fixedProfileId?: number | null;
		onClose: () => void;
		onCreated: (payment: SalaryPayment) => void;
	}

	let { open, staffOptions, fixedProfileId = null, onClose, onCreated }: Props = $props();

	const months = [
		'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
		'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
	];

	const now = new Date();

	let selectedProfileId = $state<number>(0);
	let payoutType = $state<'SalaryPayout' | 'Advance' | 'ExtraIncentive'>('SalaryPayout');
	let payrollMonth = $state(now.getMonth() + 1);
	let payrollYear = $state(now.getFullYear());
	let amount = $state('0');
	let paymentDate = $state(todayIsoDate());
	let remarks = $state('');

	let submitting = $state(false);
	let error = $state('');

	const configuredStaff = $derived(
		staffOptions.filter((s) => s.hasSalaryProfile && s.salaryProfileId)
	);

	const staffSelectOptions = $derived(
		configuredStaff.map((s) => ({
			id: s.salaryProfileId!,
			name: `${s.name} (${s.employeeCode})`,
			subtext: `${s.portalType} · Basic: ${formatMoney(s.basicSalary, s.currency)} · Wallet: ${formatSignedMoney(s.wallet, s.currency)}`
		}))
	);

	const selectedStaff = $derived(
		configuredStaff.find((s) => s.salaryProfileId === selectedProfileId) ?? null
	);

	const parsedAmount = $derived(Math.max(0, Number(amount) || 0));

	function applyProfileDefaults(profileId: number) {
		const item = configuredStaff.find((s) => s.salaryProfileId === profileId);
		if (!item) return;
		if (payoutType === 'ExtraIncentive') {
			amount = String(item.defaultMonthlyIncentive ?? 0);
		} else if (payoutType === 'SalaryPayout' && item.wallet < 0) {
			amount = Math.abs(item.wallet).toFixed(3);
		} else {
			amount = String(item.basicSalary ?? 0);
		}
	}

		$effect(() => {
		if (!open) return;
		error = '';
		payoutType = 'SalaryPayout';
		payrollMonth = now.getMonth() + 1;
		payrollYear = now.getFullYear();
		paymentDate = todayIsoDate();
		remarks = '';

		const initialId = fixedProfileId || configuredStaff[0]?.salaryProfileId || 0;
		selectedProfileId = initialId;
		if (initialId) applyProfileDefaults(initialId);
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!selectedProfileId) {
			error = 'Please select a staff member with an active salary profile.';
			return;
		}
		if (parsedAmount <= 0) {
			error = 'Amount must be greater than zero.';
			return;
		}
		error = '';
		submitting = true;
		try {
			const isExtraIncentive = payoutType === 'ExtraIncentive';
			const created = await hrApi.createPayment({
				salaryProfileId: selectedProfileId,
				payrollMonth: Number(payrollMonth),
				payrollYear: Number(payrollYear),
				basicSalary: isExtraIncentive ? 0 : parsedAmount,
				incentive: isExtraIncentive ? parsedAmount : 0,
				bonus: 0,
				allowance: 0,
				deduction: 0,
				paymentMethod: 'Unassigned',
				cashAccountId: null,
				bankAccountId: null,
				transactionReference: null,
				paymentDate,
				status: 'PendingAccount',
				remarks: remarks.trim() || null,
				payoutType
			});
			onCreated(created);
			onClose();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to record salary payment.';
		} finally {
			submitting = false;
		}
	}
</script>

<Modal {open} title="Record Payout" maxWidth="max-w-xl" {onClose}>
	{#if error}
		<div class="mb-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{/if}

	<form onsubmit={handleSubmit} class="space-y-4">
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="pay-staff" class="mb-1.5 block text-xs font-medium">Staff Member *</label>
				<SearchableSelect
					id="pay-staff"
					options={staffSelectOptions}
					bind:value={selectedProfileId}
					disabled={Boolean(fixedProfileId)}
					placeholder="-- Select Staff Member --"
					searchPlaceholder="Search staff name, code, portal..."
					onchange={(val) => {
						const id = Number(val);
						selectedProfileId = id;
						applyProfileDefaults(id);
					}}
				/>
			</div>

			<div>
				<label for="pay-type" class="mb-1.5 block text-xs font-medium">Payout Type</label>
				<select
					id="pay-type"
					bind:value={payoutType}
					onchange={() => applyProfileDefaults(selectedProfileId)}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				>
					<option value="SalaryPayout">Regular Salary</option>
					<option value="Advance">Salary Advance</option>
					<option value="ExtraIncentive">Extra Incentive</option>
				</select>
			</div>
		</div>

		{#if selectedStaff}
			<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-4 py-2.5 text-xs">
				<div class="flex items-center gap-2">
					<span class="text-muted-foreground">Wallet Balance:</span>
					<strong
						class={selectedStaff.wallet < 0
							? 'text-red-600 dark:text-red-400'
							: selectedStaff.wallet > 0
								? 'text-blue-600 dark:text-blue-400'
								: 'text-foreground'}
					>
						{formatSignedMoney(selectedStaff.wallet, selectedStaff.currency)}
					</strong>
					<span class="text-muted-foreground">({selectedStaff.walletStatus})</span>
				</div>
				{#if selectedStaff.wallet < 0 && payoutType !== 'ExtraIncentive'}
					<button
						type="button"
						onclick={() => (amount = Math.abs(selectedStaff.wallet).toFixed(3))}
						class="rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20 cursor-pointer"
					>
						Pay Full Owed ({formatMoney(Math.abs(selectedStaff.wallet), selectedStaff.currency)})
					</button>
				{/if}
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<div>
				<label for="pay-amount" class="mb-1.5 block text-xs font-medium">
					Amount ({selectedStaff?.currency || 'BHD'}) *
				</label>
				<input
					id="pay-amount"
					type="number"
					step="0.001"
					min="0.001"
					required
					bind:value={amount}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm font-semibold"
				/>
			</div>
			<div>
				<label for="pay-month" class="mb-1.5 block text-xs font-medium">Month</label>
				<select
					id="pay-month"
					bind:value={payrollMonth}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				>
					{#each months as label, idx}
						<option value={idx + 1}>{label}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="pay-year" class="mb-1.5 block text-xs font-medium">Year</label>
				<input
					id="pay-year"
					type="number"
					min="2020"
					max="2100"
					bind:value={payrollYear}
					required
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				/>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="pay-date" class="mb-1.5 block text-xs font-medium">Payment Date *</label>
				<input
					id="pay-date"
					type="date"
					bind:value={paymentDate}
					required
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				/>
			</div>
			<div>
				<label for="pay-remarks" class="mb-1.5 block text-xs font-medium">Remarks</label>
				<input
					id="pay-remarks"
					type="text"
					bind:value={remarks}
					placeholder="Optional note"
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				/>
			</div>
		</div>

		<div class="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs text-muted-foreground">
			Submitted to <span class="font-semibold text-foreground">Accounts Portal</span> for Bank/Cash account assignment and <span class="font-semibold text-foreground">Master Accountant</span> final approval.
		</div>

		<div class="flex justify-end gap-2.5 border-t border-border pt-4">
			<button
				type="button"
				onclick={onClose}
				class="h-9 rounded-xl border border-border px-4 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				Cancel
			</button>
			<button
				type="submit"
				disabled={submitting || !selectedProfileId}
				class="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50 cursor-pointer"
			>
				{submitting ? 'Submitting...' : 'Submit Payout Request'}
			</button>
		</div>
	</form>
</Modal>
