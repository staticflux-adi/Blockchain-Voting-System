import Link from "next/link";
import { CalendarClock, Users, CheckCircle2 } from "lucide-react";

interface ElectionCardProps {
  id: string;
  title: string;
  description: string;
  status: "DRAFT" | "ACTIVE" | "ENDED" | "CANCELLED";
  startTime: string;
  endTime: string;
  totalVotesCast?: number;
  totalRegistered?: number;
}

const statusStyles: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  ACTIVE: "bg-emerald-100 text-emerald-700",
  ENDED: "bg-indigo-100 text-indigo-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export function ElectionCard({
  id,
  title,
  description,
  status,
  startTime,
  endTime,
  totalVotesCast = 0,
  totalRegistered = 0,
}: ElectionCardProps) {
  const turnout = totalRegistered > 0 ? Math.round((totalVotesCast / totalRegistered) * 100) : 0;

  return (
    <Link
      href={`/elections/${id}`}
      className="group block rounded-2xl border border-slate-200 bg-white p-6 shadow-sm
                 transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <h3 className="text-lg font-semibold text-slate-900 group-hover:text-indigo-600">{title}</h3>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[status]}`}>
          {status}
        </span>
      </div>

      <p className="mt-2 line-clamp-2 text-sm text-slate-500">{description}</p>

      <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <CalendarClock size={14} />
          {new Date(startTime).toLocaleDateString()} — {new Date(endTime).toLocaleDateString()}
        </span>
        <span className="flex items-center gap-1">
          <Users size={14} />
          {totalRegistered} registered
        </span>
      </div>

      {status !== "DRAFT" && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <CheckCircle2 size={14} /> Turnout
            </span>
            <span>{turnout}%</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${turnout}%` }} />
          </div>
        </div>
      )}
    </Link>
  );
}
