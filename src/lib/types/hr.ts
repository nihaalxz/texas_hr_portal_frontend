export type HrRole = 'hr_admin' | 'hr_manager' | 'hr_viewer';

export interface LoginRequest {
	email: string;
	password: string;
}

export interface LoginResponse {
	accessToken: string;
	refreshToken: string;
	id: number;
	role: HrRole | string;
	name: string;
	email: string;
}

export interface HrUserMe {
	id: number;
	name: string;
	email: string;
	role: HrRole | string;
	isActive: boolean;
	lastLoginAt?: string | null;
}

export interface SalaryProfile {
	id: number;
	portalType: string;
	portalUserId: number;
	employeeName: string;
	employeeEmail: string;
	employeeCode: string;
	basicSalary: number;
	defaultMonthlyIncentive: number;
	currency: string;
	effectiveFrom: string;
	effectiveTo?: string | null;
	status: string;
	remarks?: string | null;
	createdAt: string;
	updatedAt?: string | null;
	wallet: number;
	designation?: string | null;
}

export interface CreateSalaryProfileRequest {
	portalType: string;
	portalUserId: number;
	employeeCode?: string | null;
	basicSalary: number;
	defaultMonthlyIncentive: number;
	currency?: string;
	effectiveFrom: string;
	remarks?: string | null;
	openingBalance?: number | null;
	employeeName?: string | null;
	employeeEmail?: string | null;
	designation?: string | null;
}

export interface UpdateSalaryProfileRequest {
	newBasicSalary: number;
	newMonthlyIncentive: number;
	reason: string;
	effectiveDate: string;
	remarks?: string | null;
}

export interface SalaryRevision {
	id: number;
	salaryProfileId: number;
	oldBasicSalary: number;
	newBasicSalary: number;
	oldMonthlyIncentive: number;
	newMonthlyIncentive: number;
	reason: string;
	effectiveDate: string;
	changedBy: number;
	createdAt: string;
}

export interface SalaryPayment {
	id: number;
	salaryProfileId: number;
	portalType: string;
	portalUserId: number;
	employeeName: string;
	employeeCode: string;
	payrollMonth: number;
	payrollYear: number;
	basicSalary: number;
	incentive: number;
	bonus: number;
	allowance: number;
	deduction: number;
	netSalary: number;
	paymentMethod: string;
	cashAccountId?: number | null;
	cashAccountName?: string | null;
	bankAccountId?: number | null;
	bankAccountName?: string | null;
	transactionReference: string;
	paymentDate: string;
	paidByUserId: number;
	status: string;
	remarks?: string | null;
	createdAt: string;
	updatedAt?: string | null;
	payoutType?: string;
}

export interface CreateSalaryPaymentRequest {
	salaryProfileId: number;
	payrollMonth: number;
	payrollYear: number;
	basicSalary: number;
	incentive: number;
	bonus: number;
	allowance: number;
	deduction: number;
	paymentMethod?: 'Unassigned' | 'Cash Account' | 'Bank Account' | null;
	cashAccountId?: number | null;
	bankAccountId?: number | null;
	transactionReference?: string | null;
	paymentDate: string;
	status?: 'PendingAccount' | 'Pending' | 'Paid';
	remarks?: string | null;
	payoutType?: 'SalaryPayout' | 'Advance' | 'ExtraIncentive';
}

export interface StaffWalletSummary {
	salaryProfileId: number;
	portalType: string;
	portalUserId: number;
	employeeName: string;
	employeeEmail: string;
	employeeCode: string;
	basicSalary: number;
	defaultMonthlyIncentive: number;
	currency: string;
	wallet: number;
	walletStatus: string;
	effectiveFrom: string;
	status: string;
	lastAccruedMonth?: number | null;
	lastAccruedYear?: number | null;
	lastTransactionAt?: string | null;
	designation?: string | null;
	periodAdvances?: number;
	periodPaidAmount?: number;
}

export interface StaffWalletTransaction {
	id: number;
	salaryProfileId: number;
	transactionType: string;
	amount: number;
	balanceBefore: number;
	balanceAfter: number;
	payrollMonth?: number | null;
	payrollYear?: number | null;
	salaryPaymentId?: number | null;
	financialTransactionId?: number | null;
	description: string;
	remarks?: string | null;
	createdBy: number;
	createdAt: string;
}

