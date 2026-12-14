export function exportToCSV(
	filename: string,
	headers: string[],
	rows: (string | number | boolean | null | undefined)[][]
): boolean {
	if (!rows || rows.length === 0) {
		return false;
	}

	const formatCell = (cell: unknown): string => {
		if (cell === null || cell === undefined) return '""';
		const str = String(cell).replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
		return `"${str}"`;
	};

	const csvLines = [
		headers.map(formatCell).join(','),
		...rows.map((row) => row.map(formatCell).join(','))
	];

	const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
		type: 'text/csv;charset=utf-8;'
	});

	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.setAttribute('href', url);
	link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
	return true;
}
