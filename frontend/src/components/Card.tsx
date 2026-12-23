export function Card({ title, value, icon: Icon, color = 'green' }: { title: string; value: number | string; icon?: any; color?: 'green' | 'red' | 'amber' | 'blue' }) {
  const colors: Record<string, string> = {
    green: 'bg-nabd-green/10 text-nabd-green',
    red: 'bg-nabd-red/10 text-nabd-red',
    amber: 'bg-amber-500/10 text-amber-600',
    blue: 'bg-blue-500/10 text-blue-600',
  };
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl min-w-0 p-3 sm:p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col items-start sm:flex-row sm:items-center gap-2 sm:gap-3">
      {Icon && <div className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center ${colors[color]}`}><Icon size={20} /></div>}
      <div className="min-w-0 w-full">
        <div className="text-xs leading-snug break-words hyphens-auto text-slate-500 dark:text-slate-400">{title}</div>
        <div className="text-xl sm:text-2xl font-bold break-words">{value}</div>
      </div>
    </div>
  );
}