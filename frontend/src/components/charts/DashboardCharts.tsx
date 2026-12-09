"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const AXIS = { fontSize: 12, stroke: "rgba(255,255,255,0.15)", tick: { fill: "#a1a1aa" } };
const GRID = "rgba(255,255,255,0.07)";
const TOOLTIP_STYLE = { borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(24,24,27,0.95)", color: "#f4f4f5", fontSize: 12 };

export function VotesTimelineChart({ data }: { data: { date: string; votes: number }[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Votes cast per day over the last 14 days">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="votesFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} {...AXIS} />
          <YAxis allowDecimals={false} {...AXIS} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ stroke: "rgba(255,255,255,0.2)" }} />
          <Area type="monotone" dataKey="votes" stroke="#10B981" strokeWidth={2} fill="url(#votesFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TurnoutChart({ data }: { data: { title: string; turnoutPercent: number }[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Turnout percentage per election">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID} />
          <XAxis type="number" domain={[0, 100]} unit="%" {...AXIS} />
          <YAxis type="category" dataKey="title" width={110} tickFormatter={(t: string) => (t.length > 16 ? `${t.slice(0, 15)}…` : t)} {...AXIS} />
          <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(255,255,255,0.04)" }} formatter={(v: number) => [`${v}%`, "Turnout"]} />
          <Bar dataKey="turnoutPercent" fill="#06B6D4" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

/** Share of elections per state. Zero-value slices are dropped; the legend is plain HTML so it stays readable and accessible. */
export function StatusDonutChart({ data }: { data: DonutSlice[] }) {
  const slices = data.filter((d) => d.value > 0);
  const total = slices.reduce((sum, d) => sum + d.value, 0);
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div className="relative h-52 w-52" role="img" aria-label={`Elections by status: ${slices.map((s) => `${s.value} ${s.name}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88} paddingAngle={3} stroke="none">
              {slices.map((s) => (
                <Cell key={s.name} fill={s.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold text-white">{total}</span>
          <span className="text-xs text-zinc-400">elections</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2.5 text-zinc-300">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} aria-hidden />
            <span className="w-24">{d.name}</span>
            <span className="font-medium text-zinc-100">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
