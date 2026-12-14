<script lang="ts">
	import { AlertCircle } from '@lucide/svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { todayIsoDate } from '$lib/formatters/date';
	import { hrApi } from '$lib/features/hr/hrApi';
	import type { HrStaffDirectoryItem, SalaryProfile } from '$lib/types/hr';

	interface Props {
		open: boolean;
		prefillStaff?: HrStaffDirectoryItem | null;
		onClose: () => void;
		onCreated: (profile: SalaryProfile) => void;
	}

	let { open, prefillStaff = null, onClose, onCreated }: Props = $props();

	let portalType = $state('Other');
	let portalUserId = $state(0);
	let employeeName = $state('');
	let employeeEmail = $state('');
	let employeeCode = $state('');
	let designation = $state('');
	let basicSalary = $state('0');
	let defaultMonthlyIncentive = $state('0');
	let openingBalance = $state('0');
	let currency = $state('BHD');
	let effectiveFrom = $state(todayIsoDate());
	let remarks = $state('');
	let submitting = $state(false);
	let error = $state('');

	$effect(() => {
		if (!open) return;
		error = '';
		if (prefillStaff) {
			portalType = prefillStaff.portalType;
			portalUserId = prefillStaff.portalUserId;
			employeeName = prefillStaff.name;
			employeeEmail = prefillStaff.email;
			employeeCode = prefillStaff.employeeCode || '';
			designation = prefillStaff.designation || prefillStaff.portalRole || '';
		} else {
			portalType = 'Other';
			portalUserId = 0;
			employeeName = '';
			employeeEmail = '';
			employeeCode = '';
			designation = '';
		}
		basicSalary = '0';
		defaultMonthlyIncentive = '0';
		openingBalance = '0';
		currency = 'BHD';
		effectiveFrom = todayIsoDate();
		remarks = '';
	});

	const isPortalLinked = $derived(Boolean(prefillStaff));

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		submitting = true;
		try {
			const created = await hrApi.createProfile({
				portalType,
				portalUserId: isPortalLinked ? portalUserId : 0,
				employeeCode: employeeCode.trim() || null,
				basicSalary: Number(basicSalary) || 0,
				defaultMonthlyIncentive: Number(defaultMonthlyIncentive) || 0,
				currency: currency.trim() || 'BHD',
				effectiveFrom,
				remarks: remarks.trim() || null,
				openingBalance: Number(openingBalance) || 0,
				employeeName: isPortalLinked ? null : employeeName.trim(),
				employeeEmail: isPortalLinked ? null : employeeEmail.trim() || null,
				designation: designation.trim() || null
			});
			onCreated(created);
			onClose();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create salary profile.';
		} finally {
			submitting = false;
		}
	}
</script>

<Modal
	{open}
	title={isPortalLinked ? `Configure Salary · ${prefillStaff?.name}` : 'Add External Staff'}
	maxWidth="max-w-xl"
	{onClose}
>
	{#if error}
		<div class="mb-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{/if}

	<form onsubmit={handleSubmit} class="space-y-4">
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="sp-portal" class="mb-1 block text-xs font-medium">Portal / Category</label>
				<input
					id="sp-portal"
					type="text"
					value={portalType}
					readonly
					class="w-full rounded-lg border bg-muted px-3 py-2 text-sm text-muted-foreground"
				/>
			</div>
			<div>
				<label for="sp-code" class="mb-1 block text-xs font-medium">Employee Code (optional)</label>
				<input
					id="sp-code"
					type="text"
					bind:value={employeeCode}
					placeholder="Auto-generated if blank"
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
		</div>

		{#if !isPortalLinked}
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label for="sp-name" class="mb-1 block text-xs font-medium">Full Name *</label>
					<input
						id="sp-name"
						type="text"
						bind:value={employeeName}
						required
						placeholder="Staff member name"
						class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
					/>
				</div>
				<div>
					<label for="sp-email" class="mb-1 block text-xs font-medium">Email</label>
					<input
						id="sp-email"
						type="email"
						bind:value={employeeEmail}
						placeholder="name@texastravels.com"
						class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
					/>
				</div>
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="sp-designation" class="mb-1 block text-xs font-medium">Designation</label>
				<input
					id="sp-designation"
					type="text"
					bind:value={designation}
					placeholder="e.g. Travel Consultant"
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
			<div>
				<label for="sp-effective" class="mb-1 block text-xs font-medium">Effective From *</label>
				<input
					id="sp-effective"
					type="date"
					bind:value={effectiveFrom}
					required
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<div>
				<label for="sp-basic" class="mb-1 block text-xs font-medium">Basic Salary ({currency}) *</label>
				<input
					id="sp-basic"
					type="number"
					step="0.001"
					min="0"
					bind:value={basicSalary}
					required
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
			<div>
				<label for="sp-inc" class="mb-1 block text-xs font-medium">Monthly Incentive ({currency})</label>
				<input
					id="sp-inc"
					type="number"
					step="0.001"
					min="0"
					bind:value={defaultMonthlyIncentive}
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
			</div>
			<div>
				<label for="sp-open" class="mb-1 block text-xs font-medium">Opening Wallet ({currency})</label>
				<input
					id="sp-open"
					type="number"
					step="0.001"
					bind:value={openingBalance}
					class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
				/>
				<p class="mt-1 text-[11px] text-muted-foreground">Negative = owed, Positive = advance</p>
			</div>
		</div>

		<div>
			<label for="sp-remarks" class="mb-1 block text-xs font-medium">Remarks</label>
			<textarea
				id="sp-remarks"
				rows="2"
				bind:value={remarks}
				placeholder="Optional contract or compensation notes"
				class="w-full rounded-lg border bg-background px-3 py-2 text-sm"
			></textarea>
		</div>

		<div class="flex justify-end gap-2 border-t pt-4">
			<button
				type="button"
				onclick={onClose}
				class="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted"
			>
				Cancel
			</button>
			<button
				type="submit"
				disabled={submitting}
				class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
			>
				{submitting ? 'Saving...' : 'Create Salary Profile'}
			</button>
		</div>
	</form>
</Modal>
