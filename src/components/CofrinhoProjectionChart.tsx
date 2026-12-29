'use client';

import React from 'react';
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
import { formatBRL } from '@/lib/format';
import type { CofrinhoProjectionPoint } from '@/types/finance';

interface CofrinhoProjectionChartProps {
  data: CofrinhoProjectionPoint[];
  targetAmount: number;
}

export function CofrinhoProjectionChart({
  data,
  targetAmount,
}: CofrinhoProjectionChartProps) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#5C4E48] mb-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#710002]" />
          Saldo total com rendimento do CDI
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#CFB09C]" />
          Valor saído do seu bolso (sem juros)
        </span>
        {targetAmount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-[#8A7B73]" />
            Linha da meta ({formatBRL(targetAmount)})
          </span>
        )}
      </div>

      <div style={{ width: '100%', height: 255 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id="wineFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#710002" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#710002" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid vertical={false} stroke="#EAE0D5" />

            <XAxis
              dataKey="monthLabel"
              axisLine={{ stroke: '#E5DBD0' }}
              tickLine={false}
              tick={{ fill: '#6D5F58', fontSize: 12 }}
              dy={6}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              width={72}
              tick={{ fill: '#7D6E67', fontSize: 12 }}
              tickFormatter={(v: number) => `R$ ${Math.round(v)}`}
            />

            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as CofrinhoProjectionPoint;
                return (
                  <div className="rounded-lg border border-[#CFB09C] bg-[#FAF5EE] px-4 py-3 shadow-md text-xs text-[#261B1A] tabular-nums space-y-1.5 min-w-[230px]">
                    <div className="font-editorial text-sm font-semibold border-b border-[#E6DDD4] pb-1 mb-1">
                      Previsão em {p.monthLabel}
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#6D5F58]">Saldo total estimado:</span>
                      <span className="font-semibold text-[#710002]">
                        {formatBRL(p.balance)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#6D5F58]">Saído do seu bolso:</span>
                      <span>{formatBRL(p.invested)}</span>
                    </div>
                    <div className="flex justify-between gap-4 pt-1 border-t border-[#E6DDD4]">
                      <span className="text-[#6D5F58]">Ganho extra só de juros:</span>
                      <span className="font-semibold text-[#5C473C]">
                        +{formatBRL(p.yieldAccumulated)}
                      </span>
                    </div>
                  </div>
                );
              }}
            />

            {targetAmount > 0 && (
              <ReferenceLine
                y={targetAmount}
                stroke="#8A7B73"
                strokeDasharray="4 4"
                label={{
                  value: `Meta ${formatBRL(targetAmount)}`,
                  position: 'insideTopRight',
                  fill: '#5C4E48',
                  fontSize: 11,
                }}
              />
            )}

            <Area
              type="monotone"
              dataKey="invested"
              stroke="#CFB09C"
              strokeWidth={1.8}
              fill="none"
              strokeDasharray="4 3"
            />

            <Area
              type="monotone"
              dataKey="balance"
              stroke="#710002"
              strokeWidth={2.4}
              fill="url(#wineFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
