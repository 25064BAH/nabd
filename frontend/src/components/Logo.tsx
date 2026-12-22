export function Logo({ size = 48, withText = false }: { size?: number; withText?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/logo/logo.png"
        alt="NABD نبض"
        width={size}
        height={size}
        className="object-contain"
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
      />
      {withText && (
        <div>
          <div className="text-xl font-bold tracking-tight text-nabd-green">NABD <span className="font-arabic">نبض</span></div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Healthcare & Pharmacy OS</div>
        </div>
      )}
    </div>
  );
}