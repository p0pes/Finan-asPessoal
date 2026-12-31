'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatBRL } from '@/lib/format';
import type { FutureInvoiceMonth } from '@/types/finance';

interface FutureInvoicesChartProps {
  data: FutureInvoiceMonth[];
  height?: number;
  includeCommitments?: boolean;
  onSelectMonth?: (monthKey: string) => void;
  selectedMonthKey?: string | null;
}

type SegmentKey = 'bradesco' | 'nubank' | 'mercadopago' | 'plannedExpenses';

interface CustomBarProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: FutureInvoiceMonth;
  segmentKey: SegmentKey;
  includeCommitments: boolean;
  solidFill: string;
  hatchId?: string;
}

function EditorialStackedSegment(props: CustomBarProps) {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    payload,
    segmentKey,
    includeCommitments,
    solidFill,
    hatchId,
  } = props;
  if (!payload || height <= 0 || width <= 0) return null;

  const isProjected =
    segmentKey === 'bradesco'
      ? payload.bradescoProjected
      : segmentKey === 'nubank'
        ? payload.nubankProjected
        : segmentKey === 'mercadopago'
          ? payload.mercadopagoProjected
          : false;

  const hasPlannedTop = includeCommitments && payload.plannedExpenses > 0;

  const isTopSegment =
    (segmentKey === 'plannedExpenses' && hasPlannedTop) ||
    (!hasPlannedTop &&
      ((segmentKey === 'mercadopago' && payload.mercadopago > 0) ||
        (segmentKey === 'nubank' &&
          payload.mercadopago <= 0 &&
          payload.nubank > 0) ||
        (segmentKey === 'bradesco' &&
          payload.mercadopago <= 0 &&
          payload.nubank <= 0 &&
          payload.bradesco > 0)));

  const gap = 1.5;
  const adjHeight = Math.max(1, height - gap);
  const adjY = y + gap;
  const r = isTopSegment ? Math.min(4, width / 4, adjHeight / 2) : 0;

  const fill = isProjected && hatchId ? `url(#${hatchId})` : solidFill;

  if (r > 0) {
    const path = `
      M ${x},${adjY + adjHeight}
      L ${x},${adjY + r}
      Q ${x},${adjY} ${x + r},${adjY}
      L ${x + width - r},${adjY}
      Q ${x + width},${adjY} ${x + width},${adjY + r}
      L ${x + width},${adjY + adjHeight}
      Z
    `;
    return <path d={path} fill={fill} className="cursor-pointer" />;
  }

  return (
    <rect
      x={x}
      y={adjY}
      width={width}
      height={adjHeight}
      fill={fill}
      className="cursor-pointer"
    />
  );
}

interface TooltipPayloadItem {
  payload: FutureInvoiceMonth;
}

function EditorialTooltip({
  active,
  payload,
  includeCommitments,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  includeCommitments: boolean;
}) {
  if (!active || !payload?.length) return null;
  const month = payload[0].payload;
  const displayedTotal = includeCommitments ? month.combinedTotal : month.total;

  return (
    <div className="rounded-lg border border-[#CFB09C] bg-[#FAF5EE] px-4 py-3 shadow-md text-xs text-[#261B1A] min-w-[245px]">
      <div className="flex items-center justify-between gap-2 border-b border-[#E6DDD4] pb-1.5 mb-2">
        <span className="font-editorial text-sm font-semibold">
          {month.fullMonthLabel}
        </span>
        <span className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-[#EFE5DA] text-[#5C473C]">
          {month.isFullyProjected ? 'Projeção futura' : 'Ciclo próximo'}
        </span>
      </div>

      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#5A4D47]">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#710002]" />
            Bradesco
          </span>
          <span className="font-medium">{formatBRL(month.bradesco)}</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#5A4D47]">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#CFB09C]" />
            Nubank
          </span>
          <span className="font-medium">{formatBRL(month.nubank)}</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#5A4D47]">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#A4968F]" />
            Mercado Pago
          </span>
          <span className="font-medium">{formatBRL(month.mercadopago)}</span>
        </div>

        {includeCommitments && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#EFE4D6]">
            <span className="flex items-center gap-1.5 text-[#4A3E3A]">
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#4F6352]" />
              Contas & Compromissos
            </span>
            <span className="font-medium">{formatBRL(month.plannedExpenses)}</span>
          </div>
        )}
      </div>

      <div className="mt-2 pt-1.5 border-t border-[#E6DDD4] flex items-center justify-between font-semibold tabular-nums">
        <span>Total no mês</span>
        <span className="text-[#710002]">{formatBRL(displayedTotal)}</span>
      </div>

      <div className="mt-1.5 text-[10.5px] text-[#8A7B73]">
        Clique na barra para ver os itens deste mês
      </div>
    </div>
  );
}

