'use client';

import React from 'react';
import {
  BookOpen,
  CalendarCheck2,
  CreditCard,
  DollarSign,
  FileText,
  Home,
  LogOut,
  PiggyBank,
  Receipt,
  Settings,
  User,
  X,
} from 'lucide-react';
import { formatFX } from '@/lib/format';
import type { NavTab, UserAccountInfo } from '@/types/finance';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  userName: string;
  accountInfo?: UserAccountInfo | null;
  pendingCommitmentsCount: number;
  dollarRate: number | null;
  dollarTargetHit: boolean;
  onOpenHelp: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
}

interface NavItemDef {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | null;
  badgeTone?: 'wine' | 'green' | 'neutral';
}

export function Sidebar({
  activeTab,
  onSelectTab,
  userName,
  accountInfo,
  pendingCommitmentsCount,
  dollarRate,
  dollarTargetHit,
  onOpenHelp,
  onLogout,
  isLoggingOut,
  mobileDrawerOpen,
  onCloseMobileDrawer,
}: SidebarProps) {
  const moneyItems: NavItemDef[] = [
    { id: 'overview', label: 'Visão Geral', icon: Home },
    {
      id: 'commitments',
      label: 'Contas & Compromissos',
      icon: CalendarCheck2,
      badge:
        pendingCommitmentsCount > 0 ? String(pendingCommitmentsCount) : null,
      badgeTone: 'wine',
    },
    { id: 'invoices', label: 'Faturas Futuras', icon: Receipt },
    { id: 'cards', label: 'Cartões & Limites', icon: CreditCard },
    { id: 'statement', label: 'Extrato', icon: FileText },
  ];

  const goalsAndFxItems: NavItemDef[] = [
    { id: 'cofrinhos', label: 'Cofrinhos & Metas', icon: PiggyBank },
    {
      id: 'dollar',
      label: 'Câmbio & Dólar',
      icon: DollarSign,
      badge: dollarTargetHit
        ? 'Meta!'
        : dollarRate && dollarRate > 0
          ? formatFX(dollarRate, 2)
          : null,
      badgeTone: dollarTargetHit ? 'green' : 'neutral',
    },
  ];

  function handleNavClick(tab: NavTab) {
    onSelectTab(tab);
    onCloseMobileDrawer();
  }

  function renderNavGroup(groupLabel: string, items: NavItemDef[]) {
    return (
      <div className="mb-4">
        <div className="px-6 mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#8A7B73]">
          {groupLabel}
        </div>
        <div className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badgeClass =
              item.badgeTone === 'wine'
                ? 'bg-[#710002] text-[#FAF5EE]'
                : item.badgeTone === 'green'
                  ? 'bg-[#2E5238] text-[#FAF5EE]'
                  : 'bg-[#EFE4D6] text-[#5C473C] border border-[#D8CECA]';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative w-full flex items-center justify-between gap-2 px-6 py-2.5 text-[14px] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#710002] font-medium bg-[#EFE4D6]/45'
                    : 'text-[#4A3E3A] hover:text-[#261B1A] hover:bg-[#EFE4D6]/40'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3.5px] rounded-r bg-[#710002]" />
                )}
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? 'text-[#710002]' : 'text-[#6D5F58]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.badge && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums ${badgeClass}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#FAF4EC] text-[#261B1A]">
      <div className="overflow-y-auto">
        <div className="px-6 py-5 border-b border-[#E6DDD4] flex items-center justify-between">
          <div>
            <span className="font-editorial text-[24px] font-semibold tracking-tight text-[#261B1A] block leading-none">
              Finanças
            </span>
            <span className="text-[11px] text-[#8A7B73] mt-1 block">
              Organizador pessoal
            </span>
          </div>

          <button
            type="button"
            onClick={onCloseMobileDrawer}
            className="md:hidden rounded-full p-1.5 text-[#6D5F58] hover:bg-[#EFE4D6] cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="py-4">
          {renderNavGroup('Meu Dinheiro', moneyItems)}
          {renderNavGroup('Metas & Câmbio', goalsAndFxItems)}
        </nav>
      </div>

      <div className="border-t border-[#E6DDD4] py-3.5 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            onCloseMobileDrawer();
            onOpenHelp();
          }}
          className="w-full flex items-center gap-3 px-6 py-2 text-[13.5px] text-[#5C473C] hover:text-[#710002] hover:bg-[#EFE4D6]/45 transition-colors cursor-pointer"
        >
          <BookOpen className="h-[17px] w-[17px] text-[#710002]/85 shrink-0" />
          <span>Guia rápido</span>
        </button>

        <div className="px-6 py-2 flex items-center gap-3 text-[13.5px] text-[#3E312E]">
          <div className="h-7 w-7 rounded-full bg-[#EFE4D6] border border-[#D8CECA] flex items-center justify-center shrink-0">
            <User className="h-3.5 w-3.5 text-[#6D5F58]" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium leading-tight">{userName}</div>
            {accountInfo?.email && (
              <div className="truncate text-[11px] text-[#8A7B73]">
                {accountInfo.email}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          className={`relative w-full flex items-center gap-3 px-6 py-2 text-[13.5px] transition-colors cursor-pointer ${
            activeTab === 'settings'
              ? 'text-[#710002] font-medium bg-[#EFE4D6]/45'
              : 'text-[#4A3E3A] hover:text-[#261B1A] hover:bg-[#EFE4D6]/40'
          }`}
        >
          {activeTab === 'settings' && (
            <span className="absolute left-0 top-1 bottom-1 w-[3.5px] rounded-r bg-[#710002]" />
          )}
          <Settings
            className={`h-[17px] w-[17px] shrink-0 ${
              activeTab === 'settings' ? 'text-[#710002]' : 'text-[#6D5F58]'
            }`}
          />
          <span>Configurações</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="w-full flex items-center gap-3 px-6 py-2 text-[13.5px] text-[#6D5F58] hover:text-[#710002] hover:bg-[#EFE4D6]/40 transition-colors cursor-pointer disabled:opacity-60"
        >
          <LogOut className="h-[17px] w-[17px] shrink-0" />
          <span>{isLoggingOut ? 'Saindo...' : 'Sair da conta'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden md:block md:w-[258px] md:h-screen md:sticky md:top-0 shrink-0 border-r border-[#D8CECA]">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div
          onClick={onCloseMobileDrawer}
          className="fixed inset-0 z-50 md:hidden bg-[#261B1A]/45 backdrop-blur-[1px] flex"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[280px] max-w-[85vw] h-full shadow-2xl border-r border-[#D8CECA]"
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
