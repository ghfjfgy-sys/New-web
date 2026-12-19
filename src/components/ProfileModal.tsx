import React, { useEffect, useState } from 'react';
import { BookPlus, Camera, Check, Crown, LogOut, Package, User as UserIcon, X } from 'lucide-react';
import { STUDIO_AVATARS } from '../data/books';
import {
  fetchUserOrders,
  updateOrderStatusAdmin,
  updateUserProfile,
} from '../services/firestoreService';
import { StoreOrder, UserAccount } from '../types/bookstore';

interface ProfileModalProps {
  isOpen: boolean;
  initialTab?: 'profile' | 'orders';
  user: UserAccount | null;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onUserUpdated: (updated: UserAccount) => void;
  onOpenAdminStudio?: () => void;
}

const ORDER_STATUS_LABELS: Record<StoreOrder['status'], string> = {
  pending: 'قيد المراجعة',
  confirmed: 'مؤكد',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
};

function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d')!;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let quality = 0.78;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 28000 && quality > 0.3) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > 31500) {
          reject(new Error('حجم الصورة كبير جداً بعد الضغط، اختر صورة أصغر.'));
          return;
        }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  initialTab = 'profile',
  user,
  onClose,
  onSignIn,
  onSignOut,
  onUserUpdated,
  onOpenAdminStudio,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [bio, setBio] = useState('');
  const [favoriteGenre, setFavoriteGenre] = useState('فلسفة وعلوم');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'orders'>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (user && isOpen) {
      setDisplayName(user.displayName);
      setPhotoURL(user.photoURL);
      setBio(user.bio || '');
      setFavoriteGenre(user.favoriteGenre || 'فلسفة وعلوم');
      setLoadingOrders(true);
      fetchUserOrders(user)
        .then(setOrders)
        .catch(() => {})
        .finally(() => setLoadingOrders(false));
    }
  }, [user, isOpen]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const dataUrl = await compressAvatarToDataUrl(file);
      setPhotoURL(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل تجهيز الصورة.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setErrorMsg('');
    setSavedNotice('');
    try {
      await updateUserProfile(user.uid, {
        displayName,
        photoURL,
        bio,
        favoriteGenre,
      });
      onUserUpdated({
        ...user,
        displayName: displayName.trim() || user.displayName,
        photoURL,
        bio,
        favoriteGenre,
      });
      setSavedNotice('تم حفظ ملفك الشخصي وصورتك بنجاح.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ التعديلات.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdminStatusChange = async (
    order: StoreOrder,
    status: StoreOrder['status'],
  ) => {
    if (!user) return;
    try {
      await updateOrderStatusAdmin(user, order, status);
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status } : o)),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#F7F5F0] dark:bg-[#161513] border border-stone-200 dark:border-stone-800 rounded-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto atelier-scroll shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-[#F7F5F0]/95 dark:bg-[#161513]/95 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
              {user?.role === 'admin' ? 'حساب مالك المتجر والمشرف العام' : 'حساب القارئ والملف الشخصي'}
            </h2>
            {user?.role === 'admin' && (
              <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center">
              <UserIcon className="w-7 h-7 text-stone-600 dark:text-stone-300" />
            </div>
            <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-2">
              مرحباً بك في دار المدار
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mx-auto mb-6 leading-relaxed">
              سجّل الدخول بحساب Google لتخصيص صورة البروفايل الخاصة بك، وكتابة تعليقات على الكتب، والتواصل المباشر في الدردشة الخاصة، ومتابعة طلباتك.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-6 py-3 text-sm font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg hover:bg-amber-800 transition-colors cursor-pointer"
            >
              تسجيل الدخول عبر Google
            </button>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            {/* Segmented Tab Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-5 sm:mb-6">
              <div className="flex items-center gap-1 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-lg overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className={`px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'profile'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  البروفايل والصورة
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'orders'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {user.role === 'admin' ? 'إدارة الطلبات' : 'طلباتي'} ({orders.length})
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user.role === 'admin' && onOpenAdminStudio && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminStudio();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <BookPlus className="w-3.5 h-3.5" />
                    نشر كتاب
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-red-600 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  خروج
                </button>
              </div>
            </div>

            {activeTab === 'profile' ? (
              <form onSubmit={handleSaveProfile} className="space-y-5">
                {/* Avatar Upload & Preview */}
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-800 rounded-xl">
                  <div className="relative shrink-0">
                    {photoURL ? (
                      <img
                        src={photoURL}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-full object-cover border-2 border-amber-700/40"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center">
                        <UserIcon className="w-8 h-8 text-stone-500" />
                      </div>
                    )}
                    <label
                      htmlFor="avatar-file-input"
                      className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bg-amber-800 hover:bg-amber-900 text-white flex items-center justify-center shadow cursor-pointer"
                      title="رفع صورة من جهازك"
                    >
                      <Camera className="w-4 h-4" />
                      <input
                        id="avatar-file-input"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex-1 w-full">
                    <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 mb-2">
                      ارفع صورة شخصية من جهازك أو اختر رمزاً من الاستوديو:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {STUDIO_AVATARS.map((av) => (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => setPhotoURL(av.url)}
                          className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-transform cursor-pointer ${
                            photoURL === av.url
                              ? 'border-amber-700 scale-105'
                              : 'border-stone-300 dark:border-stone-700'
                          }`}
                          title={av.label}
                        >
                          <img src={av.url} alt={av.label} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1.5">
                      الاسم الظاهر للقراء
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1.5">
                      التصنيف المفضل
                    </label>
                    <select
                      value={favoriteGenre}
                      onChange={(e) => setFavoriteGenre(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                    >
                      <option value="فلسفة وعلوم">فلسفة وعلوم</option>
                      <option value="عمارة وتصميم">عمارة وتصميم</option>
                      <option value="أدب وتاريخ">أدب وتاريخ</option>
                      <option value="ذكاء اصطناعي">ذكاء اصطناعي</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1.5">
                    نبذة قصيرة (تظهر في ملفك العام)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="اكتب نبذة مختصرة عن ذوقك في القراءة..."
                    className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                  />
                </div>

                <div className="text-xs text-stone-500 dark:text-stone-400">
                  البريد المسجل (خاص بك فقط): <span className="font-mono-tabular">{user.email}</span>
                  {user.role === 'admin' && ' · صلاحية مالك المتجر'}
                </div>

                {errorMsg && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
                )}
                {savedNotice && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                    <Check className="w-4 h-4" />
                    {savedNotice}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'جارٍ الحفظ...' : 'حفظ البروفايل'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                {loadingOrders ? (
                  <p className="text-sm text-stone-500 py-6 text-center">جارٍ تحميل الطلبات...</p>
                ) : orders.length === 0 ? (
                  <div className="text-center py-8 text-stone-500 dark:text-stone-400">
                    <Package className="w-8 h-8 mx-auto mb-2 opacity-60" />
                    <p className="text-sm">لا توجد طلبات مسجلة بعد.</p>
                  </div>
                ) : (
                  orders.map((order) => (
                    <div
                      key={order.id}
                      className="p-4 bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-800 rounded-xl space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-mono-tabular">#{order.id.slice(0, 8)}</span>
                        <span>{new Date(order.createdAtMs).toLocaleDateString('ar-EG')}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {order.customerName} · {order.itemCount} كتب
                        </span>
                        <span className="font-mono-tabular text-sm font-bold text-amber-800 dark:text-amber-400">
                          ${order.totalAmount}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        {order.items.join(' | ')}
                      </p>
                      <div className="pt-2 flex items-center justify-between text-xs">
                        <span className="text-stone-500">{order.shippingAddress}</span>
                        {user.role === 'admin' ? (
                          <select
                            value={order.status}
                            onChange={(e) =>
                              handleAdminStatusChange(
                                order,
                                e.target.value as StoreOrder['status'],
                              )
                            }
                            className="px-2 py-1 bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-xs"
                          >
                            <option value="pending">قيد المراجعة</option>
                            <option value="confirmed">مؤكد</option>
                            <option value="shipped">تم الشحن</option>
                            <option value="delivered">تم التسليم</option>
                          </select>
                        ) : (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
