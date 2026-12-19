import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, MessageSquare, Package, Star, User as UserIcon } from 'lucide-react';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/firestoreService';
import { StoreNotification } from '../types/bookstore';

interface NotificationsBellProps {
  notifications: StoreNotification[];
  onSelectNotification: (notification: StoreNotification) => void;
}

function formatRelativeTimeAr(ms: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} د`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${hrs} س`;
  const days = Math.floor(hrs / 24);
  return `منذ ${days} ي`;
}

export const NotificationsBell: React.FC<NotificationsBellProps> = ({
  notifications,
  onSelectNotification,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', onOutside);
    }
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const handleClickItem = async (notif: StoreNotification) => {
    setOpen(false);
    if (!notif.read) {
      markNotificationRead(notif.id).catch(() => {});
    }
    onSelectNotification(notif);
  };

  const renderIcon = (type: StoreNotification['type']) => {
    if (type === 'order') return <Package className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />;
    if (type === 'comment') return <Star className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
    return <MessageSquare className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="الإشعارات"
        className="relative p-2 text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-16 sm:top-full sm:mt-2 sm:w-96 bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
          role="dialog"
          aria-label="قائمة الإشعارات"
        >
          <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              الإشعارات {unreadCount > 0 ? `(${unreadCount})` : ''}
            </h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(notifications)}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-400 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                تحديد الكل كمقروء
              </button>
            )}
          </div>

          <div className="max-h-[65dvh] overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/80 atelier-scroll">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-stone-500 dark:text-stone-400">
                لا توجد إشعارات جديدة حالياً.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleClickItem(n)}
                  className={`w-full text-right px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                    n.read
                      ? 'hover:bg-stone-50 dark:hover:bg-stone-800/40'
                      : 'bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <div className="relative shrink-0 mt-0.5">
                    {n.actorPhoto ? (
                      <img
                        src={n.actorPhoto}
                        alt={n.actorName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-stone-200 dark:border-stone-700"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center">
                        <UserIcon className="w-4 h-4 text-stone-500" />
                      </div>
                    )}
                    <span className="absolute -bottom-1 -left-1 w-5 h-5 rounded-full bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-700 flex items-center justify-center shadow-sm">
                      {renderIcon(n.type)}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                        {n.title}
                      </span>
                      <span className="text-[10px] text-stone-400 shrink-0">
                        {formatRelativeTimeAr(n.createdAtMs)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 line-clamp-2 leading-relaxed">
                      {n.body}
                    </p>
                  </div>

                  {!n.read && (
                    <span
                      className="w-2.5 h-2.5 rounded-full bg-amber-700 dark:bg-amber-400 shrink-0 mt-2"
                      aria-label="غير مقروء"
                    />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
