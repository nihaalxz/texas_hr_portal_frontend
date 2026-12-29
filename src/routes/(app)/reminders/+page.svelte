<script lang="ts">
	import { onMount } from 'svelte';
	import {
		AlertCircle,
		CheckCircle2,
		Pause,
		Pencil,
		Play,
		Plus,
		RefreshCw,
		RotateCcw,
		Search,
		Trash2
	} from '@lucide/svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Modal from '$lib/components/ui/Modal.svelte';
	import { canWriteHr, sessionUser } from '$lib/auth/session';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { refreshNavBadges } from '$lib/stores/nav-badges';
	import { formatDate, formatMonthYear, todayIsoDate } from '$lib/formatters/date';
	import type { HrStaffDirectoryItem, ReminderFrequency, StaffReminder } from '$lib/types/hr';

	const presetCategories = ['SIM Recharge', 'GOSI Payment', 'Visa Renewal', 'Document Renewal'];
	const categoryOptions = [...presetCategories, 'Other'];

	let reminders = $state<StaffReminder[]>([]);
	let staffDirectory = $state<HrStaffDirectoryItem[]>([]);
	let loading = $state(true);
	let error = $state('');
	let banner = $state('');

	// Filters
	let search = $state('');
	let filterCategory = $state('all');
	let filterFrequency = $state('all');
	let filterActive = $state<'all' | 'active' | 'paused'>('all');

	// Create / Edit Modal
	let modalOpen = $state(false);
	let editingId = $state<number | null>(null);
	let selectedStaffKey = $state('all');
	let manualStaffName = $state('');
	let manualStaffEmail = $state('');
	let title = $state('');
	let category = $state('SIM Recharge');
	let customCategory = $state('');
	let description = $state('');
	let frequency = $state<ReminderFrequency>('Monthly');
	let nextDueDate = $state(todayIsoDate());
	let remindDaysBefore = $state('3');
	let isActive = $state(true);
	let saving = $state(false);
	let formError = $state('');

	function staffKey(s: HrStaffDirectoryItem): string {
		return `${s.portalType}:${s.portalUserId}:${s.salaryProfileId ?? 0}:${s.name}`;
	}

	const selectedStaff = $derived(
		staffDirectory.find((s) => staffKey(s) === selectedStaffKey) ?? null
	);

	const filterCategoryList = $derived(
		Array.from(new Set([...presetCategories, ...reminders.map((r) => r.category)])).sort()
	);

	const hasActiveFilters = $derived(
		Boolean(
			search.trim() ||
				filterCategory !== 'all' ||
				filterFrequency !== 'all' ||
				filterActive !== 'all'
		)
	);

	async function loadAll() {
		loading = true;
		error = '';
		try {
			const [list, staff] = await Promise.all([
				hrApi.getStaffReminders({
					category: filterCategory === 'all' ? undefined : filterCategory,
					frequency: filterFrequency === 'all' ? undefined : filterFrequency,
					isActive: filterActive === 'all' ? undefined : filterActive === 'active',
					search: search.trim() || undefined
				}),
				staffDirectory.length === 0 ? hrApi.getStaffDirectory() : Promise.resolve(staffDirectory)
			]);
			reminders = list;
			staffDirectory = staff;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to load reminders.';
		} finally {
			loading = false;
		}
	}

	onMount(loadAll);

	function openCreateModal() {
		editingId = null;
		formError = '';
		selectedStaffKey = 'all';
		manualStaffName = '';
		manualStaffEmail = '';
		title = '';
		category = 'SIM Recharge';
		customCategory = '';
		description = '';
		frequency = 'Monthly';
		nextDueDate = todayIsoDate();
		remindDaysBefore = '3';
		isActive = true;
		modalOpen = true;
	}

	function openEditModal(item: StaffReminder) {
		editingId = item.id;
		formError = '';

		if (item.targetScope === 'All') {
			selectedStaffKey = 'all';
			manualStaffName = '';
			manualStaffEmail = '';
		} else {
			const matched = staffDirectory.find(
				(s) =>
					(item.portalUserId &&
						s.portalType.toLowerCase() === (item.portalType || '').toLowerCase() &&
						s.portalUserId === item.portalUserId) ||
					(item.staffEmail && s.email.toLowerCase() === item.staffEmail.toLowerCase()) ||
					s.name.toLowerCase() === item.staffName.toLowerCase()
			);
			if (matched) {
				selectedStaffKey = staffKey(matched);
				manualStaffName = '';
				manualStaffEmail = '';
			} else {
				selectedStaffKey = 'manual';
				manualStaffName = item.staffName;
				manualStaffEmail = item.staffEmail || '';
			}
		}

		title = item.title;
		if (presetCategories.includes(item.category)) {
			category = item.category;
			customCategory = '';
		} else {
			category = 'Other';
			customCategory = item.category === 'Other' ? '' : item.category;
		}
		description = item.description || '';
		frequency = (item.frequency as ReminderFrequency) || 'Monthly';
		nextDueDate = (item.nextDueDate || todayIsoDate()).slice(0, 10);
		remindDaysBefore = String(item.remindDaysBefore ?? 3);
		isActive = item.isActive;
		modalOpen = true;
	}

	async function handleSave(e: SubmitEvent) {
		e.preventDefault();
		formError = '';

		const resolvedCategory = category === 'Other' ? customCategory.trim() : category;
		if (!resolvedCategory) {
			formError = 'Please specify the category.';
			return;
		}

		let targetScope: 'All' | 'Staff' = 'All';
		let portalType: string | null = null;
		let portalUserId: number | null = null;
		let staffName: string | null = null;
		let staffEmail: string | null = null;
		let employeeCode: string | null = null;

		if (selectedStaffKey !== 'all') {
			targetScope = 'Staff';
			if (selectedStaffKey !== 'manual' && selectedStaff) {
				portalType = selectedStaff.portalType;
				portalUserId = selectedStaff.portalUserId || null;
				staffName = selectedStaff.name;
				staffEmail = selectedStaff.email || null;
				employeeCode = selectedStaff.employeeCode || null;
			} else {
				portalType = 'Other';
				staffName = manualStaffName.trim();
				staffEmail = manualStaffEmail.trim() || null;
			}
			if (!staffName) {
				formError = 'Please enter the staff member name.';
				return;
			}
		}

		saving = true;
		try {
			const dueDay = Number(nextDueDate.slice(8, 10));
			const payload = {
				targetScope,
				portalType,
				portalUserId,
				staffName,
				staffEmail,
				employeeCode,
				title: title.trim(),
				category: resolvedCategory,
				description: description.trim() || null,
				frequency,
				dueDayOfMonth: frequency === 'OneTime' ? null : (dueDay >= 1 && dueDay <= 31 ? dueDay : 1),
				nextDueDate,
				remindDaysBefore: Math.max(0, Number(remindDaysBefore) || 0),
				isActive
			};

			if (editingId) {
				await hrApi.updateStaffReminder(editingId, payload);
				banner = `Updated reminder "${payload.title}".`;
			} else {
				await hrApi.createStaffReminder(payload);
				banner = `Created reminder "${payload.title}".`;
			}
			modalOpen = false;
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			formError = err instanceof Error ? err.message : 'Failed to save reminder.';
		} finally {
			saving = false;
		}
	}

	async function toggleActive(item: StaffReminder) {
		try {
			await hrApi.setStaffReminderActive(item.id, !item.isActive);
			banner = `Reminder "${item.title}" ${!item.isActive ? 'activated' : 'paused'}.`;
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to update reminder status.';
		}
	}

	async function handleDelete(item: StaffReminder) {
		try {
			await hrApi.deleteStaffReminder(item.id);
			banner = `Deleted reminder "${item.title}".`;
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to delete reminder.';
		}
	}

	async function markStaffDone(item: StaffReminder) {
		try {
			await hrApi.markStaffReminderCompleted(item.id, {
				portalType: item.portalType || 'Other',
				portalUserId: item.portalUserId ?? 0,
				staffName: item.staffName,
				staffEmail: item.staffEmail || null
			});
			banner = `Marked "${item.title}" completed for ${formatMonthYear(item.currentCycleMonth, item.currentCycleYear)}.`;
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to mark reminder completed.';
		}
	}

	async function reopenStaffDone(item: StaffReminder) {
		try {
			await hrApi.reopenStaffReminder(item.id, {
				portalType: item.portalType || 'Other',
				portalUserId: item.portalUserId ?? 0,
				periodYear: item.currentCycleYear,
				periodMonth: item.currentCycleMonth
			});
			banner = `Reopened "${item.title}" for ${formatMonthYear(item.currentCycleMonth, item.currentCycleYear)}.`;
			await loadAll();
			void refreshNavBadges(true);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to reopen reminder.';
		}
	}

	function stateVariant(state: string): 'danger' | 'warning' | 'info' | 'success' | 'muted' {
		if (state === 'Overdue') return 'danger';
		if (state === 'DueToday' || state === 'DueSoon') return 'warning';
		if (state === 'Completed') return 'success';
		if (state === 'Paused') return 'muted';
		return 'info';
	}

	function stateLabel(state: string): string {
		if (state === 'DueToday') return 'Due Today';
		if (state === 'DueSoon') return 'Due Soon';
		return state;
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<h1 class="text-2xl font-bold tracking-tight">Reminders</h1>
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
					New Reminder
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
					type="text"
					bind:value={search}
					onkeydown={(e) => e.key === 'Enter' && loadAll()}
					placeholder="Search title, staff, category..."
					aria-label="Search reminders"
					class="h-9 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
				/>
			</div>

			<select
				aria-label="Filter by category"
				bind:value={filterCategory}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="all">All Categories</option>
				{#each filterCategoryList as cat}
					<option value={cat}>{cat}</option>
				{/each}
			</select>

			<select
				aria-label="Filter by frequency"
				bind:value={filterFrequency}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="all">All Frequencies</option>
				<option value="Monthly">Monthly</option>
				<option value="Quarterly">Quarterly</option>
				<option value="Yearly">Yearly</option>
				<option value="OneTime">One-Time</option>
			</select>

			<select
				aria-label="Filter by active state"
				bind:value={filterActive}
				onchange={loadAll}
				class="h-9 rounded-xl border border-border bg-background px-3 text-xs font-medium cursor-pointer"
			>
				<option value="all">All States</option>
				<option value="active">Active</option>
				<option value="paused">Paused</option>
			</select>

			{#if hasActiveFilters}
				<button
					type="button"
					onclick={() => {
						search = '';
						filterCategory = 'all';
						filterFrequency = 'all';
						filterActive = 'all';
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
						<th class="px-5 py-3.5 font-medium">Reminder</th>
						<th class="px-5 py-3.5 font-medium">Staff</th>
						<th class="px-5 py-3.5 font-medium">Schedule</th>
						<th class="px-5 py-3.5 font-medium">Due Date</th>
						<th class="px-5 py-3.5 font-medium">Status</th>
						<th class="px-5 py-3.5 font-medium text-right">Actions</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border/60">
					{#if loading}
						<tr>
							<td colspan="6" class="px-5 py-12 text-center text-muted-foreground">Loading reminders...</td>
						</tr>
					{:else if reminders.length === 0}
						<tr>
							<td colspan="6" class="px-5 py-12 text-center text-muted-foreground">
								No reminders configured yet.
							</td>
						</tr>
					{:else}
						{#each reminders as item}
							<tr class="hover:bg-muted/20 transition-colors align-top">
								<td class="px-5 py-4">
									<div class="flex flex-wrap items-center gap-2">
										<span class="font-medium">{item.title}</span>
										<Badge variant="primary">{item.category}</Badge>
									</div>
									{#if item.description}
										<p class="mt-1 text-xs text-muted-foreground line-clamp-2 max-w-md">{item.description}</p>
									{/if}
								</td>
								<td class="px-5 py-4">
									<div class="font-medium text-xs">{item.staffName}</div>
									{#if item.employeeCode}
										<div class="mt-0.5 text-[11px] font-mono text-muted-foreground">{item.employeeCode}</div>
									{/if}
								</td>
								<td class="px-5 py-4 text-xs">
									<div class="font-medium">{item.frequency === 'OneTime' ? 'One-Time' : item.frequency}</div>
								</td>
								<td class="px-5 py-4 text-xs whitespace-nowrap">
									<div class="font-medium">{formatDate(item.currentDueDate)}</div>
									<div class="text-[11px] text-muted-foreground">
										{formatMonthYear(item.currentCycleMonth, item.currentCycleYear)}
									</div>
								</td>
								<td class="px-5 py-4">
									<Badge variant={stateVariant(item.dueState)}>{stateLabel(item.dueState)}</Badge>
								</td>
								<td class="px-5 py-4 text-right">
									{#if canWriteHr($sessionUser?.role)}
										<div class="inline-flex flex-wrap items-center justify-end gap-1.5">
											{#if item.isCompletedForCycle}
												<button
													type="button"
													onclick={() => reopenStaffDone(item)}
													class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer"
													title="Reopen for current cycle"
												>
													<RotateCcw class="h-3.5 w-3.5" />
													Reopen
												</button>
											{:else if item.isActive}
												<button
													type="button"
													onclick={() => markStaffDone(item)}
													class="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300 cursor-pointer"
													title="Mark completed for current cycle"
												>
													<CheckCircle2 class="h-3.5 w-3.5" />
													Done
												</button>
											{/if}
											<button
												type="button"
												onclick={() => openEditModal(item)}
												class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer"
												title="Edit reminder"
											>
												<Pencil class="h-3.5 w-3.5" />
											</button>
											<button
												type="button"
												onclick={() => toggleActive(item)}
												class="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer"
												title={item.isActive ? 'Pause reminder' : 'Activate reminder'}
											>
												{#if item.isActive}
													<Pause class="h-3.5 w-3.5" />
												{:else}
													<Play class="h-3.5 w-3.5" />
												{/if}
											</button>
											<button
												type="button"
												onclick={() => handleDelete(item)}
												class="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 cursor-pointer"
												title="Delete reminder"
											>
												<Trash2 class="h-3.5 w-3.5" />
											</button>
										</div>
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

<Modal
	open={modalOpen}
	title={editingId ? 'Edit Reminder' : 'New Reminder'}
	maxWidth="max-w-2xl"
	onClose={() => (modalOpen = false)}
>
	{#if formError}
		<div class="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
			{formError}
		</div>
	{/if}

	<form onsubmit={handleSave} class="space-y-4">
		<div class={`grid grid-cols-1 gap-4 ${category === 'Other' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
			<div>
				<label for="rem-title" class="mb-1.5 block text-xs font-medium">Title *</label>
				<input
					id="rem-title"
					type="text"
					required
					bind:value={title}
					placeholder="e.g. Monthly SIM Recharge"
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				/>
			</div>
			<div>
				<label for="rem-cat" class="mb-1.5 block text-xs font-medium">Category *</label>
				<select
					id="rem-cat"
					bind:value={category}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				>
					{#each categoryOptions as cat}
						<option value={cat}>{cat}</option>
					{/each}
				</select>
			</div>
			{#if category === 'Other'}
				<div>
					<label for="rem-custom-cat" class="mb-1.5 block text-xs font-medium">Specify Category *</label>
					<input
						id="rem-custom-cat"
						type="text"
						required
						bind:value={customCategory}
						placeholder="e.g. Insurance, Car Lease"
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
			{/if}
		</div>

		<div>
			<label for="rem-staff" class="mb-1.5 block text-xs font-medium">Staff Member *</label>
			<select
				id="rem-staff"
				bind:value={selectedStaffKey}
				class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
			>
				<option value="all">All Staff</option>
				{#each staffDirectory as s}
					<option value={staffKey(s)}>
						{s.name}{s.employeeCode ? ` (${s.employeeCode})` : ''}
					</option>
				{/each}
				<option value="manual">External / Manual Staff</option>
			</select>
		</div>

		{#if selectedStaffKey === 'manual'}
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label for="rem-mname" class="mb-1.5 block text-xs font-medium">Staff Name *</label>
					<input
						id="rem-mname"
						type="text"
						required
						bind:value={manualStaffName}
						placeholder="Full name"
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
				<div>
					<label for="rem-memail" class="mb-1.5 block text-xs font-medium">Email</label>
					<input
						id="rem-memail"
						type="email"
						bind:value={manualStaffEmail}
						placeholder="Optional"
						class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
					/>
				</div>
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<div>
				<label for="rem-freq" class="mb-1.5 block text-xs font-medium">Frequency</label>
				<select
					id="rem-freq"
					bind:value={frequency}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				>
					<option value="Monthly">Monthly</option>
					<option value="Quarterly">Quarterly</option>
					<option value="Yearly">Yearly</option>
					<option value="OneTime">One-Time</option>
				</select>
			</div>

			<div>
				<label for="rem-date" class="mb-1.5 block text-xs font-medium">Due Date *</label>
				<input
					id="rem-date"
					type="date"
					required
					bind:value={nextDueDate}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				/>
			</div>

			<div>
				<label for="rem-lead" class="mb-1.5 block text-xs font-medium">Remind Days Before</label>
				<input
					id="rem-lead"
					type="number"
					min="0"
					max="60"
					bind:value={remindDaysBefore}
					class="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
				/>
			</div>
		</div>

		<div>
			<label for="rem-desc" class="mb-1.5 block text-xs font-medium">Notes / Instructions</label>
			<textarea
				id="rem-desc"
				rows="2"
				bind:value={description}
				placeholder="Optional instructions (e.g. account number, renewal steps)..."
				class="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
			></textarea>
		</div>

		<label class="flex items-center gap-2 text-xs font-medium cursor-pointer">
			<input type="checkbox" bind:checked={isActive} />
			<span>Reminder is active</span>
		</label>

		<div class="flex justify-end gap-2.5 border-t border-border pt-4">
			<button
				type="button"
				onclick={() => (modalOpen = false)}
				class="h-9 rounded-xl border border-border px-4 text-xs font-semibold hover:bg-muted cursor-pointer"
			>
				Cancel
			</button>
			<button
				type="submit"
				disabled={saving}
				class="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50 cursor-pointer"
			>
				{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Reminder'}
			</button>
		</div>
	</form>
</Modal>
