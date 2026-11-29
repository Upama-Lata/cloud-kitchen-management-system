import React from 'react';

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'orange',
  alert = false,
}) {
  const accentStyles = {
    orange: 'bg-brand-50 text-brand-600 border-brand-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    sky: 'bg-sky-50 text-sky-600 border-sky-100',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  }[accent] || 'bg-brand-50 text-brand-600 border-brand-100';

  return (
    <div
      className={`bg-white rounded-2xl border p-5 shadow-soft transition-all hover:shadow-card ${
        alert ? 'border-rose-300 ring-1 ring-rose-100' : 'border-slate-200/80'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500 truncate">{title}</p>
          <p className="mt-1.5 text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {subtitle && (
            <p className={`mt-1 text-xs font-medium ${alert ? 'text-rose-600' : 'text-slate-500'}`}>
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${accentStyles}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
