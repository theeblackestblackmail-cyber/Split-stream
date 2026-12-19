import React from 'react';
import { motion } from 'motion/react';
import { Headphones, Layers } from 'lucide-react';
import { AppTab } from '../types/audio';

interface FloatingGlassDockProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const DOCK_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'output', label: 'Output', icon: Headphones },
  { id: 'apps', label: 'Apps', icon: Layers },
];

export const FloatingGlassDock: React.FC<FloatingGlassDockProps> = ({
  activeTab,
  onSelectTab,
}) => {
  return (
    <div className="fixed bottom-5 sm:bottom-6 left-0 right-0 z-40 flex justify-center px-4 pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="liquid-glass-dock pointer-events-auto rounded-full p-1.5 flex items-center gap-1"
      >
        {DOCK_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative min-h-[44px] px-7 rounded-full inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6] ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="liquidGlassActivePill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="liquid-glass-active absolute inset-0 rounded-full"
                />
              )}
              <Icon className="relative z-10 w-4 h-4 shrink-0" />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
