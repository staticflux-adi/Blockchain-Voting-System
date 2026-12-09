"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";

interface ResultsBarChartProps {
  data: { name: string; voteCount: number }[];
}

// Leader in emerald, the rest in a quieter cyan: one clear focal point, minimal colour.
const LEADER = "#10B981";
const OTHERS = "#06B6D4";

export function ResultsBarChart({ data }: ResultsBarChartProps) {
  const top = data.reduce((max, d) => Math.max(max, d.voteCount), 0);
  return (
    <div className="h-72 w-full" role="img" aria-label="Votes per candidate">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.07)" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#a1a1aa" }} stroke="rgba(255,255,255,0.15)" />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#a1a1aa" }} stroke="rgba(255,255,255,0.15)" />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(24,24,27,0.95)", color: "#f4f4f5", fontSize: 12 }}
            labelStyle={{ color: "#e4e4e7" }}
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
          />
          <Bar dataKey="voteCount" radius={[6, 6, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.name} fill={top > 0 && d.voteCount === top ? LEADER : OTHERS} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