export interface StaffWalletStatement {
	profile: StaffWalletSummary;
	transactions: StaffWalletTransaction[];
}

export interface WalletAdjustmentRequest {
	adjustmentType: 'OpeningBalance' | 'ExtraIncentive' | 'Deduction' | 'Adjustment';
	amount: number;
	description: string;
	payrollMonth?: number | null;
	payrollYear?: number | null;
	remarks?: string | null;
	transactionDate?: string | null;
}

export interface MonthlyAccrualPreviewItem {
	salaryProfileId: number;
	employeeName: string;
	employeeCode: string;
	portalType: string;
	basicSalary: number;
	defaultMonthlyIncentive: number;
	currentWallet: number;
	alreadyAccrued: boolean;
	effectiveFrom: string;
}

export interface RunMonthlyAccrualResponse {
	payrollMonth: number;
	payrollYear: number;
	accruedCount: number;
	skippedCount: number;
	totalAccruedAmount: number;
	createdTransactions: StaffWalletTransaction[];
}

export interface PaymentSourcesResponse {
	cashAccounts: Array<{ id: number; name: string; currentBalance: number }>;
	bankAccounts: Array<{ id: number; bankName: string; accountNumber: string; currentBalance: number }>;
}

export interface HrStaffDirectoryItem {
	portalType: string;
	portalUserId: number;
	name: string;
	email: string;
	portalRole?: string | null;
	hasSalaryProfile: boolean;
	salaryProfileId?: number | null;
	employeeCode?: string | null;
	designation?: string | null;
	basicSalary: number;
	defaultMonthlyIncentive: number;
	monthlyPackage: number;
	currency: string;
	wallet: number;
	walletStatus?: string | null;
	profileStatus?: string | null;
	effectiveFrom?: string | null;
}

export interface HrPortalBreakdownItem {
	portalType: string;
	staffCount: number;
	profiledCount: number;
	activeProfileCount: number;
	monthlyCommitment: number;
	owedToStaff: number;
	advancesHeld: number;
}

export interface HrDashboardResponse {
	totalDirectoryStaff: number;
	activeSalaryProfiles: number;
	unconfiguredStaffCount: number;
	monthlyPayrollCommitment: number;
	totalOwedToStaff: number;
	totalAdvancesPaid: number;
	netWalletBalance: number;
	owedStaffCount: number;
	advanceStaffCount: number;
	settledStaffCount: number;
	portalBreakdown: HrPortalBreakdownItem[];
	recentPayments: SalaryPayment[];
}

export interface HrEmployeeDossier {
	profile: SalaryProfile;
	statement: StaffWalletStatement;
	revisions: SalaryRevision[];
	payments: SalaryPayment[];
}

export type LeaveType = 'medical' | 'non_medical';
export type LeaveDurationType = 'half_day' | 'full_day' | 'custom';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface LeaveProof {
	id: number;
	leaveRequestId: number;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	uploadedAt: string;
}

export interface LeaveRequest {
	id: number;
	portalType: string;
	portalUserId: number;
	salaryProfileId?: number | null;
	staffName: string;
	staffEmail: string;
	employeeCode: string;
	leaveType: LeaveType | string;
	durationType: LeaveDurationType | string;
	halfDaySession?: string | null;
	startDate: string;
	endDate: string;
	totalDays: number;
	description: string;
	status: LeaveStatus | string;
	deductFromWallet: boolean;
	walletAdjustmentType?: string | null;
	walletImpactAmount: number;
	walletTransactionId?: number | null;
	walletPostedAt?: string | null;
	reviewedByUserId?: number | null;
	reviewedByName?: string | null;
	reviewRemarks?: string | null;
	reviewedAt?: string | null;
	createdByUserId: number;
	createdByName: string;
	createdAt: string;
	updatedAt: string;
	proofs: LeaveProof[];
}

export interface ReviewLeaveRequestInput {
	status: 'Approved' | 'Rejected' | 'Cancelled';
	reviewRemarks?: string | null;
	deductFromWallet?: boolean;
	walletAdjustmentType?: 'Deduction' | 'Adjustment' | 'ExtraIncentive';
	walletImpactAmount?: number;
	walletRemarks?: string | null;
}

