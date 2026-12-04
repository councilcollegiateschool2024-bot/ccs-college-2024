import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface VerticalMenuItem {
  id: string;
  label: string;
  subtitle?: string;
  meta?: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger' | 'amber';
}

interface VerticalMenuBoxProps {
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  items: VerticalMenuItem[];
  activeId?: string;
  emptyText?: string;
  compact?: boolean;
  className?: string;
  ariaLabel?: string;
}

export const VerticalMenuBox: React.FC<VerticalMenuBoxProps> = ({
  title,
  subtitle,
  headerRight,
  items,
  activeId,
  emptyText,
  compact = false,
  className = '',
  ariaLabel,
}) => {
  return (
    <section
      aria-label={ariaLabel || title || 'Menu'}
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden ${className}`}
    >
      {(title || subtitle || headerRight) && (
        <div
          className={`${
            compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
          } bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2`}
        >
          <div className="min-w-0 flex-1">
            {title && (
              <h2 className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {headerRight && (
            <div className="flex-shrink-0 text-[11px] font-medium text-slate-500 font-mono tabular-nums">
              {headerRight}
            </div>
          )}
        </div>
      )}

      {items.length > 0 ? (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeId !== undefined && activeId === item.id;
            const isDanger = item.tone === 'danger';
            const isAmber = item.tone === 'amber';

            const rowClass = isActive
              ? isDanger
                ? 'bg-red-50/90 text-red-950'
                : 'bg-emerald-50/90 text-emerald-950'
              : isDanger
                ? 'bg-white hover:bg-red-50/60 text-red-900'
                : 'bg-white hover:bg-emerald-50/50 text-slate-800';

            const iconBoxClass = isActive
              ? isDanger
                ? 'bg-red-700 text-white'
                : 'bg-emerald-800 text-amber-300'
              : isDanger
                ? 'bg-red-50 text-red-700 group-hover:bg-red-700 group-hover:text-white'
                : isAmber
                  ? 'bg-amber-50 text-amber-700 group-hover:bg-amber-600 group-hover:text-white'
                  : 'bg-emerald-50 text-emerald-800 group-hover:bg-emerald-800 group-hover:text-amber-300';

            const titleClass = isActive
              ? isDanger
                ? 'text-red-950 font-bold'
                : 'text-emerald-950 font-bold'
              : isDanger
                ? 'text-red-800 font-semibold group-hover:text-red-950'
                : 'text-slate-900 font-semibold group-hover:text-emerald-950';

            const arrowClass = isActive
              ? isDanger
                ? 'text-red-700 translate-x-0.5'
                : 'text-emerald-800 translate-x-0.5'
              : isDanger
                ? 'text-red-400 group-hover:text-red-700 group-hover:translate-x-0.5'
                : 'text-slate-400 group-hover:text-emerald-800 group-hover:translate-x-0.5';

            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={item.onClick}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full ${
                  compact ? 'min-h-[46px] px-3.5 py-2.5' : 'min-h-[54px] px-4 py-3'
                } flex items-center justify-between gap-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${rowClass}`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`${
                      compact ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl'
                    } flex items-center justify-center flex-shrink-0 transition-colors duration-150 ${iconBoxClass}`}
                  >
                    <Icon className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`${
                        compact ? 'text-xs sm:text-sm' : 'text-sm'
                      } leading-snug truncate ${titleClass}`}
                    >
                      {item.label}
                    </div>
                    {item.subtitle && (
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {item.meta && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive ? 'font-bold text-emerald-900' : 'font-semibold text-slate-500'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                  <ChevronRight
                    className={`w-4 h-4 flex-shrink-0 transition-transform duration-150 ${arrowClass}`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        emptyText && (
          <div className="p-5 text-center text-xs text-slate-500">
            {emptyText}
          </div>
        )
      )}
    </section>
  );
};
