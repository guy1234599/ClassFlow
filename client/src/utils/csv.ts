/** Pure CSV writer: UTF-8 BOM, CRLF, quotes, spreadsheet formula neutralization. */
export type AttendanceCsvRow = {
  studentId: string;
  checkedInAt: string;
  method: string;
  displayName?: string;
};

function cell(value: unknown): string {
  const original = String(value ?? '');
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/u.test(original)
    ? "'" + original
    : original;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function attendanceCsv(rows: AttendanceCsvRow[]): string {
  const header = ['student_id', 'display_name', 'checked_in_at', 'method'];
  const values = rows.map(row => [
    row.studentId, row.displayName ?? '', row.checkedInAt, row.method,
  ]);
  return '\uFEFF' + [header, ...values]
    .map(cells => cells.map(cell).join(','))
    .join('\r\n') + '\r\n';
}

export function downloadAttendanceCsv(rows: AttendanceCsvRow[], filename = 'attendance.csv') {
  const url = URL.createObjectURL(
    new Blob([attendanceCsv(rows)], { type: 'text/csv;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
