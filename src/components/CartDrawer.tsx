import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { BINDING_FINISHES } from '../data/books';
import { placeBookstoreOrder } from '../services/firestoreService';
import { CartEntry, UserAccount } from '../types/bookstore';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartEntry[];
  user: UserAccount | null;
  onClose: () => void;
  onUpdateQty: (bookId: string, finish: string, delta: number) => void;
  onRemoveItem: (bookId: string, finish: string) => void;
  onClearCart: () => void;
  onSignIn: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  user,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSignIn,
}) => {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, entry) => sum + entry.book.price * entry.quantity,
    0,
  );
  const totalCount = items.reduce((sum, entry) => sum + entry.quantity, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || items.length === 0) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const orderId = await placeBookstoreOrder({
        user,
        customerName: customerName.trim() || user.displayName,
        shippingAddress: address.trim(),
        phone: phone.trim(),
        items: items.map(
          (i) => `${i.book.titleAr} (${i.finish}) x${i.quantity}`,
        ),
        itemCount: totalCount,
        totalAmount: subtotal,
      });
      setConfirmedOrderId(orderId);
      onClearCart();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إتمام الطلب.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" role="dialog" aria-modal="true">
      <div className="w-full max-w-md bg-[#F7F5F0] dark:bg-[#161513] border-r border-stone-200 dark:border-stone-800 h-[100dvh] flex flex-col shadow-2xl">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-amber-700" />
            سلة المقتنيات ({totalCount})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 sm:space-y-4 atelier-scroll">
          {confirmedOrderId ? (
            <div className="p-6 bg-white dark:bg-[#1D1B18] border border-emerald-700/30 rounded-xl text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                تم تأكيد طلبك بنجاح
              </h3>
              <p className="text-xs text-stone-500 font-mono-tabular">
                رقم الطلب: #{confirmedOrderId.slice(0, 10)}
              </p>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                شكراً لاقتنائك من دار المدار. يمكنك متابعة حالة الشحن من صفحة ملفك الشخصي.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrderId('');
                  onClose();
                }}
                className="px-5 py-2.5 text-xs font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg cursor-pointer"
              >
                متابعة التصفح
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-14 text-stone-500 dark:text-stone-400">
              <ShoppingBag className="w-9 h-9 mx-auto mb-3 opacity-50" />
              <p className="text-sm">سلة المقتنيات فارغة حالياً.</p>
            </div>
          ) : (
            items.map((entry) => {
              const finLabel =
                BINDING_FINISHES.find((f) => f.id === entry.finish)?.label ||
                entry.finish;
              return (
                <div
                  key={`${entry.book.id}-${entry.finish}`}
                  className="p-4 bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-800 rounded-xl flex items-start justify-between gap-3"
                >
                  <div>
                    <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {entry.book.titleAr}
                    </h4>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {finLabel} · <span className="font-mono-tabular">${entry.book.price}</span>
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQty(entry.book.id, entry.finish, -1)
                        }
                        className="w-9 h-9 sm:w-7 sm:h-7 rounded border border-stone-200 dark:border-stone-700 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                      <span className="text-xs font-mono-tabular w-5 text-center">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQty(entry.book.id, entry.finish, 1)
                        }
                        className="w-9 h-9 sm:w-7 sm:h-7 rounded border border-stone-200 dark:border-stone-700 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(entry.book.id, entry.finish)}
                    className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer"
                    aria-label="إزالة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && !confirmedOrderId && (
          <div className="p-4 sm:p-6 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-stone-600 dark:text-stone-400">الإجمالي (الدفع عند الاستلام)</span>
              <span className="font-mono-tabular text-lg font-bold text-stone-900 dark:text-stone-100">
                ${subtotal}
              </span>
            </div>

            {!user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full min-h-[44px] py-3 text-sm font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg cursor-pointer"
              >
                سجّل الدخول عبر Google لإتمام الطلب
              </button>
            ) : (
              <form onSubmit={handleCheckout} className="space-y-2.5">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={customerName || user.displayName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="الاسم الكامل للمستلم"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-stone-50 dark:bg-[#121110] border border-stone-200 dark:border-stone-700 rounded-lg"
                />
                <input
                  type="tel"
                  required
                  minLength={6}
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="رقم الهاتف للتوصيل"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-stone-50 dark:bg-[#121110] border border-stone-200 dark:border-stone-700 rounded-lg"
                />
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="العنوان الكامل للشحن"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-stone-50 dark:bg-[#121110] border border-stone-200 dark:border-stone-700 rounded-lg"
                />
                {errorMsg && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] py-3 text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'جارٍ تسجيل الطلب...' : 'تأكيد الطلب الآن'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
