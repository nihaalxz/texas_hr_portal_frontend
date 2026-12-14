import { apiFetch, apiFetchBlob } from '$lib/api/client';
import type {
	CreateSalaryPaymentRequest,
	CreateSalaryProfileRequest,
	HrDashboardResponse,
	HrEmployeeDossier,
	HrStaffDirectoryItem,
	HrUserMe,
	LeaveRequest,
	LoginRequest,
	LoginResponse,
	MonthlyAccrualPreviewItem,
	PaymentSourcesResponse,
	PostLeaveWalletImpactInput,
	ReviewLeaveRequestInput,
	RunMonthlyAccrualResponse,
	SalaryPayment,
	SalaryProfile,
	SalesmanProfitRecord,
	SalesmanReportItem,
	SaveStaffReminderInput,
	StaffReminder,
	CompleteStaffReminderInput,
	StaffWalletStatement,
	StaffWalletTransaction,
	UpdateSalaryProfileRequest,
	WalletAdjustmentRequest
} from '$lib/types/hr';

function buildQuery(params: Record<string, string | number | null | undefined>): string {
	const search = new URLSearchParams();
	for (const [key, val] of Object.entries(params)) {
		if (val !== null && val !== undefined && String(val).trim() !== '') {
			search.set(key, String(val));
		}
	}
	const qs = search.toString();
	return qs ? `?${qs}` : '';
}

