import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User as FirebaseUser } from 'firebase/auth';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BookComment,
  BookItem,
  ChatMessage,
  ChatThread,
  StoreNotification,
  StoreOrder,
  UserAccount,
} from '../types/bookstore';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  return Date.now();
}

function clampStr(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

const ORDER_STATUS_AR: Record<StoreOrder['status'], string> = {
  pending: 'قيد المراجعة',
  confirmed: 'مؤكد',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
};

export async function syncAuthenticatedUser(fbUser: FirebaseUser): Promise<UserAccount> {
  const uid = fbUser.uid;
  const isOwnerAdmin =
    Boolean(fbUser.emailVerified) &&
    (fbUser.email || '').trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicProfiles', uid);

  let existingUser: UserAccount | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const d = snap.data();
      existingUser = {
        uid,
        email: String(d.email || fbUser.email || ''),
        displayName: String(d.displayName || fbUser.displayName || 'قارئ جديد'),
        photoURL: String(d.photoURL || fbUser.photoURL || ''),
        role: isOwnerAdmin || d.role === 'admin' ? 'admin' : 'customer',
      };
      if (isOwnerAdmin && d.role !== 'admin') {
        await updateDoc(userRef, {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  let publicBio = '';
  let publicGenre = 'فلسفة وعلوم';
  try {
    const pubSnap = await getDoc(publicRef);
    if (pubSnap.exists()) {
      const p = pubSnap.data();
      publicBio = String(p.bio || '');
      publicGenre = String(p.favoriteGenre || 'فلسفة وعلوم');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `publicProfiles/${uid}`);
  }

  const safeDisplayName =
    clampStr(
      existingUser?.displayName || fbUser.displayName || (isOwnerAdmin ? 'مالك دار المدار' : 'قارئ المدار'),
      80,
    ) || 'قارئ المدار';
  const safePhoto = clampStr(
    existingUser?.photoURL || fbUser.photoURL || '',
    32000,
  );
  const safeEmail = clampStr(fbUser.email || 'reader@example.com', 120);

  if (!existingUser) {
    try {
      await setDoc(userRef, {
        uid,
        email: safeEmail,
        displayName: safeDisplayName,
        photoURL: safePhoto,
        role: isOwnerAdmin ? 'admin' : 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
    }

    try {
      await setDoc(publicRef, {
        uid,
        displayName: safeDisplayName,
        photoURL: safePhoto,
        bio: isOwnerAdmin ? 'مالك ومؤسس دار المدار للكتاب والفنون' : '',
        favoriteGenre: 'فلسفة وعلوم',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `publicProfiles/${uid}`);
    }
  }

  return {
    uid,
    email: safeEmail,
    displayName: safeDisplayName,
    photoURL: safePhoto,
    role: isOwnerAdmin || existingUser?.role === 'admin' ? 'admin' : 'customer',
    bio: publicBio,
    favoriteGenre: publicGenre,
  };
}

export async function updateUserProfile(
  uid: string,
  payload: {
    displayName: string;
    photoURL: string;
    bio: string;
    favoriteGenre: string;
  },
): Promise<void> {
  const displayName = clampStr(payload.displayName, 80) || 'قارئ المدار';
  const photoURL = clampStr(payload.photoURL, 32000);
  const bio = clampStr(payload.bio, 240);
  const favoriteGenre = clampStr(payload.favoriteGenre, 50);

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName,
      photoURL,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    const snap = await getDoc(pubRef);
    if (snap.exists()) {
      await updateDoc(pubRef, {
        displayName,
        photoURL,
        bio,
        favoriteGenre,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(pubRef, {
        uid,
        displayName,
        photoURL,
        bio,
        favoriteGenre,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}

// =========================================================================
// Storefront Books (Published Exclusively by Admin)
// =========================================================================

export function subscribeToBooks(onData: (books: BookItem[]) => void) {
  const q = query(collection(db, 'books'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: BookItem[] = snap.docs.map((d) => {
        const data = d.data();
        const p = (data.palette || {}) as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          titleAr: String(data.titleAr || ''),
          titleEn: String(data.titleEn || ''),
          authorAr: String(data.authorAr || ''),
          authorEn: String(data.authorEn || ''),
          category: (data.category as BookItem['category']) || 'فلسفة وعلوم',
          price: Number(data.price || 0),
          pages: Number(data.pages || 200),
          year: Number(data.year || 2026),
          isbn: String(data.isbn || ''),
          bindingLabel: String(data.bindingLabel || 'مجلد فاخر'),
          coverImage: data.coverImage ? String(data.coverImage) : null,
          synopsisAr: String(data.synopsisAr || ''),
          excerptAr: String(data.excerptAr || ''),
          chapters: Array.isArray(data.chapters) ? data.chapters.map(String) : ['الفصل الأول'],
          palette: {
            coverHex: String(p.coverHex || '#161A20'),
            spineHex: String(p.spineHex || '#101318'),
            accentHex: String(p.accentHex || '#D8AF5A'),
            endpaperHex: String(p.endpaperHex || '#252B33'),
            ribbonHex: String(p.ribbonHex || '#B68A39'),
            motif: (p.motif as BookItem['palette']['motif']) || 'astrolabe',
          },
          createdBy: String(data.createdBy || ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'books');
    },
  );
}

function makeBookId(titleEn: string): string {
  const slug = titleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${slug || 'book'}-${rand}`;
}

export async function publishAdminBook(
  user: UserAccount,
  bookInput: Omit<BookItem, 'id' | 'createdBy' | 'createdAtMs'>,
): Promise<string> {
  const bookId = makeBookId(bookInput.titleEn);
  const safeChapters = (bookInput.chapters.length > 0 ? bookInput.chapters : ['الفصل الأول'])
    .slice(0, 24)
    .map((c) => clampStr(c, 140))
    .filter(Boolean);

  try {
    await setDoc(doc(db, 'books', bookId), {
      id: bookId,
      titleAr: clampStr(bookInput.titleAr, 140),
      titleEn: clampStr(bookInput.titleEn, 140) || 'Edition',
      authorAr: clampStr(bookInput.authorAr, 100),
      authorEn: clampStr(bookInput.authorEn, 100),
      category: bookInput.category,
      price: Math.max(1, Math.min(50000, Number(bookInput.price) || 1)),
      pages: Math.max(1, Math.min(10000, Math.round(Number(bookInput.pages) || 120))),
      year: Math.max(1900, Math.min(2100, Math.round(Number(bookInput.year) || 2026))),
      isbn: clampStr(bookInput.isbn, 40),
      bindingLabel: clampStr(bookInput.bindingLabel, 80) || 'مجلد فاخر',
      coverImage: clampStr(bookInput.coverImage || '', 220000),
      synopsisAr: clampStr(bookInput.synopsisAr, 1200),
      excerptAr: clampStr(bookInput.excerptAr, 600),
      chapters: safeChapters.length > 0 ? safeChapters : ['الفصل الأول'],
      palette: {
        coverHex: bookInput.palette.coverHex.slice(0, 7),
        spineHex: bookInput.palette.spineHex.slice(0, 7),
        accentHex: bookInput.palette.accentHex.slice(0, 7),
        endpaperHex: bookInput.palette.endpaperHex.slice(0, 7),
        ribbonHex: bookInput.palette.ribbonHex.slice(0, 7),
        motif: bookInput.palette.motif,
      },
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return bookId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `books/${bookId}`);
  }
}

export async function updateAdminBook(
  bookId: string,
  bookInput: Omit<BookItem, 'id' | 'createdBy' | 'createdAtMs'>,
): Promise<void> {
  const safeChapters = (bookInput.chapters.length > 0 ? bookInput.chapters : ['الفصل الأول'])
    .slice(0, 24)
    .map((c) => clampStr(c, 140))
    .filter(Boolean);

  try {
    await updateDoc(doc(db, 'books', bookId), {
      titleAr: clampStr(bookInput.titleAr, 140),
      titleEn: clampStr(bookInput.titleEn, 140) || 'Edition',
      authorAr: clampStr(bookInput.authorAr, 100),
      authorEn: clampStr(bookInput.authorEn, 100),
      category: bookInput.category,
      price: Math.max(1, Math.min(50000, Number(bookInput.price) || 1)),
      pages: Math.max(1, Math.min(10000, Math.round(Number(bookInput.pages) || 120))),
      year: Math.max(1900, Math.min(2100, Math.round(Number(bookInput.year) || 2026))),
      isbn: clampStr(bookInput.isbn, 40),
      bindingLabel: clampStr(bookInput.bindingLabel, 80) || 'مجلد فاخر',
      coverImage: clampStr(bookInput.coverImage || '', 220000),
      synopsisAr: clampStr(bookInput.synopsisAr, 1200),
      excerptAr: clampStr(bookInput.excerptAr, 600),
      chapters: safeChapters.length > 0 ? safeChapters : ['الفصل الأول'],
      palette: {
        coverHex: bookInput.palette.coverHex.slice(0, 7),
        spineHex: bookInput.palette.spineHex.slice(0, 7),
        accentHex: bookInput.palette.accentHex.slice(0, 7),
        endpaperHex: bookInput.palette.endpaperHex.slice(0, 7),
        ribbonHex: bookInput.palette.ribbonHex.slice(0, 7),
        motif: bookInput.palette.motif,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `books/${bookId}`);
  }
}

export async function deleteAdminBook(bookId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'books', bookId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `books/${bookId}`);
  }
}

// =========================================================================
// Notifications (Facebook-style Bell)
// =========================================================================

async function createNotification(params: {
  recipientUid: string;
  recipientRole: 'admin' | 'customer';
  type: 'order' | 'chat' | 'comment';
  title: string;
  body: string;
  refId: string;
  actor: UserAccount;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientUid: clampStr(params.recipientUid, 128),
      recipientRole: params.recipientRole,
      type: params.type,
      title: clampStr(params.title, 120),
      body: clampStr(params.body, 400),
      refId: clampStr(params.refId, 128),
      actorId: params.actor.uid,
      actorName: clampStr(params.actor.displayName, 80) || 'مستخدم',
      actorPhoto: clampStr(params.actor.photoURL, 32000),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export function subscribeToNotifications(
  user: UserAccount,
  onData: (list: StoreNotification[]) => void,
) {
  const q =
    user.role === 'admin'
      ? query(
          collection(db, 'notifications'),
          where('recipientRole', '==', 'admin'),
          limit(35),
        )
      : query(
          collection(db, 'notifications'),
          where('recipientRole', '==', 'customer'),
          where('recipientUid', '==', user.uid),
          limit(35),
        );

  return onSnapshot(
    q,
    (snap) => {
      const list: StoreNotification[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recipientUid: String(data.recipientUid || ''),
          recipientRole: data.recipientRole === 'admin' ? 'admin' : 'customer',
          type: (data.type as StoreNotification['type']) || 'chat',
          title: String(data.title || ''),
          body: String(data.body || ''),
          refId: String(data.refId || ''),
          actorId: String(data.actorId || ''),
          actorName: String(data.actorName || ''),
          actorPhoto: String(data.actorPhoto || ''),
          read: Boolean(data.read),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    },
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(
  items: StoreNotification[],
): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread.slice(0, 40)) {
      batch.update(doc(db, 'notifications', item.id), { read: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

// =========================================================================
// Comments & Reviews
// =========================================================================

export function subscribeToBookComments(
  bookId: string,
  onData: (comments: BookComment[]) => void,
) {
  const q = query(
    collection(db, 'comments'),
    where('bookId', '==', bookId),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: BookComment[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          bookId: String(data.bookId || bookId),
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'قارئ'),
          authorPhoto: String(data.authorPhoto || ''),
          authorRole: data.authorRole === 'admin' ? 'admin' : 'customer',
          rating: Number(data.rating || 5),
          body: String(data.body || ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'comments');
    },
  );
}

export async function addBookComment(
  user: UserAccount,
  bookId: string,
  rating: number,
  body: string,
  bookTitleAr?: string,
): Promise<void> {
  const safeBody = clampStr(body, 1000);
  if (!safeBody) return;
  try {
    await addDoc(collection(db, 'comments'), {
      bookId: clampStr(bookId, 64),
      authorId: user.uid,
      authorName: clampStr(user.displayName, 80) || 'قارئ',
      authorPhoto: clampStr(user.photoURL, 32000),
      authorRole: user.role === 'admin' ? 'admin' : 'customer',
      rating: Math.max(1, Math.min(5, Math.round(rating))),
      body: safeBody,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'comments');
  }

  await createNotification({
    recipientUid: 'ADMIN',
    recipientRole: 'admin',
    type: 'comment',
    title: 'تعليق وتقييم جديد',
    body: `علّق ${user.displayName} على «${clampStr(bookTitleAr || 'الكتاب', 80)}»: ${clampStr(safeBody, 100)}`,
    refId: bookId,
    actor: user,
  });
}

export async function deleteBookComment(commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `comments/${commentId}`);
  }
}

// =========================================================================
// Private Chat
// =========================================================================

export function subscribeToAllConversations(
  onData: (threads: ChatThread[]) => void,
) {
  const q = query(
    collection(db, 'conversations'),
    orderBy('updatedAt', 'desc'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads: ChatThread[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          customerId: d.id,
          customerName: String(data.customerName || 'عميل'),
          customerPhoto: String(data.customerPhoto || ''),
          lastMessage: String(data.lastMessage || ''),
          unreadByAdmin: Boolean(data.unreadByAdmin),
          unreadByCustomer: Boolean(data.unreadByCustomer),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      onData(threads);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'conversations');
    },
  );
}

export function subscribeToConversationMessages(
  customerId: string,
  onData: (messages: ChatMessage[]) => void,
) {
  const path = `conversations/${customerId}/messages`;
  const q = query(
    collection(db, 'conversations', customerId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || 'مرسل'),
          senderRole: data.senderRole === 'admin' ? 'admin' : 'customer',
          text: String(data.text || ''),
          bookRefId: String(data.bookRefId || ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      onData(msgs);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function ensureConversationExists(user: UserAccount): Promise<void> {
  const convRef = doc(db, 'conversations', user.uid);
  try {
    const snap = await getDoc(convRef);
    if (!snap.exists()) {
      await setDoc(convRef, {
        customerId: user.uid,
        customerName: clampStr(user.displayName, 80) || 'عميل',
        customerPhoto: clampStr(user.photoURL, 32000),
        lastMessage: '',
        unreadByAdmin: false,
        unreadByCustomer: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${user.uid}`);
  }
}

export async function sendPrivateChatMessage(params: {
  customerId: string;
  sender: UserAccount;
  senderRole: 'customer' | 'admin';
  text: string;
  bookRefId?: string;
}): Promise<void> {
  const { customerId, sender, senderRole, text, bookRefId = '' } = params;
  const safeText = clampStr(text, 2000);
  if (!safeText) return;

  const convRef = doc(db, 'conversations', customerId);
  if (senderRole === 'customer') {
    await ensureConversationExists(sender);
  }

  try {
    await addDoc(collection(db, 'conversations', customerId, 'messages'), {
      senderId: sender.uid,
      senderName: clampStr(sender.displayName, 80) || 'مستخدم',
      senderRole,
      text: safeText,
      bookRefId: clampStr(bookRefId, 64),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${customerId}/messages`);
  }

  try {
    const updatePayload =
      senderRole === 'customer'
        ? {
            customerName: clampStr(sender.displayName, 80) || 'عميل',
            customerPhoto: clampStr(sender.photoURL, 32000),
            lastMessage: clampStr(safeText, 500),
            unreadByAdmin: true,
            unreadByCustomer: false,
            updatedAt: serverTimestamp(),
          }
        : {
            lastMessage: clampStr(safeText, 500),
            unreadByAdmin: false,
            unreadByCustomer: true,
            updatedAt: serverTimestamp(),
          };
    await updateDoc(convRef, updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${customerId}`);
  }

  if (senderRole === 'customer') {
    await createNotification({
      recipientUid: 'ADMIN',
      recipientRole: 'admin',
      type: 'chat',
      title: 'رسالة خاصة جديدة من قارئ',
      body: `${sender.displayName}: ${clampStr(safeText, 120)}`,
      refId: customerId,
      actor: sender,
    });
  } else {
    await createNotification({
      recipientUid: customerId,
      recipientRole: 'customer',
      type: 'chat',
      title: 'رد جديد من مالك دار المدار',
      body: `${sender.displayName}: ${clampStr(safeText, 120)}`,
      refId: customerId,
      actor: sender,
    });
  }
}

// =========================================================================
// Orders
// =========================================================================

export async function placeBookstoreOrder(params: {
  user: UserAccount;
  customerName: string;
  shippingAddress: string;
  phone: string;
  items: string[];
  itemCount: number;
  totalAmount: number;
}): Promise<string> {
  let orderId = '';
  try {
    const ref = await addDoc(collection(db, 'orders'), {
      customerId: params.user.uid,
      customerName: clampStr(params.customerName, 80),
      shippingAddress: clampStr(params.shippingAddress, 300),
      phone: clampStr(params.phone, 30),
      items: params.items.slice(0, 20).map((item) => clampStr(item, 200)),
      itemCount: Math.max(1, Math.min(100, Math.round(params.itemCount))),
      totalAmount: Number(params.totalAmount.toFixed(2)),
      currency: 'USD',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    orderId = ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'orders');
  }

  await createNotification({
    recipientUid: 'ADMIN',
    recipientRole: 'admin',
    type: 'order',
    title: 'طلب شراء جديد',
    body: `طلب ${clampStr(params.customerName, 50)} (${params.itemCount} كتب) بقيمة $${Number(params.totalAmount.toFixed(2))}`,
    refId: orderId,
    actor: params.user,
  });

  return orderId;
}

export async function fetchUserOrders(user: UserAccount): Promise<StoreOrder[]> {
  try {
    const q =
      user.role === 'admin'
        ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(30))
        : query(
            collection(db, 'orders'),
            where('customerId', '==', user.uid),
            limit(25),
          );
    const snap = await getDocs(q);
    const list: StoreOrder[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerId: String(data.customerId || ''),
        customerName: String(data.customerName || ''),
        shippingAddress: String(data.shippingAddress || ''),
        phone: String(data.phone || ''),
        items: Array.isArray(data.items) ? data.items.map(String) : [],
        itemCount: Number(data.itemCount || 1),
        totalAmount: Number(data.totalAmount || 0),
        currency: 'USD',
        status: (data.status as StoreOrder['status']) || 'pending',
        createdAtMs: tsToMs(data.createdAt),
      };
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatusAdmin(
  adminUser: UserAccount,
  order: StoreOrder,
  status: StoreOrder['status'],
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }

  await createNotification({
    recipientUid: order.customerId,
    recipientRole: 'customer',
    type: 'order',
    title: 'تحديث حالة طلبك',
    body: `أصبحت حالة الطلب #${order.id.slice(0, 6)}: ${ORDER_STATUS_AR[status]}`,
    refId: order.id,
    actor: adminUser,
  });
}
