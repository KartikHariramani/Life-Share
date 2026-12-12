import React from 'react';
import { Home, Calendar, HelpCircle, User as UserIcon, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface MobileBottomNavProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ currentTab, setCurrentTab }) => {
  const { user } = useAuth();

  const items = [
    { id: 'landing', label: 'Home', icon: Home },
    { id: 'campaigns', label: 'Drives', icon: Calendar },
    { id: 'how-it-works', label: 'Guide', icon: HelpCircle },
    user
      ? { id: user.role, label: 'Portal', icon: LayoutDashboard }
      : { id: 'login', label: 'Sign In', icon: UserIcon },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.1)]"
    >
      <div className="grid grid-cols-4 h-16">
        {items.map(({ id, label, icon: Icon }) => {
          const active = currentTab === id;
          return (
            <button
              key={id}
              onClick={() => setCurrentTab(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                active ? 'text-brand-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