export function FutureInvoicesChart({
  data,
  height = 250,
  includeCommitments = false,
  onSelectMonth,
}: FutureInvoicesChartProps) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
          barCategoryGap="28%"
          onClick={(state) => {
            const mk = (
              state?.activePayload?.[0]?.payload as FutureInvoiceMonth | undefined
            )?.monthKey;
            if (mk && onSelectMonth) onSelectMonth(mk);
          }}
        >
          <defs>
            <pattern
              id="hatch-wine"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="#BA8280" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke="#FAF5EE"
                strokeWidth="1.6"
                strokeOpacity="0.45"
              />
            </pattern>

            <pattern
              id="hatch-sand"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="#DFC9B9" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke="#FAF5EE"
                strokeWidth="1.6"
                strokeOpacity="0.55"
              />
            </pattern>

            <pattern
              id="hatch-taupe"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="#C9C0BC" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke="#FAF5EE"
                strokeWidth="1.6"
                strokeOpacity="0.55"
              />
            </pattern>
          </defs>

          <CartesianGrid vertical={false} stroke="#EAE0D5" strokeDasharray="0" />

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
            tick={{ fill: '#7D6E67', fontSize: 12 }}
            width={64}
            tickFormatter={(v: number) => (v === 0 ? '' : `R$ ${Math.round(v)}`)}
          />

          <Tooltip
            cursor={{ fill: '#EFE4D6', opacity: 0.45 }}
            content={<EditorialTooltip includeCommitments={includeCommitments} />}
          />

          <Bar
            dataKey="bradesco"
            stackId="invoices"
            maxBarSize={48}
            shape={(barProps: unknown) => (
              <EditorialStackedSegment
                {...(barProps as CustomBarProps)}
                segmentKey="bradesco"
                includeCommitments={includeCommitments}
                solidFill="#710002"
                hatchId="hatch-wine"
              />
            )}
          />
          <Bar
            dataKey="nubank"
            stackId="invoices"
            maxBarSize={48}
            shape={(barProps: unknown) => (
              <EditorialStackedSegment
                {...(barProps as CustomBarProps)}
                segmentKey="nubank"
                includeCommitments={includeCommitments}
                solidFill="#CFB09C"
                hatchId="hatch-sand"
              />
            )}
          />
          <Bar
            dataKey="mercadopago"
            stackId="invoices"
            maxBarSize={48}
            shape={(barProps: unknown) => (
              <EditorialStackedSegment
                {...(barProps as CustomBarProps)}
                segmentKey="mercadopago"
                includeCommitments={includeCommitments}
                solidFill="#A4968F"
                hatchId="hatch-taupe"
              />
            )}
          />
          {includeCommitments && (
            <Bar
              dataKey="plannedExpenses"
              stackId="invoices"
              maxBarSize={48}
              shape={(barProps: unknown) => (
                <EditorialStackedSegment
                  {...(barProps as CustomBarProps)}
                  segmentKey="plannedExpenses"
                  includeCommitments={includeCommitments}
                  solidFill="#4F6352"
                />
              )}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
