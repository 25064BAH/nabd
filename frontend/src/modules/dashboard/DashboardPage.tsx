import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, Stethoscope, Pill, AlertTriangle, Clock, UserCheck, PackageX, CalendarClock, FileText } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar, CartesianGrid } from 'recharts';
import { Card } from '../../components/Card';
import { api } from '../../services/api';

export function DashboardPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/stats').then(r => setStats(r.data)).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-center py-10 text-slate-500">{t('common.loading')}</div>;
  if (!stats) return <div className="text-center py-10 text-nabd-red">{t('common.error')}</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('nav.dashboard')}</h1>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 [&>*]:min-w-0 [&>*]:break-words">
        <Card title={t('dashboard.patients')} value={stats.patients} icon={Users} />
        <Card title={t('dashboard.consultations')} value={stats.consultations} icon={Stethoscope} />
        <Card title={t('dashboard.today')} value={stats.consultations_today} icon={Clock} />
        <Card title={t('dashboard.medications')} value={stats.medications} icon={Pill} />
        <Card title={t('dashboard.rupture')} value={stats.stock_rupture} icon={PackageX} color="red" />
        <Card title={t('dashboard.low_stock')} value={stats.stock_low} icon={AlertTriangle} color="amber" />
        <Card title={t('dashboard.expiring')} value={stats.expiring} icon={CalendarClock} color="amber" />
        <Card title={t('dashboard.pending_rx')} value={stats.pending_prescriptions} icon={FileText} color="blue" />
        <Card title={t('dashboard.active_users')} value={stats.active_users} icon={UserCheck} color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 [&>*]:min-w-0">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold mb-3">{t('dashboard.consult_trend')}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={stats.charts.consult_trend}>
              <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0FA968" stopOpacity={0.6}/><stop offset="95%" stopColor="#0FA968" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="date" fontSize={10} />
              <YAxis fontSize={10} />
              <Tooltip />
              <Area type="monotone" dataKey="total" stroke="#0FA968" fill="url(#g1)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold mb-3">{t('dashboard.by_department')}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={stats.charts.by_department}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" fontSize={10} />
              <YAxis fontSize={10} />
              <Tooltip />
              <Bar dataKey="value" fill="#0FA968" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 lg:col-span-2">
          <h3 className="font-semibold mb-3">{t('dashboard.med_consumption')}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={stats.charts.med_consumption} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" fontSize={10} />
              <YAxis type="category" dataKey="name" width={window.innerWidth < 640 ? 100 : 160} fontSize={10} />
              <Tooltip />
              <Bar dataKey="total" fill="#E5254B" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}