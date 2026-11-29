import { Play } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from "recharts";
export function Chart({
  data,
  bar = false,
  value = "count",
  label = "label",
  unit = "Count",
  semantic = false,
}: {
  data: any[];
  bar?: boolean;
  value?: string;
  label?: string;
  unit?: string;
  semantic?: boolean;
}) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        {bar ? (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="2 5" vertical={false} />
            <XAxis dataKey={label} tick={{ fontSize: 12 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={43}
            />
            <Tooltip />
            <Bar
              name={unit}
              dataKey={value}
              fill="var(--accent)"
              radius={[5, 5, 0, 0]}
            >
              {semantic &&
                data.map((d, i) => (
                  <Cell
                    key={i}
                    fill={
                      Number(d[label]) >= 500
                        ? "var(--red)"
                        : Number(d[label]) >= 400
                          ? "var(--orange)"
                          : Number(d[label]) >= 200 && Number(d[label]) < 400
                            ? "var(--green)"
                            : "var(--accent)"
                    }
                  />
                ))}
            </Bar>
          </BarChart>
        ) : (
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="2 5" vertical={false} />
            <XAxis
              dataKey={label}
              tick={{ fontSize: 12 }}
              minTickGap={40}
              tickFormatter={(v) =>
                typeof v === "string" && /^\d{4}-/.test(v)
                  ? v.slice(11, 16)
                  : String(v)
              }
            />
            <YAxis
              tick={{ fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={43}
            />
            <Tooltip />
            <Area
              type="monotone"
              name={unit}
              dataKey={value}
              stroke="var(--accent)"
              fill="var(--accent)"
              fillOpacity={0.1}
              strokeWidth={2.5}
              isAnimationActive={false}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
export function RunButton({
  onClick,
  busy,
  label = "Run experiment",
}: {
  onClick: () => void;
  busy: boolean;
  label?: string;
}) {
  return (
    <button className="primary" disabled={busy} onClick={onClick}>
      <Play size={14} />
      {label}
    </button>
  );
}
