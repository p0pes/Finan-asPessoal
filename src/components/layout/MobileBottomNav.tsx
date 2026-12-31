'use client';

import React from 'react';
import {
  CalendarCheck2,
  DollarSign,
  Home,
  Menu,
  Receipt,
} from 'lucide-react';
import type { NavTab } from '@/types/finance';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenDrawer: () => void;
  pendingCommitmentsCount: number;
  dollarTargetHit: boolean;
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  onOpenDrawer,
  pendingCommitmentsCount,
  dollarTargetHit,
}: MobileBottomNavProps) {
  const items: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
    dotGreen?: boolean;
  }> = [
    { id: 'overview', label: 'Início', icon: Home },
    {
      id: 'commitments',
      label: 'Contas',
      icon: CalendarCheck2,
      badgeCount: pendingCommitmentsCount,
    },
    { id: 'invoices', label: 'Faturas', icon: Receipt },
    {
      id: 'dollar',
      label: 'Dólar',
      icon: DollarSign,
      dotGreen: dollarTargetHit,
    },
  ];

  const isSecondaryTabActive =
    activeTab === 'cards' ||
    activeTab === 'cofrinhos' ||
    activeTab === 'statement' ||
    activeTab === 'settings';

  return (
    <nav
      aria-label="Navegação principal mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FAF4EC]/95 backdrop-blur border-t border-[#D8CECA] px-2 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] transition cursor-pointer ${
                isActive
                  ? 'text-[#710002] font-semibold bg-[#EFE4D6]/60'
                  : 'text-[#5C4E48]'
              }`}
            >
              <div className="relative">
                <Icon className="h-[19px] w-[19px]" />
                {item.badgeCount && item.badgeCount > 0 ? (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#710002] text-[#FAF5EE] text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                    {item.badgeCount > 9 ? '9+' : item.badgeCount}
                  </span>
                ) : null}
                {item.dotGreen ? (
                  <span className="absolute -top-0.5 -right-1 h-2.5 w-2.5 rounded-full bg-[#2E5238] ring-2 ring-[#FAF4EC]" />
                ) : null}
              </div>
              <span className="mt-0.5 truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenDrawer}
          className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] transition cursor-pointer ${
            isSecondaryTabActive
              ? 'text-[#710002] font-semibold bg-[#EFE4D6]/60'
              : 'text-[#5C4E48]'
          }`}
        >
          <Menu className="h-[19px] w-[19px]" />
          <span className="mt-0.5">Mais</span>
        </button>
      </div>
    </nav>
  );
}
