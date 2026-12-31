'use client';

import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatFX } from '@/lib/format';
import type { DollarHistoryPoint } from '@/types/finance';

interface DollarHistoryChartProps {
  data: DollarHistoryPoint[];
  periodAverage: number;
  targetRate: number | null;
  height?: number;
}

export function DollarHistoryChart({
  data,
  periodAverage,
  targetRate,
  height = 290,
}: DollarHistoryChartProps) {
  const domain = useMemo<[number, number]>(() => {
    if (!data.length) return [5.0, 6.2];
    let min = Infinity;
    let max = -Infinity;
    for (const pt of data) {
      if (pt.bid < min) min = pt.bid;
      if (pt.bid > max) max = pt.bid;
    }
    if (targetRate && targetRate > 1) {
      min = Math.min(min, targetRate);
      max = Math.max(max, targetRate);
    }
    const pad = Math.max(0.02, (max - min) * 0.16);
    return [
      Math.floor((min - pad) * 100) / 100,
      Math.ceil((max + pad) * 100) / 100,
    ];
  }, [data, targetRate]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#5C4E48] mb-2.5">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#710002]" />
          Dólar comercial (USD/BRL)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#A4968F]" />
          Média do período ({formatFX(periodAverage, 3)})
        </span>
        {targetRate && targetRate > 0 && (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#2E5238]">
            <span className="w-4 border-t-2 border-dashed border-[#2E5238]" />
            Seu alvo comercial ({formatFX(targetRate, 2)})
          </span>
        )}
      </div>

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id="dollarWineFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#710002" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#710002" stopOpacity={0.01} />
              </linearGradient>
            </defs>

            <CartesianGrid vertical={false} stroke="#EAE0D5" />

            <XAxis
              dataKey="label"
              axisLine={{ stroke: '#E5DBD0' }}
              tickLine={false}
              minTickGap={24}
              tick={{ fill: '#6D5F58', fontSize: 11.5 }}
              dy={6}
            />

            <YAxis
              domain={domain}
              axisLine={false}
              tickLine={false}
              width={66}
              tick={{ fill: '#7D6E67', fontSize: 11.5 }}
              tickFormatter={(v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`}
            />

            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload as DollarHistoryPoint;
                return (
                  <div className="rounded-lg border border-[#CFB09C] bg-[#FAF5EE] px-4 py-3 shadow-md text-xs text-[#261B1A] tabular-nums space-y-1.5 min-w-[215px]">
                    <div className="font-editorial text-sm font-semibold border-b border-[#E6DDD4] pb-1 mb-1">
                      {pt.fullLabel}
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#6D5F58]">Dólar Comercial:</span>
                      <span className="font-semibold text-[#710002]">
                        {formatFX(pt.bid, 4)}
                      </span>
                    </div>
                    {pt.high !== pt.low && (
                      <>
                        <div className="flex justify-between gap-4 text-[11.5px]">
                          <span className="text-[#6D5F58]">Máxima:</span>
                          <span>{formatFX(pt.high, 4)}</span>
                        </div>
                        <div className="flex justify-between gap-4 text-[11.5px]">
                          <span className="text-[#6D5F58]">Mínima:</span>
                          <span>{formatFX(pt.low, 4)}</span>
                        </div>
                      </>
                    )}
                  </div>
                );
              }}
            />

            {periodAverage > 0 && (
              <ReferenceLine
                y={periodAverage}
                stroke="#A4968F"
                strokeDasharray="4 4"
              />
            )}

            {targetRate && targetRate > 0 && (
              <ReferenceLine
                y={targetRate}
                stroke="#2E5238"
                strokeWidth={1.6}
                strokeDasharray="5 4"
                label={{
                  value: `Alvo ${formatFX(targetRate, 2)}`,
                  position: 'insideTopRight',
                  fill: '#2E5238',
                  fontSize: 11,
                }}
              />
            )}

            <Area
              type="monotone"
              dataKey="bid"
              stroke="#710002"
              strokeWidth={2.2}
              fill="url(#dollarWineFill)"
              activeDot={{ r: 4, fill: '#710002', stroke: '#FAF5EE', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
