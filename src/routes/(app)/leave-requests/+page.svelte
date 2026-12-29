<script lang="ts">
	import { onMount } from 'svelte';
	import {
		AlertCircle,
		CalendarOff,
		CheckCircle2,
		FileText,
		Plus,
		RefreshCw,
		Search,
		Upload,
		XCircle
	} from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import WalletReadWriteDrawer from '$lib/features/hr/WalletReadWriteDrawer.svelte';
	import { canWriteHr, sessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { refreshNavBadges } from '$lib/stores/nav-badges';
	import { formatDate, todayIsoDate } from '$lib/formatters/date';
	import { formatMoney, formatSignedMoney } from '$lib/formatters/money';
	import type { HrStaffDirectoryItem, LeaveRequest } from '$lib/types/hr';

	let requests = $state<LeaveRequest[]>([]);
	let staffDirectory = $state<HrStaffDirectoryItem[]>([]);
	let loading = $state(true);
	let error = $state('');
	let banner = $state('');

	// Filters
	let filterStatus = $state('');
	let filterPortal = $state('all');
	let filterLeaveType = $state('all');
	let filterDuration = $state('all');
	let search = $state('');

	// Create / Extend Leave modal
	let createOpen = $state(false);
	let extendingFromId = $state<number | null>(null);
	let selectedStaffKey = $state('');
	let leaveType = $state<'medical' | 'non_medical'>('medical');
	let durationType = $state<'half_day' | 'full_day' | 'custom'>('full_day');
	let halfDaySession = $state<'morning' | 'afternoon'>('morning');
	let startDate = $state(todayIsoDate());
	let endDate = $state(todayIsoDate());
	let customDays = $state('1');
	let description = $state('');
	let proofFiles = $state<File[]>([]);
	let approveImmediately = $state(false);
	let deductOnCreate = $state(false);
	let createImpactType = $state<'Deduction' | 'Adjustment' | 'ExtraIncentive'>('Deduction');
	let createImpactAmount = $state('0');
	let createWalletRemarks = $state('');
	let createSubmitting = $state(false);
	let createError = $state('');

	// Review / Approve / Reject modal
	let reviewOpen = $state(false);
	let reviewingItem = $state<LeaveRequest | null>(null);
	let reviewAction = $state<'Approved' | 'Rejected'>('Approved');
	let reviewRemarks = $state('');
	let reviewDeductWallet = $state(false);
	let reviewAdjustmentType = $state<'Deduction' | 'Adjustment' | 'ExtraIncentive'>('Deduction');
	let reviewWalletAmount = $state('0');
	let reviewWalletRemarks = $state('');
	let reviewSubmitting = $state(false);
	let reviewError = $state('');

	// Wallet Read/Write Drawer
	let walletDrawerOpen = $state(false);
	let walletProfileId = $state<number | null>(null);
	let walletStaffName = $state('');

	function staffKey(s: HrStaffDirectoryItem): string {
		return `${s.portalType}:${s.portalUserId}:${s.salaryProfileId ?? 0}`;
	}

	const selectedStaff = $derived(
		staffDirectory.find((s) => staffKey(s) === selectedStaffKey) ?? null
	);

	const reviewingStaff = $derived.by(() => {
		if (!reviewingItem) return null;
		return (
			staffDirectory.find(
				(s) =>
					(reviewingItem?.salaryProfileId && s.salaryProfileId === reviewingItem.salaryProfileId) ||
					(s.portalType.toLowerCase() === reviewingItem?.portalType.toLowerCase() &&
						s.portalUserId === reviewingItem?.portalUserId)
			) ?? null
		);
	});

	const computedDays = $derived.by(() => {
		if (durationType === 'half_day') return 0.5;
		if (durationType === 'full_day') return 1.0;
		const parsed = Number(customDays);
		return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
	});

	const hasActiveFilters = $derived(
		Boolean(
			search.trim() ||
				filterPortal !== 'all' ||
				filterLeaveType !== 'all' ||
				filterDuration !== 'all' ||
				filterStatus
		)
	);

	function calcSuggestedDeduction(basicSalary: number | undefined, days: number): string {
		const daily = (basicSalary ?? 0) / 30;
		return (daily * days).toFixed(3);
	}

	function syncCustomDaysFromDates() {
		if (durationType !== 'custom' || !startDate || !endDate) return;
		const s = new Date(startDate);
		const e = new Date(endDate);
		if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e >= s) {
			const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
			customDays = String(diff);
			if (selectedStaff) {
				createImpactAmount = calcSuggestedDeduction(selectedStaff.basicSalary, diff);
			}
		}
	}

	async function loadAll() {
		loading = true;
		error = '';
		try {
			const [reqs, staff] = await Promise.all([
				hrApi.getLeaveRequests({
					status: filterStatus || undefined,
					portalType: filterPortal === 'all' ? undefined : filterPortal,
					leaveType: filterLeaveType === 'all' ? undefined : filterLeaveType,
					durationType: filterDuration === 'all' ? undefined : filterDuration,
					search: search.trim() || undefined
				}),
				staffDirectory.length === 0 ? hrApi.getStaffDirectory() : Promise.resolve(staffDirectory)
			]);
			requests = reqs;
			staffDirectory = staff;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to load leave requests.';
		} finally {
			loading = false;
		}
	}

	onMount(loadAll);

	function nextDayIso(dateValue: string | null | undefined): string {
		const raw = (dateValue ?? '').slice(0, 10);
		const parts = raw.split('-').map(Number);
		if (parts.length !== 3 || parts.some(Number.isNaN)) return todayIsoDate();
		const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1));
		return dt.toISOString().slice(0, 10);
	}

	function openCreateModal() {
		createError = '';
		extendingFromId = null;
		selectedStaffKey = staffDirectory[0] ? staffKey(staffDirectory[0]) : '';
		leaveType = 'medical';
		durationType = 'full_day';
		halfDaySession = 'morning';
		startDate = todayIsoDate();
		endDate = todayIsoDate();
		customDays = '1';
		description = '';
		proofFiles = [];
		approveImmediately = false;
		deductOnCreate = false;
		createImpactType = 'Deduction';
		createImpactAmount = calcSuggestedDeduction(staffDirectory[0]?.basicSalary, 1);
		createWalletRemarks = '';
		createOpen = true;
	}

	function openExtendModal(item: LeaveRequest) {
		const matched = staffDirectory.find(
			(s) =>
				(item.salaryProfileId && s.salaryProfileId === item.salaryProfileId) ||
				(s.portalType.toLowerCase() === item.portalType.toLowerCase() &&
					s.portalUserId === item.portalUserId)
		);
		const nextDay = nextDayIso(item.endDate || item.startDate);
		createError = '';
		extendingFromId = item.id;
		selectedStaffKey = matched ? staffKey(matched) : (staffDirectory[0] ? staffKey(staffDirectory[0]) : '');
		leaveType = item.leaveType === 'non_medical' ? 'non_medical' : 'medical';
		durationType = 'half_day';
		halfDaySession = 'morning';
		startDate = nextDay;
		endDate = nextDay;
		customDays = '1';
		description = `Extended from Leave #${item.id}${item.description ? ` — ${item.description}` : ''}`;
		proofFiles = [];
		approveImmediately = true;
		deductOnCreate = Boolean(matched?.hasSalaryProfile);
		createImpactType = 'Deduction';
		createImpactAmount = calcSuggestedDeduction(matched?.basicSalary, 0.5);
		createWalletRemarks = `Extended from Leave #${item.id}`;
		createOpen = true;
	}

	function handleProofFileChange(e: Event & { currentTarget: HTMLInputElement }) {
		const files = Array.from(e.currentTarget.files ?? []);
		proofFiles = [...proofFiles, ...files];
		e.currentTarget.value = '';
	}

	function removeProofFile(idx: number) {
		proofFiles = proofFiles.filter((_, i) => i !== idx);
	}

	async function handleCreateSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!selectedStaff) {
			createError = 'Please select a staff member.';
			return;
		}
		createError = '';
		createSubmitting = true;
		try {
			const fd = new FormData();
			fd.set('portalType', selectedStaff.portalType);
			fd.set('portalUserId', String(selectedStaff.portalUserId));
			if (selectedStaff.salaryProfileId) {
				fd.set('salaryProfileId', String(selectedStaff.salaryProfileId));
			}
			fd.set('staffName', selectedStaff.name);
			fd.set('staffEmail', selectedStaff.email || '');
			if (selectedStaff.employeeCode) fd.set('employeeCode', selectedStaff.employeeCode);
			fd.set('leaveType', leaveType);
			fd.set('durationType', durationType);
			if (durationType === 'half_day') fd.set('halfDaySession', halfDaySession);
			fd.set('startDate', startDate);
			fd.set('endDate', durationType === 'custom' ? endDate : startDate);
			fd.set('totalDays', String(computedDays));
			fd.set('description', description.trim());
			fd.set('approveImmediately', String(approveImmediately));
			fd.set('deductFromWallet', String(deductOnCreate));
			if (deductOnCreate) {
				fd.set('walletAdjustmentType', createImpactType);
				fd.set('walletImpactAmount', String(Number(createImpactAmount) || 0));
				if (createWalletRemarks.trim()) fd.set('walletRemarks', createWalletRemarks.trim());
			}
			for (const f of proofFiles) {
				fd.append('proofs', f);
			}

			await hrApi.createLeaveRequest(fd);
			createOpen = false;
			banner = `Leave request saved for ${selectedStaff.name}.`;
			staffDirectory = await hrApi.getStaffDirectory();
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			createError = err instanceof Error ? err.message : 'Failed to create leave request.';
		} finally {
			createSubmitting = false;
		}
	}

	function openReviewModal(item: LeaveRequest, defaultStatus: 'Approved' | 'Rejected') {
		reviewingItem = item;
		reviewAction = defaultStatus;
		reviewRemarks = item.reviewRemarks || '';
		reviewDeductWallet = defaultStatus === 'Approved' && item.leaveType === 'non_medical' && Boolean(item.salaryProfileId);
		reviewAdjustmentType = 'Deduction';
		const matched = staffDirectory.find(
			(s) =>
				(item.salaryProfileId && s.salaryProfileId === item.salaryProfileId) ||
				(s.portalType.toLowerCase() === item.portalType.toLowerCase() &&
					s.portalUserId === item.portalUserId)
		);
		reviewWalletAmount = calcSuggestedDeduction(matched?.basicSalary, item.totalDays);
		reviewWalletRemarks = '';
		reviewError = '';
		reviewOpen = true;
	}

	async function handleReviewSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!reviewingItem) return;
		reviewError = '';
		reviewSubmitting = true;
		try {
			await hrApi.reviewLeaveRequest(reviewingItem.id, {
				status: reviewAction,
				reviewRemarks: reviewRemarks.trim() || null,
				deductFromWallet: reviewAction === 'Approved' && reviewDeductWallet,
				walletAdjustmentType: reviewAdjustmentType,
				walletImpactAmount: reviewAction === 'Approved' && reviewDeductWallet ? Number(reviewWalletAmount) || 0 : 0,
				walletRemarks: reviewWalletRemarks.trim() || null
			});
			reviewOpen = false;
			banner = `Leave request #${reviewingItem.id} marked as ${reviewAction}.`;
			staffDirectory = await hrApi.getStaffDirectory();
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			reviewError = err instanceof Error ? err.message : 'Failed to process leave request.';
		} finally {
			reviewSubmitting = false;
		}
	}

	function openWalletDrawer(profileId: number | null | undefined, name: string) {
		walletProfileId = profileId ?? null;
		walletStaffName = name;
		walletDrawerOpen = true;
	}

	function leaveTypeLabel(t: string): string {
		return t === 'medical' ? 'Medical' : 'Non-Medical';
	}

	function durationLabel(item: LeaveRequest): string {
		if (item.durationType === 'half_day') {
			return `Half Day (${item.halfDaySession || 'morning'})`;
		}
		if (item.durationType === 'full_day') {
			return 'Full Day';
		}
		return `Custom (${item.totalDays}d)`;
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<h1 class="text-2xl font-bold tracking-tight">Leave Requests</h1>
		<div class="flex items-center gap-2.5">
			<button
				type="button"
				onclick={loadAll}
				class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				<RefreshCw class="h-3.5 w-3.5" />
				Refresh
			</button>
			{#if canWriteHr($sessionUser?.role)}
				<button
					type="button"
					onclick={openCreateModal}
					class="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-95 cursor-pointer"
				>
					<Plus class="h-3.5 w-3.5" />
					Apply Leave
				</button>
			{/if}
		</div>
	</div>

	{#if banner}
		<div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
			{banner}
		</div>
	{/if}

	<div class="rounded-2xl border border-border bg-card p-4 shadow-xs">
		<div class="flex flex-wrap items-center gap-3">
			<div class="relative min-w-[220px] flex-1">
				<Search class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
				<input
					id="lr-search"
					type="text"
					bind:value={search}
					onkeydown={(e) => e.key === 'Enter' && loadAll()}
					placeholder="Search staff, description..."
					aria-label="Search leave requests"
					class="h-9 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
				/>
			</div>

			<select
				id="lr-portal"
				aria-label="Filter by portal"
				bind:value={filterPortal}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="all">All Portals</option>
				<option value="Account">Accounts</option>
				<option value="Sales">Sales</option>
				<option value="Operational">Operations</option>
				<option value="Other">Other</option>
			</select>

			<select
				id="lr-type"
				aria-label="Filter by leave type"
				bind:value={filterLeaveType}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="all">All Types</option>
				<option value="medical">Medical</option>
				<option value="non_medical">Non-Medical</option>
			</select>

			<select
				id="lr-dur"
				aria-label="Filter by duration"
				bind:value={filterDuration}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="all">All Durations</option>
				<option value="half_day">Half Day</option>
				<option value="full_day">Full Day</option>
				<option value="custom">Custom</option>
			</select>

			<select
				id="lr-status"
				aria-label="Filter by status"
				bind:value={filterStatus}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="">All Statuses</option>
				<option value="Pending">Pending</option>
				<option value="Approved">Approved</option>
				<option value="Rejected">Rejected</option>
				<option value="Cancelled">Cancelled</option>
			</select>

			{#if hasActiveFilters}
				<button
					type="button"
					onclick={() => {
						search = '';
						filterPortal = 'all';
						filterLeaveType = 'all';
						filterDuration = 'all';
						filterStatus = '';
						loadAll();
					}}
					class="h-9 rounded-xl border border-border px-3 text-xs font-semibold hover:bg-muted cursor-pointer"
				>
					Reset
				</button>
			{/if}
		</div>
	</div>

	{#if error}
		<div class="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
			<AlertCircle class="h-4 w-4 shrink-0" />
			<span>{error}</span>
		</div>
	{/if}

	<div class="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-border bg-muted/40 text-xs text-muted-foreground">
					<tr>
						<th class="px-5 py-3.5 font-medium">Staff Member</th>
						<th class="px-5 py-3.5 font-medium">Type & Duration</th>
						<th class="px-5 py-3.5 font-medium">Dates</th>
						<th class="px-5 py-3.5 font-medium">Description</th>
						<th class="px-5 py-3.5 font-medium">Proof</th>
						<th class="px-5 py-3.5 font-medium">Wallet Impact</th>
						<th class="px-5 py-3.5 font-medium">Status</th>
						<th class="px-5 py-3.5 font-medium text-right">Actions</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border/60">
					{#if loading}
						<tr>
							<td colspan="8" class="px-5 py-12 text-center text-muted-foreground">Loading leave requests...</td>
						</tr>
					{:else if requests.length === 0}
						<tr>
							<td colspan="8" class="px-5 py-12 text-center text-muted-foreground">
								No leave requests match your current filters.
							</td>
						</tr>
					{:else}
						{#each requests as item}
							<tr class="hover:bg-muted/20 transition-colors align-top">
								<td class="px-5 py-4">
									<div class="font-medium">{item.staffName}</div>
									<div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
										<Badge variant="primary">{item.portalType}</Badge>
										{#if item.employeeCode}
											<span class="font-mono text-[11px]">{item.employeeCode}</span>
										{/if}
									</div>
								</td>
								<td class="px-5 py-4">
									<Badge variant={item.leaveType === 'medical' ? 'info' : 'warning'}>
										{leaveTypeLabel(item.leaveType)}
									</Badge>
									<div class="mt-1.5 text-xs font-medium">{durationLabel(item)}</div>
								</td>
								<td class="px-5 py-4 text-xs whitespace-nowrap">
									<div>{formatDate(item.startDate)}</div>
									{#if item.endDate && item.endDate.slice(0, 10) !== item.startDate.slice(0, 10)}
										<div class="text-muted-foreground">to {formatDate(item.endDate)}</div>
									{/if}
									<div class="mt-0.5 text-[11px] font-semibold text-primary">{item.totalDays} day(s)</div>
								</td>
								<td class="px-5 py-4 text-xs max-w-xs">
									<p class="line-clamp-3">{item.description}</p>
									{#if item.reviewRemarks}
										<p class="mt-1 text-[11px] text-muted-foreground italic">HR: {item.reviewRemarks}</p>
									{/if}
								</td>
								<td class="px-5 py-4 text-xs">
									{#if item.proofs.length === 0}
										<span class="text-muted-foreground">None</span>
									{:else}
										<div class="flex flex-col gap-1.5">
											{#each item.proofs as proof}
												<button
													type="button"
													onclick={() => hrApi.openLeaveProof(item.id, proof.id)}
													class="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium hover:bg-muted cursor-pointer"
												>
													<FileText class="h-3 w-3 shrink-0" />
													<span class="max-w-[120px] truncate">{proof.fileName}</span>
												</button>
											{/each}
										</div>
									{/if}
								</td>
								<td class="px-5 py-4 text-xs">
									{#if item.walletTransactionId}
										<Badge variant="danger">
											{item.walletAdjustmentType}: {formatMoney(item.walletImpactAmount)}
										</Badge>
									{:else if item.status === 'Approved'}
										<span class="text-muted-foreground">No Deduction</span>
									{:else}
										<span class="text-muted-foreground">—</span>
									{/if}
								</td>
								<td class="px-5 py-4">
									<Badge
										variant={item.status === 'Approved'
											? 'success'
											: item.status === 'Rejected' || item.status === 'Cancelled'
												? 'danger'
												: 'warning'}
									>
										{item.status}
									</Badge>
								</td>
								<td class="px-5 py-4 text-right">
									{#if canWriteHr($sessionUser?.role) && item.status === 'Pending'}
										<div class="inline-flex flex-wrap items-center justify-end gap-2">
											<button
												type="button"
												onclick={() => openReviewModal(item, 'Approved')}
												class="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 cursor-pointer"
											>
												<CheckCircle2 class="h-3.5 w-3.5" />
												Process
											</button>
											<button
												type="button"
												onclick={() => openReviewModal(item, 'Rejected')}
												class="inline-flex items-center gap-1 rounded-lg border border-red-500/40 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-500/10 cursor-pointer"
											>
												<XCircle class="h-3.5 w-3.5" />
												Reject
											</button>
										</div>
									{:else if canWriteHr($sessionUser?.role) && item.status === 'Approved'}
										<button
											type="button"
											onclick={() => openExtendModal(item)}
											class="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15 cursor-pointer"
											title="Log extra leave days for this approved request"
										>
											<Plus class="h-3.5 w-3.5" />
											Extend
										</button>
									{:else}
										<span class="text-xs text-muted-foreground">—</span>
									{/if}
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</div>
</div>

<!-- Apply / Extend Leave Modal -->
<Modal
	open={createOpen}
	title={extendingFromId ? `Extend Leave #${extendingFromId}` : 'Apply Leave'}
	maxWidth="max-w-2xl"
	onClose={() => (createOpen = false)}
>
	{#if createError}
		<div class="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
			{createError}
		</div>
	{/if}

	<form onsubmit={handleCreateSubmit} class="space-y-4">
		<div>
			<label for="cl-staff" class="mb-1.5 block text-xs font-medium">Staff Member *</label>
			<select
				id="cl-staff"
				bind:value={selectedStaffKey}
				onchange={() => {
					if (selectedStaff) {
						createImpactAmount = calcSuggestedDeduction(selectedStaff.basicSalary, computedDays);
					}
				}}
				class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
			>
				{#each staffDirectory as s}
					<option value={staffKey(s)}>
						{s.name} ({s.portalType}{s.employeeCode ? ` · ${s.employeeCode}` : ''})
					</option>
				{/each}
			</select>
		</div>

		{#if selectedStaff}
			<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-4 py-2.5 text-xs">
				{#if selectedStaff.hasSalaryProfile}
					<div>
						<span class="text-muted-foreground">Basic:</span>
						<strong>{formatMoney(selectedStaff.basicSalary, selectedStaff.currency)}</strong>
						<span class="mx-2 text-muted-foreground">·</span>
						<span class="text-muted-foreground">Wallet Balance:</span>
						<strong class={selectedStaff.wallet < 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}>
							{formatSignedMoney(selectedStaff.wallet, selectedStaff.currency)}
						</strong>
						<span class="ml-1 text-muted-foreground">({selectedStaff.walletStatus})</span>
					</div>
					<button
						type="button"
						onclick={() => openWalletDrawer(selectedStaff.salaryProfileId, selectedStaff.name)}
						class="font-semibold text-primary hover:underline cursor-pointer"
					>
						Inspect / Edit Wallet
					</button>
				{:else}
					<span class="text-amber-700 dark:text-amber-300">
						No Salary Profile configured for this staff member.
					</span>
				{/if}
			</div>
		{/if}

		<div class={`grid grid-cols-1 gap-4 ${durationType === 'full_day' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
			<div>
				<label for="cl-type" class="mb-1.5 block text-xs font-medium">Leave Type *</label>
				<select id="cl-type" bind:value={leaveType} class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
					<option value="medical">Medical</option>
					<option value="non_medical">Non-Medical</option>
				</select>
			</div>
			<div>
				<label for="cl-dur" class="mb-1.5 block text-xs font-medium">Duration *</label>
				<select
					id="cl-dur"
					bind:value={durationType}
					onchange={() => {
						if (selectedStaff) {
							createImpactAmount = calcSuggestedDeduction(selectedStaff.basicSalary, computedDays);
						}
					}}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				>
					<option value="half_day">Half Day (0.5 day)</option>
					<option value="full_day">Full Day (1.0 day)</option>
					<option value="custom">Custom Duration</option>
				</select>
			</div>

			{#if durationType === 'full_day'}
				<div>
					<label for="cl-start" class="mb-1.5 block text-xs font-medium">Leave Date *</label>
					<input
						id="cl-start"
						type="date"
						bind:value={startDate}
						required
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
			{/if}
		</div>

		{#if durationType === 'half_day'}
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label for="cl-start" class="mb-1.5 block text-xs font-medium">Leave Date *</label>
					<input
						id="cl-start"
						type="date"
						bind:value={startDate}
						required
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
				<div>
					<label for="cl-sess" class="mb-1.5 block text-xs font-medium">Session</label>
					<select id="cl-sess" bind:value={halfDaySession} class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
						<option value="morning">Morning (First Half)</option>
						<option value="afternoon">Afternoon (Second Half)</option>
					</select>
				</div>
			</div>
		{:else if durationType === 'custom'}
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<div>
					<label for="cl-start" class="mb-1.5 block text-xs font-medium">Start Date *</label>
					<input
						id="cl-start"
						type="date"
						bind:value={startDate}
						onchange={syncCustomDaysFromDates}
						required
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
				<div>
					<label for="cl-end" class="mb-1.5 block text-xs font-medium">End Date *</label>
					<input
						id="cl-end"
						type="date"
						bind:value={endDate}
						onchange={syncCustomDaysFromDates}
						required
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
				<div>
					<label for="cl-days" class="mb-1.5 block text-xs font-medium">Total Days *</label>
					<input
						id="cl-days"
						type="number"
						step="0.5"
						min="0.5"
						bind:value={customDays}
						oninput={() => {
							if (selectedStaff) {
								createImpactAmount = calcSuggestedDeduction(selectedStaff.basicSalary, computedDays);
							}
						}}
						required
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
			</div>
		{/if}

		<div>
			<label for="cl-desc" class="mb-1.5 block text-xs font-medium">Description *</label>
			<textarea
				id="cl-desc"
				rows="2"
				bind:value={description}
				required
				placeholder="Reason for leave request..."
				class="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
			></textarea>
		</div>

		<div>
			<label for="cl-proof" class="mb-1.5 block text-xs font-medium">Proof (Optional)</label>
			<label
				for="cl-proof"
				class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/40"
			>
				<Upload class="h-4 w-4 text-primary" />
				<span>Attach proof files (PDF, JPG, PNG, WEBP — max 10 MB)</span>
			</label>
			<input
				id="cl-proof"
				type="file"
				multiple
				accept=".pdf,.jpg,.jpeg,.png,.webp"
				onchange={handleProofFileChange}
				class="hidden"
			/>
			{#if proofFiles.length > 0}
				<div class="mt-2 flex flex-wrap gap-2">
					{#each proofFiles as file, idx}
						<span class="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs">
							<FileText class="h-3.5 w-3.5 text-primary" />
							<span>{file.name}</span>
							<button type="button" onclick={() => removeProofFile(idx)} class="text-red-500 hover:text-red-700 cursor-pointer">
								×
							</button>
						</span>
					{/each}
				</div>
			{/if}
		</div>

		<div class="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
			<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
				<label class="flex items-center gap-2 text-xs font-medium cursor-pointer">
					<input type="checkbox" bind:checked={approveImmediately} />
					<span>Approve immediately</span>
				</label>

				{#if approveImmediately && selectedStaff?.hasSalaryProfile}
					<label class="flex items-center gap-2 text-xs font-medium cursor-pointer">
						<input type="checkbox" bind:checked={deductOnCreate} />
						<span>Post impact to Staff Salary Wallet</span>
					</label>
				{/if}
			</div>

			{#if approveImmediately && selectedStaff?.hasSalaryProfile && deductOnCreate}
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
					<div>
						<label for="cl-wtype" class="mb-1 block text-[11px] font-medium">Adjustment Type</label>
						<select id="cl-wtype" bind:value={createImpactType} class="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs">
							<option value="Deduction">Deduction (Unpaid Leave)</option>
							<option value="Adjustment">Manual Adjustment</option>
							<option value="ExtraIncentive">Extra Incentive</option>
						</select>
					</div>
					<div>
						<label for="cl-wamt" class="mb-1 block text-[11px] font-medium">Amount (BHD)</label>
						<input
							id="cl-wamt"
							type="number"
							step="0.001"
							bind:value={createImpactAmount}
							class="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
						/>
					</div>
					<div>
						<label for="cl-wrem" class="mb-1 block text-[11px] font-medium">Wallet Note</label>
						<input
							id="cl-wrem"
							type="text"
							bind:value={createWalletRemarks}
							placeholder="Optional note"
							class="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs"
						/>
					</div>
				</div>
			{/if}
		</div>

		<div class="flex justify-end gap-2.5 border-t border-border pt-4">
			<button
				type="button"
				onclick={() => (createOpen = false)}
				class="h-9 rounded-xl border border-border px-4 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				Cancel
			</button>
			<button
				type="submit"
				disabled={createSubmitting}
				class="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50 cursor-pointer"
			>
				{createSubmitting ? 'Saving...' : 'Save Leave'}
			</button>
		</div>
	</form>
</Modal>

<!-- Review & Process Leave Request Modal -->
<Modal
	open={reviewOpen}
	title={reviewAction === 'Approved' ? 'Approve & Process Leave Request' : 'Reject Leave Request'}
	subtitle={reviewingItem ? `${reviewingItem.staffName} · ${reviewingItem.portalType}` : ''}
	maxWidth="max-w-xl"
	onClose={() => (reviewOpen = false)}
>
	{#if reviewError}
		<div class="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
			{reviewError}
		</div>
	{/if}

	{#if reviewingItem}
		<form onsubmit={handleReviewSubmit} class="space-y-4">
			<div class="rounded-lg border bg-muted/30 p-3 text-xs space-y-1">
				<div class="flex justify-between">
					<span class="text-muted-foreground">Leave:</span>
					<strong>{leaveTypeLabel(reviewingItem.leaveType)} · {durationLabel(reviewingItem)}</strong>
				</div>
				<div class="flex justify-between">
					<span class="text-muted-foreground">Period:</span>
					<span>{formatDate(reviewingItem.startDate)} ({reviewingItem.totalDays} day(s))</span>
				</div>
				<div>
					<span class="text-muted-foreground">Description:</span>
					<p class="mt-0.5 text-foreground">{reviewingItem.description}</p>
				</div>
				{#if reviewingStaff?.hasSalaryProfile}
					<div class="flex justify-between border-t pt-1.5 mt-1.5">
						<span class="text-muted-foreground">Current Wallet Balance:</span>
						<strong class={reviewingStaff.wallet < 0 ? 'text-red-600' : 'text-blue-600'}>
							{formatSignedMoney(reviewingStaff.wallet, reviewingStaff.currency)}
						</strong>
					</div>
				{/if}
			</div>

			<div class="grid grid-cols-2 gap-3">
				<button
					type="button"
					onclick={() => (reviewAction = 'Approved')}
					class={`rounded-lg border px-3 py-2 text-xs font-semibold ${
						reviewAction === 'Approved'
							? 'border-emerald-600 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
							: 'bg-background text-muted-foreground'
					}`}
				>
					Approve Leave
				</button>
				<button
					type="button"
					onclick={() => (reviewAction = 'Rejected')}
					class={`rounded-lg border px-3 py-2 text-xs font-semibold ${
						reviewAction === 'Rejected'
							? 'border-red-600 bg-red-500/15 text-red-700 dark:text-red-300'
							: 'bg-background text-muted-foreground'
					}`}
				>
					Reject Leave
				</button>
			</div>

			{#if reviewAction === 'Approved' && reviewingItem.salaryProfileId}
				<div class="space-y-3 rounded-xl border bg-muted/20 p-3.5">
					<label class="flex items-center gap-2 text-xs font-semibold cursor-pointer">
						<input type="checkbox" bind:checked={reviewDeductWallet} />
						<span>Post Salary Wallet Deduction / Adjustment</span>
					</label>

					{#if reviewDeductWallet}
						<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div>
								<label for="rv-wtype" class="mb-1 block text-[11px] font-medium">Wallet Entry Type</label>
								<select id="rv-wtype" bind:value={reviewAdjustmentType} class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs">
									<option value="Deduction">Deduction (Unpaid Leave)</option>
									<option value="Adjustment">Manual Signed Adjustment</option>
									<option value="ExtraIncentive">Extra Incentive</option>
								</select>
							</div>
							<div>
								<label for="rv-wamt" class="mb-1 block text-[11px] font-medium">Amount (BHD)</label>
								<input
									id="rv-wamt"
									type="number"
									step="0.001"
									bind:value={reviewWalletAmount}
									class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
								/>
							</div>
						</div>
						<div>
							<label for="rv-wrem" class="mb-1 block text-[11px] font-medium">Wallet Note</label>
							<input
								id="rv-wrem"
								type="text"
								bind:value={reviewWalletRemarks}
								placeholder="Optional note shown in wallet ledger"
								class="w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs"
							/>
						</div>
					{/if}
				</div>
			{/if}

			<div>
				<label for="rv-rem" class="mb-1 block text-xs font-medium">HR Review Remarks</label>
				<textarea
					id="rv-rem"
					rows="2"
					bind:value={reviewRemarks}
					placeholder="Approval or rejection note visible to staff..."
					class="w-full rounded-lg border bg-background px-3 py-2 text-xs"
				></textarea>
			</div>

			<div class="flex justify-end gap-2 border-t pt-4">
				<button type="button" onclick={() => (reviewOpen = false)} class="rounded-lg border px-4 py-2 text-sm">
					Cancel
				</button>
				<button
					type="submit"
					disabled={reviewSubmitting}
					class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
				>
					{reviewSubmitting ? 'Processing...' : `Confirm ${reviewAction}`}
				</button>
			</div>
		</form>
	{/if}
</Modal>

<WalletReadWriteDrawer
	open={walletDrawerOpen}
	salaryProfileId={walletProfileId}
	staffName={walletStaffName}
	onClose={() => (walletDrawerOpen = false)}
	onWalletChanged={loadAll}
/>
