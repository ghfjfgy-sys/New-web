export type BookCategory =
  | 'الكل'
  | 'فلسفة وعلوم'
  | 'عمارة وتصميم'
  | 'أدب وتاريخ'
  | 'ذكاء اصطناعي';

export type BindingFinish =
  | 'original'
  | 'obsidian'
  | 'parchment'
  | 'oxblood'
  | 'sapphire';

export type CameraPreset = 'hero' | 'spine' | 'open' | 'atelier';

export type BookMotif =
  | 'astrolabe'
  | 'arch'
  | 'waves'
  | 'rosette'
  | 'grid'
  | 'compass'
  | 'prism'
  | 'calligraphy';

export interface Book3DPalette {
  coverHex: string;
  spineHex: string;
  accentHex: string;
  endpaperHex: string;
  ribbonHex: string;
  motif: BookMotif;
}

export interface BookItem {
  id: string;
  titleAr: string;
  titleEn: string;
  authorAr: string;
  authorEn: string;
  category: Exclude<BookCategory, 'الكل'>;
  price: number;
  pages: number;
  year: number;
  isbn: string;
  bindingLabel: string;
  coverImage: string | null;
  synopsisAr: string;
  excerptAr: string;
  chapters: string[];
  palette: Book3DPalette;
  createdBy?: string;
  createdAtMs?: number;
}

export interface CartEntry {
  book: BookItem;
  quantity: number;
  finish: BindingFinish;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: 'customer' | 'admin';
  bio?: string;
  favoriteGenre?: string;
}

export interface BookComment {
  id: string;
  bookId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  authorRole?: 'customer' | 'admin';
  rating: number;
  body: string;
  createdAtMs: number;
}

export interface ChatThread {
  customerId: string;
  customerName: string;
  customerPhoto: string;
  lastMessage: string;
  unreadByAdmin: boolean;
  unreadByCustomer: boolean;
  updatedAtMs: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'admin';
  text: string;
  bookRefId: string;
  createdAtMs: number;
}

export interface StoreOrder {
  id: string;
  customerId: string;
  customerName: string;
  shippingAddress: string;
  phone: string;
  items: string[];
  itemCount: number;
  totalAmount: number;
  currency: 'USD';
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered';
  createdAtMs: number;
}

export interface StoreNotification {
  id: string;
  recipientUid: string;
  recipientRole: 'admin' | 'customer';
  type: 'order' | 'chat' | 'comment';
  title: string;
  body: string;
  refId: string;
  actorId: string;
  actorName: string;
  actorPhoto: string;
  read: boolean;
  createdAtMs: number;
}
