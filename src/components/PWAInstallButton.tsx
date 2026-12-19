import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="تثبيت كتطبيق مصغر أو اختصار على الشاشة الرئيسية"
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer'
            : 'min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="w-4 h-4 text-amber-700 dark:text-amber-400" />
        <span className={compact ? 'hidden lg:inline' : ''}>تثبيت التطبيق</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[#F7F5F0] dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  تثبيت دار المدار كتطبيق مصغر
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 space-y-2.5 leading-relaxed">
                <p>لتثبيت المتجر على شاشة آيفون أو آيباد كأيقونة تطبيق مستقل:</p>
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>
                    اضغط على أيقونة <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> المشاركة</strong> في شريط Safari.
                  </li>
                  <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                  <li>اضغط <strong>إضافة</strong> ليظهر الاختصار فوراً.</li>
                </ol>
              </div>
            ) : (
              <div className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 space-y-2.5 leading-relaxed">
                <p>لإضافة «دار المدار» كاختصار أو تطبيق مستقل من متصفح أندرويد أو الكمبيوتر:</p>
                <ol className="list-decimal list-inside space-y-1.5">
                  <li>افتح قائمة المتصفح (⋮ في أعلى الزاوية) أو أيقونة التثبيت في شريط العنوان.</li>
                  <li>اختر <strong>تثبيت التطبيق (Install App)</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.</li>
                  <li>سيعمل المتجر في نافذة مستقلة بدون شريط المتصفح.</li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] py-2.5 text-sm font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
