import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';
import { exportTablePdf } from '../../utils/pdf';

const TYPES = [
  'patients',
  'consultations',
  'consultations_by_department',
  'stock',
  'expiring',
  'stock_movements',
] as const;

type ReportType = (typeof TYPES)[number];
type ReportRow = Record<string, string | number | null | undefined>;

interface ReportResponse {
  data: ReportRow[];
}

export function ReportsPage(): ReactElement {
  const { t } = useTranslation();
  const [type, setType] = useState<ReportType>('patients');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [data, setData] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const validateDates = (): string | null => {
    if (start && end && start > end) return t('reports.start_after_end');
    return null;
  };

  const load = async (): Promise<void> => {
    setError('');
    const validationError = validateDates();
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get<ReportResponse>(`/reports/${type}`, {
        params: {
          start: start || undefined,
          end: end || undefined,
        },
      });
      setData(res.data.data ?? []);
    } catch (e: any) {
      const code = e?.response?.data?.error;
      if (code === 'START_DATE_AFTER_END_DATE') setError(t('reports.start_after_end'));
      else if (code?.includes('INVALID')) setError(t('reports.date_invalid'));
      else setError(e?.message ?? t('common.error'));
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = (): void => {
    if (!data.length) return;
    const headers = Object.keys(data[0]);
    const esc = (v: unknown): string => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [
      headers.join(','),
      ...data.map((r) => headers.map((h) => esc(r[h])).join(',')),
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabd-${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = async (): Promise<void> => {
    if (!data.length) return;
    const headers = Object.keys(data[0]);
    const rows = data.map((r) => headers.map((h) => String(r[h] ?? '')));
    await exportTablePdf(`NABD – ${type}`, headers, rows);
  };

  const headers = data.length ? Object.keys(data[0]) : [];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('reports.title')}</h1>

      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 items-end [&>*]:w-full sm:[&>*]:w-auto [&_input]:w-full [&_select]:w-full">
        <div>
          <label className="block text-xs mb-1">{t('reports.title')}</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ReportType)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {t(`reports.${tp}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs mb-1">{t('reports.start')}</label>
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs mb-1">{t('reports.end')}</label>
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>

        <button
          onClick={() => void load()}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-nabd-green text-white text-sm disabled:opacity-60"
        >
          {loading ? t('common.loading') : t('reports.generate')}
        </button>

        <button
          onClick={exportCsv}
          disabled={!data.length}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm disabled:opacity-40"
        >
          {t('reports.export_csv')}
        </button>

        <button
          onClick={() => void exportPdf()}
          disabled={!data.length}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm disabled:opacity-40"
        >
          {t('reports.export_pdf')}
        </button>
      </div>

      {error && (
        <div className="text-sm text-nabd-red bg-nabd-red/10 p-3 rounded-lg">{error}</div>
      )}

      {data.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="table-cards w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="text-start p-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((r, i) => (
                <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                  {headers.map((h) => (
                    <td key={h} data-label={h} className="p-3">
                      {String(r[h] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}