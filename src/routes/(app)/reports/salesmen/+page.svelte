<script lang="ts">
	import { onMount } from 'svelte';
	import {
		Users,
		RefreshCw,
		FileSpreadsheet,
		FileDown,
		Search,
		ChevronDown,
		ChevronUp,
		ArrowUpDown,
		Calendar,
		X,
		BarChart3,
		List,
		Loader2,
		TrendingUp,
		CheckCircle2,
		AlertCircle
	} from '@lucide/svelte';
	import { hrApi } from '$lib/features/hr/hrApi';
	import { formatMoney } from '$lib/formatters/money';
	import { formatDate, getBahrainDateString } from '$lib/formatters/date';
	import { exportToCSV as downloadCSV } from '$lib/utils/csv-exporter';
	import type { SalesmanProfitRecord, SalesmanReportItem } from '$lib/types/hr';

	type ServiceType =
		| 'flights'
		| 'hotels'
		| 'visa'
		| 'vfs'
		| 'holiday-packages'
		| 'transportation'
		| 'other-services'
		| 'leads'
		| 'receipts';

	const SERVICE_LABELS: Record<ServiceType, string> = {
		flights: 'Flights',
		hotels: 'Hotels',
		visa: 'Visa',
		vfs: 'VFS',
		'holiday-packages': 'Holiday',
		transportation: 'Transport',
		'other-services': 'Others',
		leads: 'Leads',
		receipts: 'Receipts'
	};

	let loading = $state(true);
	let error = $state('');
	let banner = $state('');
	let rawReports = $state<SalesmanReportItem[]>([]);
	let search = $state('');
	let expandedSalesmanId = $state<number | null>(null);

	let expandedTab = $state<'summary' | 'entries' | 'profit'>('summary');
	let entriesServiceType = $state<ServiceType>('flights');
	let entriesData = $state<any[]>([]);
	let entriesLoading = $state(false);
	let individualSearch = $state('');

	let profitRecordsData = $state<SalesmanProfitRecord[]>([]);
	let profitRecordsLoading = $state(false);
	let profitRecordsError = $state<string | null>(null);
	type ProfitDealStatusFilter = 'all' | 'open' | 'closed';
	let profitDealStatusFilter = $state<ProfitDealStatusFilter>('all');

	const initialTodayDate = getBahrainDateString();
	let startDate = $state(initialTodayDate);
	let endDate = $state(initialTodayDate);
	type PresetType = 'all' | 'today' | 'this_week' | 'this_month' | 'last_30' | 'this_year';
	let activePreset = $state<PresetType>('today');

	let indStartDate = $state(initialTodayDate);
	let indEndDate = $state(initialTodayDate);
	let indActivePreset = $state<PresetType>('today');
	let indSalesmanReport = $state<SalesmanReportItem | null>(null);
	let indSummaryLoading = $state(false);

	type SortField =
		| 'name'
		| 'leadsCount'
		| 'bookingsCount'
		| 'totalSalesValue'
		| 'totalProfit'
		| 'totalFinalProfit'
		| 'creditToCollect';
	let sortField = $state<SortField>('totalSalesValue');
	let sortDirection = $state<'asc' | 'desc'>('desc');

	function calculatePresetRange(preset: PresetType): { start: string; end: string } {
		const now = new Date();
		const todayStr = getBahrainDateString(now);

		if (preset === 'today') {
			return { start: todayStr, end: todayStr };
		} else if (preset === 'this_week') {
			const startOfWeek = new Date(now);
			const dayOfWeek = (now.getDay() + 6) % 7;
			startOfWeek.setDate(now.getDate() - dayOfWeek);
			return { start: getBahrainDateString(startOfWeek), end: todayStr };
		} else if (preset === 'this_month') {
			const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
			const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
			return { start: getBahrainDateString(startOfMonth), end: getBahrainDateString(endOfMonth) };
		} else if (preset === 'last_30') {
			const past30 = new Date();
			past30.setDate(now.getDate() - 30);
			return { start: getBahrainDateString(past30), end: todayStr };
		} else if (preset === 'this_year') {
			const startOfYear = new Date(now.getFullYear(), 0, 1);
			return { start: getBahrainDateString(startOfYear), end: todayStr };
		}
		return { start: '', end: '' };
	}

	function setPreset(preset: PresetType) {
		activePreset = preset;
		const { start, end } = calculatePresetRange(preset);
		startDate = start;
		endDate = end;
		loadReports();
	}

	function handleCustomDateChange() {
		activePreset = 'all';
		loadReports();
	}

	const filteredReports = $derived.by(() => {
		let list = rawReports;
		if (search.trim()) {
			const term = search.toLowerCase().trim();
			list = list.filter(
				(x) =>
					(x.name || '').toLowerCase().includes(term) ||
					(x.email || '').toLowerCase().includes(term)
			);
		}
		return [...list].sort((a, b) => {
			const valA = a[sortField];
			const valB = b[sortField];
			if (typeof valA === 'string' && typeof valB === 'string') {
				return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
			}
			return sortDirection === 'asc'
				? Number(valA) - Number(valB)
				: Number(valB) - Number(valA);
		});
	});

	const summary = $derived.by(() => {
		const totalSalesmen = rawReports.length;
		const totalSales = rawReports.reduce((sum, x) => sum + (x.totalSalesValue || 0), 0);
		const totalFinalProfit = rawReports.reduce((sum, x) => sum + (x.totalFinalProfit || 0), 0);
		const totalCreditToCollect = rawReports.reduce((sum, x) => sum + (x.creditToCollect || 0), 0);

		let topPerformer = 'N/A';
		let maxSales = -1;
		for (const x of rawReports) {
			if ((x.totalSalesValue || 0) > maxSales) {
				maxSales = x.totalSalesValue || 0;
				topPerformer = x.name;
			}
		}

		return { totalSalesmen, totalSales, totalFinalProfit, totalCreditToCollect, topPerformer };
	});

	async function loadReports() {
		loading = true;
		error = '';
		try {
			const res = await hrApi.getSalesmenReport({
				startDate: startDate || undefined,
				endDate: endDate ? (endDate.includes('T') ? endDate : `${endDate}T23:59:59`) : undefined
			});
			rawReports = Array.isArray(res) ? res : [];
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load salesmen report.';
		} finally {
			loading = false;
		}
	}

	async function loadEntries(salesmanId: number, salesmanName: string, serviceType: ServiceType) {
		entriesLoading = true;
		entriesData = [];
		try {
			const res = await hrApi.getSalesEntriesByType(serviceType, {
				page: 1,
				pageSize: 500,
				startDate: indStartDate || undefined,
				endDate: indEndDate
					? indEndDate.includes('T')
						? indEndDate
						: `${indEndDate}T23:59:59`
					: undefined
			});
			const all: any[] = Array.isArray(res?.items) ? res.items : [];
			entriesData = all.filter((e: any) => {
				if (salesmanId > 0) {
					if (e.salesmanId === salesmanId || e.userId === salesmanId || e.createdBy === salesmanId) {
						return true;
					}
				} else if (salesmanId === 0) {
					if ((!e.salesmanId && !e.userId && !e.createdBy) || e.salesmanName === 'Unassigned') {
						return true;
					}
				}
				return (
					(e.salesmanName && e.salesmanName.toLowerCase() === salesmanName.toLowerCase()) ||
					(e.createdByName && e.createdByName.toLowerCase() === salesmanName.toLowerCase())
				);
			});
		} catch (err) {
			error = err instanceof Error ? `Failed to load entries: ${err.message}` : 'Failed to load entries.';
		} finally {
			entriesLoading = false;
		}
	}

	async function loadProfitRecords(salesmanId: number) {
		profitRecordsLoading = true;
		profitRecordsError = null;
		profitRecordsData = [];
		try {
			const [res, dbMods] = await Promise.all([
				hrApi
					.getSalesmanProfitRecords(salesmanId, {
						startDate: indStartDate || undefined,
						endDate: indEndDate
							? indEndDate.includes('T')
								? indEndDate
								: `${indEndDate}T23:59:59`
							: undefined
					})
					.catch(() => [] as SalesmanProfitRecord[]),
				hrApi.getSalesmanProfitAdjustments(salesmanId).catch(() => [])
			]);
			const rawRecords = Array.isArray(res) ? res : [];
			const mods = Array.isArray(dbMods) ? dbMods : [];

			profitRecordsData = rawRecords.map((r) => {
				const doc = (r.documentNumber || '').trim().toLowerCase();
				const bId = r.bookingId;
				const bType = (r.bookingType || '').trim().toLowerCase();
				const latestMod = mods.find((h) => {
					const hType = (h.bookingType || '').trim().toLowerCase();
					const hDoc = (h.documentNumber || '').trim().toLowerCase();
					return (hType === bType && h.bookingId === bId) || (Boolean(doc) && Boolean(hDoc) && hDoc === doc);
				});

				if (latestMod && latestMod.newProfit !== undefined) {
					return { ...r, profitAmount: latestMod.newProfit };
				}
				return r;
			});
		} catch (err) {
			profitRecordsError =
				err instanceof Error ? err.message : 'Failed to load profit records from server.';
		} finally {
			profitRecordsLoading = false;
		}
	}

	async function loadIndividualSalesmanSummary(salesmanId: number) {
		indSummaryLoading = true;
		try {
			const res = await hrApi.getSalesmenReport({
				startDate: indStartDate || undefined,
				endDate: indEndDate
					? indEndDate.includes('T')
						? indEndDate
						: `${indEndDate}T23:59:59`
					: undefined
			});
			const found = (res || []).find((x) => x.id === salesmanId);
			if (found) indSalesmanReport = found;
		} catch {
			// keep existing fallback summary
		} finally {
			indSummaryLoading = false;
		}
	}

	function applyIndividualDateFilter(s: SalesmanReportItem) {
		loadIndividualSalesmanSummary(s.id);
		if (expandedTab === 'entries') {
			loadEntries(s.id, s.name, entriesServiceType);
		} else if (expandedTab === 'profit') {
			loadProfitRecords(s.id);
		}
	}

	function setIndividualPreset(s: SalesmanReportItem, preset: PresetType) {
		indActivePreset = preset;
		const { start, end } = calculatePresetRange(preset);
		indStartDate = start;
		indEndDate = end;
		applyIndividualDateFilter(s);
	}

	function handleIndividualCustomDateChange(s: SalesmanReportItem) {
		indActivePreset = 'all';
		applyIndividualDateFilter(s);
	}

	function switchToProfit(salesmanId: number) {
		expandedTab = 'profit';
		profitDealStatusFilter = 'all';
		loadProfitRecords(salesmanId);
	}

	function formatProfitType(type: unknown): string {
		if (type === 0 || type === '0' || type === 'Normal' || type === 'normal') return 'Normal';
		if (type === 1 || type === '1' || type === 'Inhouse' || type === 'inhouse') return 'Inhouse';
		if (type === 2 || type === '2' || type === 'Rejection' || type === 'rejection') return 'Rejection';
		return String(type ?? '—');
	}

	function formatCostSource(source: unknown): string {
		if (source === 1 || source === '1' || source === 'Approved' || source === 'approved') return 'Approved';
		if (source === 0 || source === '0' || source === 'Estimated' || source === 'estimated') return 'Estimated';
		return String(source ?? '—');
	}

	function handleSort(field: SortField) {
		if (sortField === field) {
			sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
		} else {
			sortField = field;
			sortDirection = 'desc';
		}
	}

	function toggleExpand(id: number) {
		if (expandedSalesmanId === id) {
			expandedSalesmanId = null;
			entriesData = [];
			individualSearch = '';
			profitDealStatusFilter = 'all';
			indSalesmanReport = null;
		} else {
			expandedSalesmanId = id;
			expandedTab = 'summary';
			entriesServiceType = 'flights';
			entriesData = [];
			individualSearch = '';
			profitDealStatusFilter = 'all';
			indSalesmanReport = null;
			indStartDate = startDate;
			indEndDate = endDate;
			indActivePreset = activePreset;
			if (startDate || endDate) {
				loadIndividualSalesmanSummary(id);
			}
		}
	}

	function switchToEntries(salesmanId: number, salesmanName: string, service: ServiceType) {
		expandedTab = 'entries';
		entriesServiceType = service;
		individualSearch = '';
		loadEntries(salesmanId, salesmanName, service);
	}

	function handleEntriesServiceChange(salesmanId: number, salesmanName: string, service: ServiceType) {
		entriesServiceType = service;
		individualSearch = '';
		loadEntries(salesmanId, salesmanName, service);
	}

	function getEntryMainDetail(row: any, service: ServiceType): string {
		switch (service) {
			case 'flights':
				return `${row.fromLocation ?? ''} -> ${row.toLocation ?? ''} (${row.passengerCount ?? 0} pax)`;
			case 'hotels':
				return `${row.guestName ?? '—'} · ${row.country ?? ''} (${row.days ?? 0} days)`;
			case 'visa':
				return `${row.visaPackName ?? '—'} (${row.applicantCount ?? 0} applicants)`;
			case 'vfs':
				return `${row.name ?? '—'} · ${row.visaType ?? ''}`;
			case 'holiday-packages':
				return `${row.passengerName ?? '—'} in ${row.country ?? ''} (${row.days ?? 0} days)`;
			case 'transportation':
				return `${row.pickup ?? '—'} -> ${row.drop ?? ''}`;
			case 'other-services':
				return `${row.serviceName ?? '—'} · ${row.name ?? '—'}`;
			default:
				return '—';
		}
	}

	const filteredEntriesData = $derived.by(() => {
		let list = entriesData;
		if (indStartDate || indEndDate) {
			const startTs = indStartDate ? new Date(indStartDate + 'T00:00:00').getTime() : null;
			const endTs = indEndDate ? new Date(indEndDate + 'T23:59:59.999').getTime() : null;
			list = list.filter((row: any) => {
				const rawDate = row.createdAt || row.date || row.bookingCreatedAt || row.issueDate;
				if (!rawDate) return true;
				const itemTs = new Date(rawDate).getTime();
				if (isNaN(itemTs)) return true;
				if (startTs !== null && itemTs < startTs) return false;
				if (endTs !== null && itemTs > endTs) return false;
				return true;
			});
		}

		if (!individualSearch.trim()) return list;
		const q = individualSearch.toLowerCase().trim();
		return list.filter((row: any) => {
			const docNo = (row.documentNumber || row.receiptId || String(row.id || '')).toLowerCase();
			const headName = (row.headName || row.name || row.passengerName || row.guestName || '').toLowerCase();
			const detail = getEntryMainDetail(row, entriesServiceType).toLowerCase();
			const services = (row.services || row.service || '').toLowerCase();
			const status = (row.status || row.paymentStatus || row.processingStatus || '').toLowerCase();
			const paymentMode = (row.paymentMode || '').toLowerCase();
			const contact = `${row.countryCode || ''} ${row.mobileNo || ''}`.toLowerCase();
			return (
				docNo.includes(q) ||
				headName.includes(q) ||
				detail.includes(q) ||
				services.includes(q) ||
				status.includes(q) ||
				paymentMode.includes(q) ||
				contact.includes(q)
			);
		});
	});

	const dateAndSearchFilteredProfitRecords = $derived.by(() => {
		let list = profitRecordsData;
		if (indStartDate || indEndDate) {
			const startTs = indStartDate ? new Date(indStartDate + 'T00:00:00').getTime() : null;
			const endTs = indEndDate ? new Date(indEndDate + 'T23:59:59.999').getTime() : null;
			list = list.filter((row: SalesmanProfitRecord) => {
				const rawDate = row.isFinal
					? row.finalizedAt || row.updatedAt || row.bookingCreatedAt || row.createdAt
					: row.bookingCreatedAt || row.createdAt;
				if (!rawDate) return true;
				const itemTs = new Date(rawDate).getTime();
				if (isNaN(itemTs)) return true;
				if (startTs !== null && itemTs < startTs) return false;
				if (endTs !== null && itemTs > endTs) return false;
				return true;
			});
		}

		if (!individualSearch.trim()) return list;
		const q = individualSearch.toLowerCase().trim();
		return list.filter((row: SalesmanProfitRecord) => {
			const docNo = (row.documentNumber || `#${row.bookingId}`).toLowerCase();
			const type = (row.bookingType || '').toLowerCase();
			const src = formatCostSource(row.supplierCostSource).toLowerCase();
			const pType = formatProfitType(row.profitType).toLowerCase();
			return docNo.includes(q) || type.includes(q) || src.includes(q) || pType.includes(q);
		});
	});

	const filteredProfitRecordsData = $derived.by(() => {
		if (profitDealStatusFilter === 'open') {
			return dateAndSearchFilteredProfitRecords.filter((row) => !row.isFinal);
		}
		if (profitDealStatusFilter === 'closed') {
			return dateAndSearchFilteredProfitRecords.filter((row) => !!row.isFinal);
		}
		return dateAndSearchFilteredProfitRecords;
	});

	function handleExportCSV() {
		if (filteredReports.length === 0) return;
		const headers = [
			'Salesman ID',
			'Name',
			'Email',
			'Leads Generated',
			'Entries Made',
			'Total Sales Value (BHD)',
			'Final Profit (BHD)',
			'Credit to Collect (BHD)'
		];
		const rows = filteredReports.map((row) => [
			row.id,
			row.name || '',
			row.email || '',
			row.leadsCount || 0,
			row.bookingsCount || 0,
			row.totalSalesValue || 0,
			row.totalFinalProfit || 0,
			row.creditToCollect || 0
		]);
		if (downloadCSV(`salesmen_performance_${startDate || 'all'}_to_${endDate || 'all'}.csv`, headers, rows)) {
			banner = 'Salesmen summary CSV exported.';
		}
	}

	async function handleExportPDF() {
		try {
			banner = 'Generating Salesmen Summary PDF...';
			await hrApi.openSalesmenSummaryPdf({ startDate: startDate || undefined, endDate: endDate || undefined });
		} catch (err) {
			error = err instanceof Error ? err.message : 'Unable to generate PDF.';
		}
	}

	function handleExportIndividualCSV(s: SalesmanReportItem) {
		if (expandedTab === 'profit') {
			const hasActiveFilter = Boolean(
				individualSearch.trim() || indStartDate || indEndDate || profitDealStatusFilter !== 'all'
			);
			const recordsToExport = hasActiveFilter ? filteredProfitRecordsData : profitRecordsData;
			if (recordsToExport.length === 0) {
				banner = 'No profit records available to export.';
				return;
			}

			const headers = [
				'Document #',
				'Category',
				'Deal Status',
				'Client / Pax',
				'Payable Sale (BHD)',
				'Supplier Cost (BHD)',
				'Approved Cost (BHD)',
				'Open Deal (BHD)',
				'Closed Deal (BHD)',
				'Net Profit (BHD)',
				'Margin %',
				'Profit Type',
				'Cost Source',
				'Booked Date',
				'Closed Date'
			];
			const rows: (string | number | boolean | null | undefined)[][] = recordsToExport.map((row) => {
				const sale = Number(row.payableAmount || 0);
				const profit = Number(row.profitAmount || 0);
				return [
					row.documentNumber || `#${row.bookingId}`,
					(row.bookingType || '—').toUpperCase(),
					row.isFinal ? 'Closed Deal' : 'Open Deal',
					row.clientName || '—',
					sale.toFixed(3),
					Number(row.finalSupplierCost || 0).toFixed(3),
					row.accountsApprovedTotal !== null && row.accountsApprovedTotal !== undefined
						? Number(row.accountsApprovedTotal).toFixed(3)
						: '—',
					!row.isFinal ? profit.toFixed(3) : '—',
					row.isFinal ? profit.toFixed(3) : '—',
					profit.toFixed(3),
					sale > 0 ? `${((profit / sale) * 100).toFixed(1)}%` : '—',
					formatProfitType(row.profitType),
					formatCostSource(row.supplierCostSource),
					row.bookingCreatedAt || row.createdAt ? formatDate(row.bookingCreatedAt || row.createdAt) : '—',
					row.isFinal && (row.finalizedAt || row.updatedAt) ? formatDate(row.finalizedAt || row.updatedAt) : '—'
				];
			});

			downloadCSV(
				`salesman_${s.name.replace(/\s+/g, '_').toLowerCase()}_profit_records_${indStartDate || 'all'}_to_${indEndDate || 'all'}.csv`,
				headers,
				rows
			);
			banner = `Exported ${recordsToExport.length} profit records for ${s.name}.`;
			return;
		}

		if (expandedTab === 'entries') {
			const entriesToExport = filteredEntriesData.length > 0 ? filteredEntriesData : entriesData;
			if (entriesToExport.length === 0) {
				banner = 'No entries available to export.';
				return;
			}
			const headers = ['Document #', 'Customer / Head', 'Service', 'Details', 'Amount (BHD)', 'Date', 'Status'];
			const rows = entriesToExport.map((row) => [
				row.documentNumber || row.receiptId || `#${row.id}`,
				row.headName || row.clientName || '—',
				SERVICE_LABELS[entriesServiceType] || row.service || '—',
				getEntryMainDetail(row, entriesServiceType) || '—',
				Number(row.payableAmount ?? row.amount ?? 0).toFixed(3),
				row.createdAt || row.bookingCreatedAt ? formatDate(row.createdAt || row.bookingCreatedAt) : '—',
				row.paymentStatus || row.status || '—'
			]);
			downloadCSV(
				`salesman_${s.name.replace(/\s+/g, '_').toLowerCase()}_${entriesServiceType}_entries_${indStartDate || 'all'}_to_${indEndDate || 'all'}.csv`,
				headers,
				rows
			);
			banner = `Exported ${entriesToExport.length} entries for ${s.name}.`;
			return;
		}

		const currentS = expandedSalesmanId === s.id && indSalesmanReport ? indSalesmanReport : s;
		const headers = ['Booking Category', 'Total Entries', 'Total Sales Value (BHD)', 'Final Profit (BHD)'];
		const rows = [
			['Leads Logged', currentS.leadsCount, 0, 0],
			['Flight Bookings', currentS.flightCount, currentS.flightSales, currentS.flightFinalProfit || 0],
			['Hotel Bookings', currentS.hotelCount, currentS.hotelSales, currentS.hotelFinalProfit || 0],
			['Visa Applications', currentS.visaCount, currentS.visaSales, currentS.visaFinalProfit || 0],
			['VFS Appointments', currentS.vfsCount, currentS.vfsSales, currentS.vfsFinalProfit || 0],
			['Holiday Packages', currentS.holidayCount, currentS.holidaySales, currentS.holidayFinalProfit || 0],
			['Transportations', currentS.transportCount, currentS.transportSales, currentS.transportFinalProfit || 0],
			['Other Services', currentS.otherCount, currentS.otherSales, currentS.otherFinalProfit || 0],
			['Credit to Collect', 0, currentS.creditToCollect || 0, 0],
			['Total', currentS.bookingsCount, currentS.totalSalesValue, currentS.totalFinalProfit || 0]
		];
		downloadCSV(
			`salesman_${s.name.replace(/\s+/g, '_').toLowerCase()}_breakdown_${indStartDate || 'all'}_to_${indEndDate || 'all'}.csv`,
			headers,
			rows
		);
		banner = `Exported summary CSV for ${s.name}.`;
	}

	async function handleExportIndividualPDF(s: SalesmanReportItem) {
		try {
			banner = `Generating PDF for ${s.name}...`;
			await hrApi.openSalesmanDetailPdf(s.id, {
				salesmanName: s.name,
				startDate: indStartDate || undefined,
				endDate: indEndDate || undefined
			});
		} catch (err) {
			error = err instanceof Error ? err.message : `Unable to generate PDF for ${s.name}.`;
		}
	}

	onMount(loadReports);
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<h1 class="text-2xl font-bold tracking-tight flex items-center gap-2.5">
			<Users class="h-6 w-6 text-primary" />
			Salesmen Report
		</h1>
		<div class="flex items-center gap-2.5">
			<button
				type="button"
				onclick={loadReports}
				disabled={loading}
				class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold hover:bg-muted cursor-pointer disabled:opacity-50"
			>
				<RefreshCw class={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
				Refresh
			</button>
			<button
				type="button"
				onclick={handleExportCSV}
				disabled={filteredReports.length === 0 || loading}
				class="inline-flex h-9 px-3.5 rounded-xl border border-border bg-card hover:bg-muted cursor-pointer items-center gap-1.5 text-xs font-semibold disabled:opacity-50"
			>
				<FileSpreadsheet class="h-3.5 w-3.5" />
				<span>CSV</span>
			</button>
			<button
				type="button"
				onclick={handleExportPDF}
				disabled={filteredReports.length === 0 || loading}
				class="inline-flex h-9 px-3.5 rounded-xl bg-primary text-primary-foreground hover:opacity-95 cursor-pointer items-center gap-1.5 text-xs font-semibold shadow-xs disabled:opacity-50"
			>
				<FileDown class="h-3.5 w-3.5" />
				<span>PDF</span>
			</button>
		</div>
	</div>

	{#if banner}
		<div class="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
			<span>{banner}</span>
			<button type="button" onclick={() => (banner = '')} class="hover:opacity-75 cursor-pointer">
				<X class="h-4 w-4" />
			</button>
		</div>
	{/if}

	{#if error}
		<div class="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
			<span>{error}</span>
			<button type="button" onclick={() => (error = '')} class="hover:opacity-75 cursor-pointer">
				<X class="h-4 w-4" />
			</button>
		</div>
	{/if}

	<!-- Date & Search Filter Card -->
	<div class="bg-card border border-border rounded-2xl p-5 shadow-xs space-y-4">
		<div class="flex flex-wrap items-center justify-between gap-4">
			<div class="flex flex-wrap items-center gap-2.5">
				<Calendar class="h-4 w-4 text-primary shrink-0" />
				<span class="text-xs font-bold text-foreground whitespace-nowrap">Date Range</span>
				{#if startDate || endDate}
					<span class="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-mono text-[11px] font-semibold whitespace-nowrap">
						{startDate || 'Start'} &rarr; {endDate || 'End'}
					</span>
				{:else}
					<span class="px-2.5 py-1 rounded-lg bg-muted text-muted-foreground font-mono text-[11px] whitespace-nowrap">
						All Time
					</span>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-2">
				{#each [
					{ key: 'all', label: 'All Time' },
					{ key: 'today', label: 'Today' },
					{ key: 'this_week', label: 'This Week' },
					{ key: 'this_month', label: 'This Month' },
					{ key: 'last_30', label: 'Last 30 Days' },
					{ key: 'this_year', label: 'This Year' }
				] as item}
					<button
						type="button"
						onclick={() => setPreset(item.key as PresetType)}
						class={`inline-flex h-8 items-center px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
							(item.key === 'all' ? activePreset === 'all' && !startDate && !endDate : activePreset === item.key)
								? 'bg-primary text-primary-foreground border-primary shadow-xs'
								: 'border-border bg-background hover:bg-muted text-muted-foreground'
						}`}
					>
						{item.label}
					</button>
				{/each}
			</div>
		</div>

		<div class="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border/60">
			<div class="flex flex-wrap items-center gap-4">
				<div class="flex items-center gap-2">
					<label for="salesmen-start-date" class="text-muted-foreground font-medium text-xs whitespace-nowrap">From</label>
					<input
						id="salesmen-start-date"
						type="date"
						bind:value={startDate}
						onchange={handleCustomDateChange}
						class="h-9 px-3 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
					/>
				</div>

				<div class="flex items-center gap-2">
					<label for="salesmen-end-date" class="text-muted-foreground font-medium text-xs whitespace-nowrap">To</label>
					<input
						id="salesmen-end-date"
						type="date"
						bind:value={endDate}
						onchange={handleCustomDateChange}
						class="h-9 px-3 rounded-xl border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
					/>
				</div>

				{#if startDate || endDate}
					<button
						type="button"
						onclick={() => setPreset('all')}
						class="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors"
					>
						<X class="h-3.5 w-3.5" />
						<span>Clear</span>
					</button>
				{/if}
			</div>

			<div class="relative w-full sm:w-72">
				<Search class="pointer-events-none h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
				<input
					type="text"
					placeholder="Search salesman by name or email..."
					bind:value={search}
					class="h-9 w-full pl-9 pr-4 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
				/>
			</div>
		</div>
	</div>

	{#if loading}
		<div class="animate-pulse space-y-6">
			<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
				{#each Array(5) as _}
					<div class="h-24 bg-muted rounded-2xl"></div>
				{/each}
			</div>
			<div class="h-80 bg-muted rounded-2xl"></div>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
			<div class="bg-card border border-border rounded-2xl p-5 shadow-xs">
				<div class="text-xs font-medium text-muted-foreground">Total Salesmen</div>
				<div class="mt-2 text-2xl font-bold text-foreground">{summary.totalSalesmen}</div>
			</div>
			<div class="bg-card border border-border rounded-2xl p-5 shadow-xs">
				<div class="text-xs font-medium text-muted-foreground">Top Performer</div>
				<div class="mt-2 text-lg font-bold text-primary truncate">{summary.topPerformer}</div>
			</div>
			<div class="bg-card border border-border rounded-2xl p-5 shadow-xs">
				<div class="text-xs font-medium text-muted-foreground">Total Sales Value</div>
				<div class="mt-2 text-xl font-bold font-mono text-foreground">{formatMoney(summary.totalSales)}</div>
			</div>
			<div class="bg-card border border-border rounded-2xl p-5 shadow-xs">
				<div class="text-xs font-medium text-muted-foreground">Final Profit</div>
				<div class="mt-2 text-xl font-bold font-mono text-teal-600 dark:text-teal-400">{formatMoney(summary.totalFinalProfit)}</div>
			</div>
			<div class="bg-card border border-border rounded-2xl p-5 shadow-xs">
				<div class="text-xs font-medium text-muted-foreground">Credit to Collect</div>
				<div class="mt-2 text-xl font-bold font-mono text-amber-600 dark:text-amber-400">{formatMoney(summary.totalCreditToCollect)}</div>
			</div>
		</div>

		{#if filteredReports.length === 0}
			<div class="p-12 text-center text-muted-foreground border border-border rounded-2xl bg-card text-sm">
				No salesmen records found matching your filters.
			</div>
		{:else}
			<div class="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
				<div class="overflow-x-auto">
					<table class="w-full min-w-[760px] text-left border-collapse text-sm">
						<thead>
							<tr class="bg-muted/50 border-b border-border text-xs text-muted-foreground font-medium">
								<th class="px-5 py-3.5 w-24">ID</th>
								<th class="px-5 py-3.5 cursor-pointer hover:bg-muted/40 transition-colors select-none" onclick={() => handleSort('name')}>
									<div class="flex items-center gap-1.5">
										<span>Salesman</span>
										<ArrowUpDown class="h-3.5 w-3.5" />
									</div>
								</th>
								<th class="px-5 py-3.5 cursor-pointer hover:bg-muted/40 transition-colors select-none text-center" onclick={() => handleSort('leadsCount')}>
									<div class="flex items-center justify-center gap-1.5">
										<span>Leads</span>
										<ArrowUpDown class="h-3.5 w-3.5" />
									</div>
								</th>
								<th class="px-5 py-3.5 cursor-pointer hover:bg-muted/40 transition-colors select-none text-center" onclick={() => handleSort('bookingsCount')}>
									<div class="flex items-center justify-center gap-1.5">
										<span>Entries Made</span>
										<ArrowUpDown class="h-3.5 w-3.5" />
									</div>
								</th>
								<th class="px-5 py-3.5 cursor-pointer hover:bg-muted/40 transition-colors select-none text-right" onclick={() => handleSort('totalSalesValue')}>
									<div class="flex items-center justify-end gap-1.5">
										<span>Sales Value</span>
										<ArrowUpDown class="h-3.5 w-3.5" />
									</div>
								</th>
								<th class="px-5 py-3.5 cursor-pointer hover:bg-muted/40 transition-colors select-none text-right" onclick={() => handleSort('totalFinalProfit')}>
									<div class="flex items-center justify-end gap-1.5">
										<span>Final Profit</span>
										<ArrowUpDown class="h-3.5 w-3.5" />
									</div>
								</th>
								<th class="px-5 py-3.5 cursor-pointer hover:bg-muted/40 transition-colors select-none text-right" onclick={() => handleSort('creditToCollect')}>
									<div class="flex items-center justify-end gap-1.5">
										<span>Credit to Collect</span>
										<ArrowUpDown class="h-3.5 w-3.5" />
									</div>
								</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border/60">
							{#each filteredReports as s}
								<tr class="hover:bg-muted/20 transition-colors cursor-pointer" onclick={() => toggleExpand(s.id)}>
									<td class="px-5 py-4 font-mono text-xs font-medium text-muted-foreground">
										<div class="flex items-center gap-2">
											{#if expandedSalesmanId === s.id}
												<ChevronUp class="h-4 w-4 text-primary" />
											{:else}
												<ChevronDown class="h-4 w-4 text-muted-foreground/60" />
											{/if}
											<span>#{s.id}</span>
										</div>
									</td>
									<td class="px-5 py-4">
										<div class="font-medium text-foreground">{s.name}</div>
										<div class="text-xs text-muted-foreground">{s.email}</div>
									</td>
									<td class="px-5 py-4 text-center font-mono font-semibold text-foreground">{s.leadsCount}</td>
									<td class="px-5 py-4 text-center font-mono font-semibold text-foreground">{s.bookingsCount}</td>
									<td class="px-5 py-4 text-right font-mono font-semibold text-foreground">{formatMoney(s.totalSalesValue)}</td>
									<td class="px-5 py-4 text-right font-mono font-semibold text-teal-600 dark:text-teal-400">{formatMoney(s.totalFinalProfit || 0)}</td>
									<td class="px-5 py-4 text-right font-mono font-semibold text-amber-600 dark:text-amber-400">{formatMoney(s.creditToCollect || 0)}</td>
								</tr>

								{#if expandedSalesmanId === s.id}
									{@const currentS = expandedSalesmanId === s.id && indSalesmanReport ? indSalesmanReport : s}
									<tr class="bg-muted/10">
										<td colspan="7" class="p-6 border-t border-border">
											<div class="space-y-5 bg-card border border-border rounded-2xl p-6 shadow-xs">
												<div class="flex items-center justify-between flex-wrap gap-4">
													<div class="flex items-center gap-1 bg-muted/40 rounded-xl p-1">
														<button
															type="button"
															onclick={() => (expandedTab = 'summary')}
															class={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
																expandedTab === 'summary' ? 'bg-background text-foreground shadow-sm border border-border/60' : 'text-muted-foreground hover:text-foreground'
															}`}
														>
															<BarChart3 class="h-3.5 w-3.5" />
															Summary Breakdown
														</button>
														<button
															type="button"
															onclick={() => switchToEntries(s.id, s.name, entriesServiceType)}
															class={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
																expandedTab === 'entries' ? 'bg-background text-foreground shadow-sm border border-border/60' : 'text-muted-foreground hover:text-foreground'
															}`}
														>
															<List class="h-3.5 w-3.5" />
															Sales Entries & Activity
														</button>
														<button
															type="button"
															onclick={() => switchToProfit(s.id)}
															class={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
																expandedTab === 'profit' ? 'bg-emerald-600 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
															}`}
														>
															<TrendingUp class="h-3.5 w-3.5" />
															Salesman Profit Records
														</button>
													</div>

													<div class="flex items-center gap-2 flex-wrap">
														<div class="relative w-56 sm:w-60">
															<Search class="pointer-events-none h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
															<input
																type="text"
																placeholder={expandedTab === 'entries' ? `Search ${SERVICE_LABELS[entriesServiceType]}...` : expandedTab === 'profit' ? 'Search profit records...' : 'Filter categories...'}
																bind:value={individualSearch}
																class="h-8 w-full pl-9 pr-7 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none"
															/>
															{#if individualSearch}
																<button
																	type="button"
																	onclick={() => (individualSearch = '')}
																	class="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
																	title="Clear search"
																>
																	<X class="h-3 w-3" />
																</button>
															{/if}
														</div>

														<button
															type="button"
															onclick={() => handleExportIndividualCSV(s)}
															class="inline-flex h-8 px-2.5 text-[11px] rounded-xl border border-border hover:bg-muted cursor-pointer items-center gap-1 font-medium"
														>
															<FileSpreadsheet class="h-3.5 w-3.5" />
															<span>CSV</span>
														</button>
														<button
															type="button"
															onclick={() => handleExportIndividualPDF(s)}
															class="inline-flex h-8 px-2.5 text-[11px] rounded-xl border border-border hover:bg-muted cursor-pointer items-center gap-1 font-medium"
														>
															<FileDown class="h-3.5 w-3.5" />
															<span>PDF</span>
														</button>
														<span class="text-[10px] text-muted-foreground font-mono ml-1">ID: #{s.id}</span>
													</div>
												</div>

												<!-- Individual Date Filter -->
												<div class="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-muted/20 border border-border/60 rounded-xl text-xs">
													<div class="flex flex-wrap items-center gap-2.5">
														<Calendar class="h-3.5 w-3.5 text-primary shrink-0" />
														<span class="text-xs font-bold text-foreground whitespace-nowrap">Date Filter</span>
														<div class="flex flex-wrap items-center gap-1.5">
															{#each [
																{ key: 'all', label: 'All Time' },
																{ key: 'today', label: 'Today' },
																{ key: 'this_week', label: 'This Week' },
																{ key: 'this_month', label: 'This Month' },
																{ key: 'last_30', label: 'Last 30 Days' },
																{ key: 'this_year', label: 'This Year' }
															] as item}
																<button
																	type="button"
																	onclick={() => setIndividualPreset(s, item.key as PresetType)}
																	class={`inline-flex h-7.5 items-center px-2.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
																		(item.key === 'all' ? indActivePreset === 'all' && !indStartDate && !indEndDate : indActivePreset === item.key)
																			? 'bg-primary text-primary-foreground border-primary'
																			: 'border-border bg-background hover:bg-muted text-muted-foreground'
																	}`}
																>
																	{item.label}
																</button>
															{/each}
														</div>
													</div>

													<div class="flex flex-wrap items-center gap-2 text-xs">
														<div class="flex items-center gap-1.5">
															<span class="text-muted-foreground text-[11px] font-medium">From:</span>
															<input
																type="date"
																bind:value={indStartDate}
																onchange={() => handleIndividualCustomDateChange(s)}
																class="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-[11px]"
															/>
														</div>
														<div class="flex items-center gap-1.5">
															<span class="text-muted-foreground text-[11px] font-medium">To:</span>
															<input
																type="date"
																bind:value={indEndDate}
																onchange={() => handleIndividualCustomDateChange(s)}
																class="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-[11px]"
															/>
														</div>
														{#if indStartDate || indEndDate}
															<button
																type="button"
																onclick={() => setIndividualPreset(s, 'all')}
																class="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer rounded-lg hover:bg-muted border border-border/50"
															>
																<X class="h-3 w-3" />
																<span>Clear</span>
															</button>
														{/if}
													</div>
												</div>

												{#if expandedTab === 'summary'}
													{#if indSummaryLoading}
														<div class="flex items-center justify-center py-10 text-muted-foreground gap-2 text-xs">
															<Loader2 class="h-4 w-4 animate-spin text-primary" />
															<span>Loading breakdown for selected date range...</span>
														</div>
													{:else}
														<div class="overflow-hidden border border-border/60 rounded-xl">
															<table class="w-full text-left border-collapse text-xs">
																<thead>
																	<tr class="bg-muted/30 border-b border-border/60 text-muted-foreground font-semibold">
																		<th class="px-4 py-3">Category</th>
																		<th class="px-4 py-3 text-center w-28">Total Count</th>
																		<th class="px-4 py-3 text-right w-36">Total Sales Value</th>
																		<th class="px-4 py-3 text-right w-36">Final Profit</th>
																		<th class="px-4 py-3 text-center w-32">View Items</th>
																	</tr>
																</thead>
																<tbody class="divide-y divide-border/40 text-foreground font-medium">
																	{#each [
																		{ label: 'Leads Logged', count: currentS.leadsCount, sales: null, finalProfit: null, service: 'leads' as ServiceType },
																		{ label: 'Receipts Issued', count: null, sales: null, finalProfit: null, service: 'receipts' as ServiceType },
																		{ label: 'Flight Bookings', count: currentS.flightCount, sales: currentS.flightSales, finalProfit: currentS.flightFinalProfit, service: 'flights' as ServiceType },
																		{ label: 'Hotel Bookings', count: currentS.hotelCount, sales: currentS.hotelSales, finalProfit: currentS.hotelFinalProfit, service: 'hotels' as ServiceType },
																		{ label: 'Visa Applications', count: currentS.visaCount, sales: currentS.visaSales, finalProfit: currentS.visaFinalProfit, service: 'visa' as ServiceType },
																		{ label: 'VFS Appointments', count: currentS.vfsCount, sales: currentS.vfsSales, finalProfit: currentS.vfsFinalProfit, service: 'vfs' as ServiceType },
																		{ label: 'Holiday Packages', count: currentS.holidayCount, sales: currentS.holidaySales, finalProfit: currentS.holidayFinalProfit, service: 'holiday-packages' as ServiceType },
																		{ label: 'Transportations', count: currentS.transportCount, sales: currentS.transportSales, finalProfit: currentS.transportFinalProfit, service: 'transportation' as ServiceType },
																		{ label: 'Other Services', count: currentS.otherCount, sales: currentS.otherSales, finalProfit: currentS.otherFinalProfit, service: 'other-services' as ServiceType }
																	].filter((cat) => !individualSearch.trim() || cat.label.toLowerCase().includes(individualSearch.toLowerCase().trim())) as cat}
																		<tr class="hover:bg-muted/10 transition-colors">
																			<td class="px-4 py-3 font-semibold">{cat.label}</td>
																			<td class="px-4 py-3 text-center font-mono">{cat.count !== null ? cat.count : '—'}</td>
																			<td class="px-4 py-3 text-right font-mono">{cat.sales !== null ? formatMoney(cat.sales) : '—'}</td>
																			<td class="px-4 py-3 text-right font-mono font-semibold text-teal-600 dark:text-teal-400">
																				{cat.finalProfit !== null && cat.finalProfit !== undefined ? formatMoney(cat.finalProfit) : '—'}
																			</td>
																			<td class="px-4 py-3 text-center">
																				{#if cat.count === null || cat.count > 0}
																					<button
																						type="button"
																						onclick={() => switchToEntries(s.id, s.name, cat.service)}
																						class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-semibold cursor-pointer"
																					>
																						<List class="h-3 w-3" />
																						View {cat.count !== null ? cat.count : 'Receipts'}
																					</button>
																				{:else}
																					<span class="text-muted-foreground/40 text-xs">—</span>
																				{/if}
																			</td>
																		</tr>
																	{/each}
																	<tr class="bg-amber-500/5">
																		<td class="px-4 py-3 font-bold text-amber-700 dark:text-amber-400">Credit to Collect (Outstanding)</td>
																		<td class="px-4 py-3 text-center font-mono text-muted-foreground">—</td>
																		<td class="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">{formatMoney(currentS.creditToCollect || 0)}</td>
																		<td class="px-4 py-3 text-right font-mono text-muted-foreground/40">—</td>
																		<td class="px-4 py-3"></td>
																	</tr>
																	<tr class="bg-muted/20 font-bold border-t-2 border-border">
																		<td class="px-4 py-3">Total Summary (Bookings)</td>
																		<td class="px-4 py-3 text-center font-mono">{currentS.bookingsCount}</td>
																		<td class="px-4 py-3 text-right font-mono">{formatMoney(currentS.totalSalesValue)}</td>
																		<td class="px-4 py-3 text-right font-mono text-teal-600 dark:text-teal-400">{formatMoney(currentS.totalFinalProfit || 0)}</td>
																		<td class="px-4 py-3"></td>
																	</tr>
																</tbody>
															</table>
														</div>
													{/if}
												{:else if expandedTab === 'entries'}
													<div class="flex items-center gap-1.5 overflow-x-auto pb-1 flex-nowrap">
														{#each Object.entries(SERVICE_LABELS) as [svc, label]}
															<button
																type="button"
																onclick={() => handleEntriesServiceChange(s.id, s.name, svc as ServiceType)}
																class={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
																	entriesServiceType === svc ? 'bg-primary text-primary-foreground border-primary' : 'border-border bg-background hover:bg-muted text-muted-foreground'
																}`}
															>
																{label}
															</button>
														{/each}
													</div>

													{#if entriesLoading}
														<div class="flex items-center justify-center py-10 text-muted-foreground gap-2 text-xs">
															<Loader2 class="h-4 w-4 animate-spin" />
															Loading items...
														</div>
													{:else if entriesData.length === 0}
														<div class="text-center py-10 text-xs text-muted-foreground border border-dashed border-border/60 rounded-xl">
															No {SERVICE_LABELS[entriesServiceType]} records found for <strong>{s.name}</strong>.
														</div>
													{:else if filteredEntriesData.length === 0}
														<div class="text-center py-10 text-xs text-muted-foreground border border-dashed border-border/60 rounded-xl space-y-2">
															<p>No {SERVICE_LABELS[entriesServiceType]} matching "<strong>{individualSearch}</strong>".</p>
															<button type="button" class="h-7 px-2.5 rounded-lg border border-border text-xs cursor-pointer" onclick={() => (individualSearch = '')}>
																Clear Search
															</button>
														</div>
													{:else if entriesServiceType === 'leads'}
														<div class="overflow-x-auto border border-border/60 rounded-xl">
															<table class="w-full text-left border-collapse text-xs">
																<thead>
																	<tr class="bg-muted/30 border-b border-border/60 text-muted-foreground font-semibold">
																		<th class="px-4 py-3 whitespace-nowrap">Lead #</th>
																		<th class="px-4 py-3 whitespace-nowrap">Lead Name</th>
																		<th class="px-4 py-3 whitespace-nowrap">Phone / Contact</th>
																		<th class="px-4 py-3 whitespace-nowrap">Services Interested</th>
																		<th class="px-4 py-3 whitespace-nowrap">Source</th>
																		<th class="px-4 py-3 text-center whitespace-nowrap">Status</th>
																		<th class="px-4 py-3 whitespace-nowrap">Logged Date</th>
																	</tr>
																</thead>
																<tbody class="divide-y divide-border/40 text-foreground">
																	{#each filteredEntriesData as row}
																		<tr class="hover:bg-muted/10">
																			<td class="px-4 py-3 font-mono font-semibold text-[11px] whitespace-nowrap">#{row.id}</td>
																			<td class="px-4 py-3 font-semibold">{row.name}</td>
																			<td class="px-4 py-3 font-mono text-muted-foreground whitespace-nowrap">{row.countryCode} {row.mobileNo}</td>
																			<td class="px-4 py-3 text-muted-foreground">{row.services || '—'}</td>
																			<td class="px-4 py-3 text-muted-foreground capitalize">{row.leadSource || '—'}</td>
																			<td class="px-4 py-3 text-center capitalize">{row.status}</td>
																			<td class="px-4 py-3 font-mono text-muted-foreground text-[11px] whitespace-nowrap">{formatDate(row.createdAt)}</td>
																		</tr>
																	{/each}
																</tbody>
															</table>
														</div>
													{:else if entriesServiceType === 'receipts'}
														<div class="overflow-x-auto border border-border/60 rounded-xl">
															<table class="w-full text-left border-collapse text-xs">
																<thead>
																	<tr class="bg-muted/30 border-b border-border/60 text-muted-foreground font-semibold">
																		<th class="px-4 py-3 whitespace-nowrap">Receipt #</th>
																		<th class="px-4 py-3 whitespace-nowrap">Customer Head</th>
																		<th class="px-4 py-3 whitespace-nowrap">Service Category</th>
																		<th class="px-4 py-3 text-right whitespace-nowrap">Amount</th>
																		<th class="px-4 py-3 text-center whitespace-nowrap">Payment Mode</th>
																		<th class="px-4 py-3 text-center whitespace-nowrap">Status</th>
																		<th class="px-4 py-3 whitespace-nowrap">Logged Date</th>
																	</tr>
																</thead>
																<tbody class="divide-y divide-border/40 text-foreground">
																	{#each filteredEntriesData as row}
																		<tr class="hover:bg-muted/10">
																			<td class="px-4 py-3 font-mono font-semibold text-[11px] whitespace-nowrap">{row.documentNumber || row.receiptId || `#${row.id}`}</td>
																			<td class="px-4 py-3 font-semibold">{row.headName ?? '—'}</td>
																			<td class="px-4 py-3 text-muted-foreground uppercase font-semibold">{row.service || '—'}</td>
																			<td class="px-4 py-3 text-right font-mono font-bold whitespace-nowrap">{formatMoney(row.amount ?? 0)}</td>
																			<td class="px-4 py-3 text-center capitalize text-muted-foreground">{row.paymentMode || 'cash'}</td>
																			<td class="px-4 py-3 text-center capitalize">{row.status}</td>
																			<td class="px-4 py-3 font-mono text-muted-foreground text-[11px] whitespace-nowrap">{formatDate(row.createdAt)}</td>
																		</tr>
																	{/each}
																</tbody>
															</table>
														</div>
													{:else}
														<div class="overflow-x-auto border border-border/60 rounded-xl">
															<table class="w-full text-left border-collapse text-xs">
																<thead>
																	<tr class="bg-muted/30 border-b border-border/60 text-muted-foreground font-semibold">
																		<th class="px-4 py-3 whitespace-nowrap">Document #</th>
																		<th class="px-4 py-3 whitespace-nowrap">Customer Head</th>
																		<th class="px-4 py-3 whitespace-nowrap">Details</th>
																		<th class="px-4 py-3 text-right whitespace-nowrap">Amount</th>
																		<th class="px-4 py-3 text-center whitespace-nowrap">Payment</th>
																		<th class="px-4 py-3 text-center whitespace-nowrap">Status</th>
																		<th class="px-4 py-3 whitespace-nowrap">Date</th>
																	</tr>
																</thead>
																<tbody class="divide-y divide-border/40 text-foreground">
																	{#each filteredEntriesData as row}
																		<tr class="hover:bg-muted/10">
																			<td class="px-4 py-3 font-mono font-semibold text-[11px] whitespace-nowrap">{row.documentNumber ?? `#${row.id}`}</td>
																			<td class="px-4 py-3 font-semibold">{row.headName ?? '—'}</td>
																			<td class="px-4 py-3 text-muted-foreground">{getEntryMainDetail(row, entriesServiceType)}</td>
																			<td class="px-4 py-3 text-right font-mono font-bold whitespace-nowrap">{formatMoney(row.payableAmount ?? row.amount ?? 0)}</td>
																			<td class="px-4 py-3 text-center capitalize">{row.paymentStatus}</td>
																			<td class="px-4 py-3 text-center capitalize">{row.processingStatus}</td>
																			<td class="px-4 py-3 font-mono text-muted-foreground text-[11px] whitespace-nowrap">{formatDate(row.createdAt)}</td>
																		</tr>
																	{/each}
																</tbody>
															</table>
														</div>
													{/if}
												{:else if expandedTab === 'profit'}
													{#if profitRecordsLoading}
														<div class="p-8 text-center text-muted-foreground flex items-center justify-center gap-2 text-xs">
															<Loader2 class="h-4 w-4 animate-spin text-primary" />
															<span>Loading profit records for {s.name}...</span>
														</div>
													{:else if profitRecordsError}
														<div class="p-6 text-center text-red-600 dark:text-red-400 bg-red-500/10 rounded-xl border border-red-500/30 space-y-2">
															<p class="font-bold text-xs">Error Loading Profit Records</p>
															<p class="text-[11px] font-mono">{profitRecordsError}</p>
															<button type="button" class="px-3 py-1 rounded-lg border border-red-500/40 text-xs font-semibold cursor-pointer" onclick={() => loadProfitRecords(s.id)}>
																Retry
															</button>
														</div>
													{:else if profitRecordsData.length === 0}
														<div class="p-8 text-center text-muted-foreground bg-muted/10 rounded-xl border border-dashed border-border/80 space-y-1">
															<p class="font-semibold text-foreground text-xs">No Profit Records Found</p>
															<p class="text-[11px]">No profit records exist for {s.name} matching selected filters.</p>
														</div>
													{:else}
														{@const openStatusCount = dateAndSearchFilteredProfitRecords.filter((r) => !r.isFinal).length}
														{@const closedStatusCount = dateAndSearchFilteredProfitRecords.filter((r) => r.isFinal).length}
														{@const openDealsList = filteredProfitRecordsData.filter((r) => !r.isFinal)}
														{@const closedDealsList = filteredProfitRecordsData.filter((r) => r.isFinal)}
														{@const openDealsProfit = openDealsList.reduce((acc, r) => acc + (r.profitAmount || 0), 0)}
														{@const closedDealsProfit = closedDealsList.reduce((acc, r) => acc + (r.profitAmount || 0), 0)}

														<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-muted/20 border border-border/60 rounded-xl text-xs">
															<div class="flex items-center gap-2 flex-wrap">
																<span class="text-xs font-bold text-foreground">Deal Status:</span>
																<button
																	type="button"
																	onclick={() => (profitDealStatusFilter = 'all')}
																	class={`inline-flex h-8 items-center px-3 rounded-lg border text-xs font-semibold cursor-pointer ${profitDealStatusFilter === 'all' ? 'bg-primary text-primary-foreground border-primary' : 'border-border bg-background text-muted-foreground'}`}
																>
																	All ({dateAndSearchFilteredProfitRecords.length})
																</button>
																<button
																	type="button"
																	onclick={() => (profitDealStatusFilter = 'open')}
																	class={`inline-flex h-8 items-center px-3 rounded-lg border text-xs font-semibold cursor-pointer ${profitDealStatusFilter === 'open' ? 'bg-amber-600 text-white border-amber-600' : 'border-border bg-background text-muted-foreground'}`}
																>
																	Open Deal ({openStatusCount})
																</button>
																<button
																	type="button"
																	onclick={() => (profitDealStatusFilter = 'closed')}
																	class={`inline-flex h-8 items-center px-3 rounded-lg border text-xs font-semibold cursor-pointer ${profitDealStatusFilter === 'closed' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-border bg-background text-muted-foreground'}`}
																>
																	Closed Deal ({closedStatusCount})
																</button>
															</div>
														</div>

														<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-muted/20 p-4 rounded-xl border border-border/60">
															<div>
																<span class="text-[11px] font-bold text-muted-foreground uppercase block">Closed Deals (Final Profit)</span>
																<span class="mt-1 text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 block">{formatMoney(closedDealsProfit)}</span>
																<span class="text-[11px] text-muted-foreground block font-mono">{closedDealsList.length} finalized</span>
															</div>
															<div>
																<span class="text-[11px] font-bold text-muted-foreground uppercase block">Open Deals (Estimated)</span>
																<span class="mt-1 text-base font-bold font-mono text-amber-600 dark:text-amber-400 block">{formatMoney(openDealsProfit)}</span>
																<span class="text-[11px] text-muted-foreground block font-mono">{openDealsList.length} open</span>
															</div>
															<div>
																<span class="text-[11px] font-bold text-muted-foreground uppercase block">Combined Net Profit</span>
																<span class="mt-1 text-base font-bold font-mono text-foreground block">{formatMoney(openDealsProfit + closedDealsProfit)}</span>
															</div>
															<div>
																<span class="text-[11px] font-bold text-muted-foreground uppercase block">Total Bookings Tracked</span>
																<span class="mt-1 text-base font-bold font-mono text-primary block">{closedDealsList.length} / {filteredProfitRecordsData.length} finalized</span>
															</div>
														</div>

														<div class="overflow-x-auto border border-border/60 rounded-xl">
															<table class="w-full min-w-[900px] text-left border-collapse text-xs">
																<thead>
																	<tr class="bg-muted/30 border-b border-border/60 text-muted-foreground font-semibold">
																		<th class="px-4 py-3.5 whitespace-nowrap">Document #</th>
																		<th class="px-4 py-3.5 whitespace-nowrap">Category</th>
																		<th class="px-4 py-3.5 text-center whitespace-nowrap">Deal Status</th>
																		<th class="px-4 py-3.5 text-right whitespace-nowrap">Payable Sale</th>
																		<th class="px-4 py-3.5 text-right whitespace-nowrap">Supplier Cost</th>
																		<th class="px-4 py-3.5 text-right whitespace-nowrap">Approved Cost</th>
																		<th class="px-4 py-3.5 text-right whitespace-nowrap">Open Deal</th>
																		<th class="px-4 py-3.5 text-right whitespace-nowrap">Closed Deal</th>
																		<th class="px-5 py-3.5 text-center whitespace-nowrap">Closed Date</th>
																	</tr>
																</thead>
																<tbody class="divide-y divide-border/40 text-foreground">
																	{#each filteredProfitRecordsData as row}
																		<tr class="hover:bg-muted/10 transition-colors">
																			<td class="px-4 py-3 font-mono text-[11px] whitespace-nowrap">
																				<div class="font-bold text-foreground">{row.documentNumber || `#${row.bookingId}`}</div>
																				<div class="text-muted-foreground text-[10px] mt-0.5">Booked: {formatDate(row.bookingCreatedAt)}</div>
																			</td>
																			<td class="px-4 py-3 text-muted-foreground font-semibold uppercase whitespace-nowrap">{row.bookingType}</td>
																			<td class="px-4 py-3 text-center whitespace-nowrap">
																				<span class={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${row.isFinal ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'}`}>
																					{row.isFinal ? 'Closed Deal' : 'Open Deal'}
																				</span>
																			</td>
																			<td class="px-4 py-3 text-right font-mono font-bold whitespace-nowrap">{formatMoney(row.payableAmount)}</td>
																			<td class="px-4 py-3 text-right font-mono text-muted-foreground whitespace-nowrap">{formatMoney(row.finalSupplierCost)}</td>
																			<td class="px-4 py-3 text-right font-mono text-muted-foreground whitespace-nowrap">
																				{row.accountsApprovedTotal !== null && row.accountsApprovedTotal !== undefined ? formatMoney(row.accountsApprovedTotal) : '—'}
																			</td>
																			<td class="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
																				{!row.isFinal ? formatMoney(row.profitAmount) : '—'}
																			</td>
																			<td class="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
																				{row.isFinal ? formatMoney(row.profitAmount) : '—'}
																			</td>
																			<td class="px-5 py-3 text-center font-mono text-[11px] text-muted-foreground whitespace-nowrap">
																				{row.isFinal && (row.finalizedAt || row.updatedAt) ? formatDate(row.finalizedAt || row.updatedAt) : '—'}
																			</td>
																		</tr>
																	{/each}
																</tbody>
															</table>
														</div>
													{/if}
												{/if}
											</div>
										</td>
									</tr>
								{/if}
							{/each}
						</tbody>
					</table>
				</div>
			</div>

			{#if rawReports.length > 0 && rawReports[0]}
				{@const first = rawReports[0]}
				<div class={`flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border text-xs font-medium ${first?.isReconciled ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400'}`}>
					<div class="flex items-center gap-2">
						{#if first?.isReconciled}
							<CheckCircle2 class="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
							<span><strong>Reconciliation Verified:</strong> Expected profit across all salesmen matches the Sales Entries totals perfectly.</span>
						{:else}
							<AlertCircle class="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
							<span><strong>Reconciliation Warning:</strong> Expected profit difference of {first?.reconciliationDifference ?? 0} BHD detected between booking tables and salesmen totals.</span>
						{/if}
					</div>
					<span class="text-[11px] font-mono text-muted-foreground">Authoritative Bookings Aggregate</span>
				</div>
			{/if}
		{/if}
	{/if}
</div>