export const hrApi = {
	// Auth
	login: (body: LoginRequest) =>
		apiFetch<LoginResponse>('/api/auth/login', {
			method: 'POST',
			body: JSON.stringify(body),
			skipAuthRefresh: true
		}),
	logout: (refreshToken: string | null) =>
		apiFetch<void>('/api/auth/logout', {
			method: 'POST',
			body: JSON.stringify({ refreshToken })
		}),
	me: () => apiFetch<HrUserMe>('/api/auth/me'),

	// Dashboard & Cross-Portal Staff
	getDashboard: () => apiFetch<HrDashboardResponse>('/api/hr/dashboard'),
	getStaffDirectory: (filters?: {
		portalType?: string;
		profileStatus?: string;
		balanceState?: string;
		profileState?: string;
		search?: string;
	}) =>
		apiFetch<HrStaffDirectoryItem[]>(
			`/api/hr/staff${buildQuery({
				portalType: filters?.portalType,
				profileStatus: filters?.profileStatus,
				balanceState: filters?.balanceState,
				profileState: filters?.profileState,
				search: filters?.search
			})}`
		),
	getEmployeeDossier: (
		profileId: number,
		filters?: { month?: number | null; year?: number | null; type?: string }
	) =>
		apiFetch<HrEmployeeDossier>(
			`/api/hr/staff/${profileId}/dossier${buildQuery({
				month: filters?.month,
				year: filters?.year,
				type: filters?.type
			})}`
		),

	// Salary Profiles
	createProfile: (body: CreateSalaryProfileRequest) =>
		apiFetch<SalaryProfile>('/api/hr/profiles', {
			method: 'POST',
			body: JSON.stringify(body)
		}),
	updateProfile: (profileId: number, body: UpdateSalaryProfileRequest) =>
		apiFetch<SalaryProfile>(`/api/hr/profiles/${profileId}`, {
			method: 'PUT',
			body: JSON.stringify(body)
		}),
	updateProfileStatus: (profileId: number, status: 'Active' | 'Inactive', remarks?: string) =>
		apiFetch<SalaryProfile>(`/api/hr/profiles/${profileId}/status`, {
			method: 'PUT',
			body: JSON.stringify({ status, remarks })
		}),

	// Wallets & Accruals
	getWalletStatement: (
		profileId: number,
		filters?: { month?: number | null; year?: number | null; type?: string }
	) =>
		apiFetch<StaffWalletStatement>(
			`/api/hr/wallets/${profileId}/statement${buildQuery({
				month: filters?.month,
				year: filters?.year,
				type: filters?.type
			})}`
		),
	recordWalletAdjustment: (profileId: number, body: WalletAdjustmentRequest) =>
		apiFetch<StaffWalletTransaction>(`/api/hr/wallets/${profileId}/adjustments`, {
			method: 'POST',
			body: JSON.stringify(body)
		}),
	previewAccruals: (month: number, year: number) =>
		apiFetch<MonthlyAccrualPreviewItem[]>(
			`/api/hr/accruals/preview${buildQuery({ month, year })}`
		),
	runAccruals: (payrollMonth: number, payrollYear: number) =>
		apiFetch<RunMonthlyAccrualResponse>('/api/hr/accruals', {
			method: 'POST',
			body: JSON.stringify({ payrollMonth, payrollYear })
		}),

	// Payments
	getPayments: (filters?: {
		status?: string;
		month?: number | null;
		year?: number | null;
		portalType?: string;
	}) =>
		apiFetch<SalaryPayment[]>(
			`/api/hr/payments${buildQuery({
				status: filters?.status,
				month: filters?.month,
				year: filters?.year,
				portalType: filters?.portalType
			})}`
		),
	createPayment: (body: CreateSalaryPaymentRequest) =>
		apiFetch<SalaryPayment>('/api/hr/payments', {
			method: 'POST',
			body: JSON.stringify(body)
		}),
	updatePaymentStatus: (paymentId: number, status: 'Cancelled', remarks?: string) =>
		apiFetch<SalaryPayment>(`/api/hr/payments/${paymentId}/status`, {
			method: 'PUT',
			body: JSON.stringify({ status, remarks })
		}),
	getPaymentSources: () => apiFetch<PaymentSourcesResponse>('/api/hr/payment-sources'),

	// PDFs
	openSalarySlipPdf: async (paymentId: number) => {
		const blob = await apiFetchBlob(`/api/hr/documents/slip/${paymentId}/pdf`);
		const url = URL.createObjectURL(blob);
		window.open(url, '_blank', 'noopener,noreferrer');
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	},
	downloadWalletStatementPdf: async (
		profileId: number,
		filters?: { month?: number | null; year?: number | null; type?: string }
	) => {
		const blob = await apiFetchBlob(
			`/api/hr/documents/wallet/${profileId}/statement/pdf${buildQuery({
				month: filters?.month,
				year: filters?.year,
				type: filters?.type
			})}`
		);
		const url = URL.createObjectURL(blob);
		window.open(url, '_blank', 'noopener,noreferrer');
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	},

	// Leave Requests
	getLeaveRequests: (filters?: {
		portalType?: string;
		leaveType?: string;
		durationType?: string;
		status?: string;
		search?: string;
		fromDate?: string;
		toDate?: string;
	}) =>
		apiFetch<LeaveRequest[]>(
			`/api/hr/leave-requests${buildQuery({
				portalType: filters?.portalType,
				leaveType: filters?.leaveType,
				durationType: filters?.durationType,
				status: filters?.status,
				search: filters?.search,
				fromDate: filters?.fromDate,
				toDate: filters?.toDate
			})}`
		),
	createLeaveRequest: (formData: FormData) =>
		apiFetch<LeaveRequest>('/api/hr/leave-requests', {
			method: 'POST',
			body: formData
		}),
	reviewLeaveRequest: (id: number, body: ReviewLeaveRequestInput) =>
		apiFetch<LeaveRequest>(`/api/hr/leave-requests/${id}/status`, {
			method: 'PUT',
			body: JSON.stringify(body)
		}),
	postLeaveWalletImpact: (id: number, body: PostLeaveWalletImpactInput) =>
		apiFetch<LeaveRequest>(`/api/hr/leave-requests/${id}/wallet-post`, {
			method: 'POST',
			body: JSON.stringify(body)
		}),
	openLeaveProof: async (leaveId: number, proofId: number) => {
		const blob = await apiFetchBlob(`/api/hr/leave-requests/${leaveId}/proofs/${proofId}`);
		const url = URL.createObjectURL(blob);
		window.open(url, '_blank', 'noopener,noreferrer');
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	},

	// Staff Reminders
	getStaffReminders: (filters?: {
		portalType?: string;
		category?: string;
		frequency?: string;
		isActive?: boolean;
		search?: string;
	}) =>
		apiFetch<StaffReminder[]>(
			`/api/hr/staff-reminders${buildQuery({
				portalType: filters?.portalType,
				category: filters?.category,
				frequency: filters?.frequency,
				isActive: filters?.isActive === undefined ? undefined : String(filters.isActive),
				search: filters?.search
			})}`
		),
	createStaffReminder: (body: SaveStaffReminderInput) =>
		apiFetch<StaffReminder>('/api/hr/staff-reminders', {
			method: 'POST',
			body: JSON.stringify(body)
		}),
	updateStaffReminder: (id: number, body: SaveStaffReminderInput) =>
		apiFetch<StaffReminder>(`/api/hr/staff-reminders/${id}`, {
			method: 'PUT',
			body: JSON.stringify(body)
		}),
	setStaffReminderActive: (id: number, isActive: boolean) =>
		apiFetch<StaffReminder>(`/api/hr/staff-reminders/${id}/active`, {
			method: 'PUT',
			body: JSON.stringify({ isActive })
		}),
	deleteStaffReminder: (id: number) =>
		apiFetch<void>(`/api/hr/staff-reminders/${id}`, {
			method: 'DELETE'
		}),
	markStaffReminderCompleted: (id: number, body: CompleteStaffReminderInput) =>
		apiFetch<StaffReminder>(`/api/hr/staff-reminders/${id}/complete`, {
			method: 'POST',
			body: JSON.stringify(body)
		}),
	reopenStaffReminder: (
		id: number,
		body: { portalType: string; portalUserId: number; periodYear?: number; periodMonth?: number }
	) =>
		apiFetch<StaffReminder>(`/api/hr/staff-reminders/${id}/reopen`, {
			method: 'POST',
			body: JSON.stringify(body)
		}),

	// Salesmen Performance Report
	getSalesmenReport: (filters?: { startDate?: string; endDate?: string }) =>
		apiFetch<SalesmanReportItem[]>(
			`/api/hr/reports/salesmen${buildQuery({
				startDate: filters?.startDate,
				endDate: filters?.endDate
			})}`
		),
	getSalesmanProfitRecords: (
		salesmanId: number,
		filters?: { startDate?: string; endDate?: string }
	) =>
		apiFetch<SalesmanProfitRecord[]>(
			`/api/hr/reports/salesmen/${salesmanId}/profit-records${buildQuery({
				startDate: filters?.startDate,
				endDate: filters?.endDate
			})}`
		),
	getSalesmanProfitAdjustments: (salesmanId: number) =>
		apiFetch<Array<{ bookingType?: string; bookingId?: number; documentNumber?: string; newProfit?: number }>>(
			`/api/hr/reports/salesmen/profit-adjustments${buildQuery({ salesmanId })}`
		),
	getSalesEntriesByType: (
		serviceType: string,
		filters?: { page?: number; pageSize?: number; startDate?: string; endDate?: string }
	) =>
		apiFetch<{ items?: any[] }>(
			`/api/hr/reports/salesmen/entries/${encodeURIComponent(serviceType)}${buildQuery({
				page: filters?.page ?? 1,
				pageSize: filters?.pageSize ?? 500,
				startDate: filters?.startDate,
				endDate: filters?.endDate
			})}`
		),
	openSalesmenSummaryPdf: async (filters?: { startDate?: string; endDate?: string }) => {
		const blob = await apiFetchBlob(
			`/api/hr/reports/salesmen/summary/pdf${buildQuery({
				startDate: filters?.startDate,
				endDate: filters?.endDate
			})}`
		);
		const url = URL.createObjectURL(blob);
		window.open(url, '_blank', 'noopener,noreferrer');
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	},
	openSalesmanDetailPdf: async (
		salesmanId: number,
		filters?: { salesmanName?: string; startDate?: string; endDate?: string }
	) => {
		const blob = await apiFetchBlob(
			`/api/hr/reports/salesmen/${salesmanId}/detail/pdf${buildQuery({
				salesmanName: filters?.salesmanName,
				startDate: filters?.startDate,
				endDate: filters?.endDate
			})}`
		);
		const url = URL.createObjectURL(blob);
		window.open(url, '_blank', 'noopener,noreferrer');
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}
};