export interface PostLeaveWalletImpactInput {
	adjustmentType: 'Deduction' | 'Adjustment' | 'ExtraIncentive';
	amount: number;
	remarks?: string | null;
}

export type ReminderTargetScope = 'Staff' | 'Portal' | 'All';
export type ReminderFrequency = 'Monthly' | 'Quarterly' | 'Yearly' | 'OneTime';
export type ReminderDueState = 'Overdue' | 'DueToday' | 'DueSoon' | 'Upcoming' | 'Completed' | 'Paused';

export interface StaffReminderCompletion {
	id: number;
	reminderId: number;
	portalType: string;
	portalUserId: number;
	staffName: string;
	periodYear: number;
	periodMonth: number;
	completedByUserId: number;
	completedByName: string;
	completedAt: string;
	notes?: string | null;
}

export interface StaffReminder {
	id: number;
	targetScope: ReminderTargetScope | string;
	portalType?: string | null;
	portalUserId?: number | null;
	staffName: string;
	staffEmail: string;
	employeeCode: string;
	title: string;
	category: string;
	description: string;
	frequency: ReminderFrequency | string;
	dueDayOfMonth?: number | null;
	nextDueDate: string;
	remindDaysBefore: number;
	isActive: boolean;
	currentCycleYear: number;
	currentCycleMonth: number;
	currentDueDate: string;
	dueState: ReminderDueState | string;
	isCompletedForCycle: boolean;
	completionCountForCycle: number;
	myCompletion?: StaffReminderCompletion | null;
	completions: StaffReminderCompletion[];
	createdByUserId: number;
	createdByName: string;
	createdAt: string;
	updatedAt: string;
}

export interface SaveStaffReminderInput {
	targetScope: ReminderTargetScope;
	portalType?: string | null;
	portalUserId?: number | null;
	staffName?: string | null;
	staffEmail?: string | null;
	employeeCode?: string | null;
	title: string;
	category: string;
	description?: string | null;
	frequency: ReminderFrequency;
	dueDayOfMonth?: number | null;
	nextDueDate: string;
	remindDaysBefore: number;
	isActive: boolean;
}

export interface CompleteStaffReminderInput {
	portalType: string;
	portalUserId: number;
	staffName?: string | null;
	staffEmail?: string | null;
	notes?: string | null;
	periodYear?: number | null;
	periodMonth?: number | null;
}

export interface SalesmanProfitRecord {
	id: number;
	salesmanId: number;
	bookingType: string;
	bookingId: number;
	documentNumber?: string | null;
	payableAmount: number;
	finalSupplierCost: number;
	profitAmount: number;
	profitType: string | number;
	supplierCostSource: string | number;
	accountsApprovedTotal?: number | null;
	rejectionFee?: number | null;
	isFinal: boolean;
	bookingCreatedAt: string;
	finalizedAt?: string | null;
	lastReconciledAt?: string | null;
	createdAt: string;
	updatedAt: string;
	clientName?: string | null;
}

export interface SalesmanReportItem {
	id: number;
	name: string;
	email: string;
	leadsCount: number;
	bookingsCount: number;
	totalSalesValue: number;
	totalProfit: number;
	flightCount: number;
	flightSales: number;
	flightProfit: number;
	hotelCount: number;
	hotelSales: number;
	hotelProfit: number;
	visaCount: number;
	visaSales: number;
	visaProfit: number;
	vfsCount: number;
	vfsSales: number;
	vfsProfit: number;
	holidayCount: number;
	holidaySales: number;
	holidayProfit: number;
	transportCount: number;
	transportSales: number;
	transportProfit: number;
	otherCount: number;
	otherSales: number;
	otherProfit: number;
	creditToCollect: number;
	totalFinalProfit: number;
	flightFinalProfit: number;
	hotelFinalProfit: number;
	visaFinalProfit: number;
	vfsFinalProfit: number;
	holidayFinalProfit: number;
	transportFinalProfit: number;
	otherFinalProfit: number;
	isReconciled?: boolean;
	reconciliationDifference?: number;
}
