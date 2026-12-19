'use client';

import React from 'react';
import { Check, Clock, Flame, Truck, XCircle } from 'lucide-react';

const STEPS = [
  { key: 'pending', label: 'Pending Approval', icon: Clock },
  { key: 'process', label: 'Process', icon: Flame },
  { key: 'delivered', label: 'Delivered', icon: Truck },
];

function getStepIndex(status: string): number {
  const s = (status || '').toLowerCase();
  if (s.includes('delivered') || s.includes('selesai')) return 2;
  if (s.includes('process') || s.includes('roasting') || s.includes('ready') || s.includes('shipping')) return 1;
  return 0;
}

export default function OrderTimeline({ status }: { status: string }) {
  const isRejected = (status || '').toLowerCase().includes('reject');

  if (isRejected) {
    return (
      <div className="mt-4 pt-3 border-t border-[#2E2B27]">
        <div className="flex items-center space-x-2 px-3 py-2 bg-rose-950/40 border border-rose-800/60 text-rose-300 text-[10px] font-mono">
          <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <div>
            <span className="font-bold uppercase tracking-wider">Reject</span>
            <span className="block text-rose-300/80">Pesanan dibatalkan / ditolak. Hubungi admin via WhatsApp untuk info lanjut.</span>
          </div>
        </div>
      </div>
    );
  }

  const activeIdx = getStepIndex(status);

  return (
    <div className="mt-4 pt-3 border-t border-[#2E2B27]">
      <div className="grid grid-cols-3 gap-2 relative">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isDone = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div key={step.key} className="flex flex-col items-center text-center space-y-1.5">
              <div
                className={
                  'w-7 h-7 rounded-full flex items-center justify-center border transition-all ' +
                  (isDone
                    ? 'bg-[#C8A97E] border-[#C8A97E] text-[#181614]'
                    : 'bg-[#181614] border-[#38332E] text-[#6B645A]')
                }
              >
                {idx < activeIdx ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
              </div>
              <span
                className={
                  'text-[10px] font-mono leading-tight ' +
                  (isCurrent ? 'text-[#C8A97E] font-bold' : isDone ? 'text-[#EFECE6]' : 'text-[#6B645A]')
                }
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}