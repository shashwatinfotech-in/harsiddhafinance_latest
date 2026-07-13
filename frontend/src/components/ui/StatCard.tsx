import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  iconColorClass: string;   // e.g. 'text-blue-600'
  iconBgClass: string;      // e.g. 'bg-blue-100'
  onClick?: () => void;
}

/**
 * Globally reusable statistic card.
 */
export function StatCard({ title, value, icon: Icon, iconColorClass, iconBgClass, onClick }: StatCardProps) {
  const interactiveClasses = onClick 
    ? 'cursor-pointer hover:shadow-lg hover:-translate-y-1 transition-all focus:outline-none focus:ring-2 focus:ring-primary/50' 
    : '';

  return (
    <div 
      className={cn(
        "bg-card border border-border rounded-xl p-6 shadow-sm flex items-center gap-4 transition-all overflow-hidden",
        interactiveClasses
      )}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* Icon */}
      <div className={cn("p-3 rounded-full flex items-center justify-center shrink-0", iconBgClass, iconColorClass)}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>

      {/* Text Container */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-muted-foreground truncate" title={title}>
          {title}
        </p>
        <p className="text-2xl font-bold text-foreground mt-1 truncate" title={String(value)}>
          {value}
        </p>
      </div>
    </div>
  );
}
