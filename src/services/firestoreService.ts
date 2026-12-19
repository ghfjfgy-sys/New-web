import type { User as AuthUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { BookComment, BookItem, ChatMessage, ChatThread, StoreNotification, StoreOrder, UserAccount } from '../types/bookstore';

const statuses: Record<StoreOrder['status'], string> = { pending:'قيد المراجعة', confirmed:'مؤكد', shipped:'تم الشحن', delivered:'تم التسليم' };
const clamp = (s:string|null|undefined,n:number) => (s||'').trim().slice(0,n);
const ms = (s:string|null|undefined) => s ? new Date(s).getTime() : Date.now();
const check = (e:{message:string}|null, op:string) => { if(e){ console.error(op,e.message); throw new Error(e.message); } };

function mapBook(r:any):BookItem {
 const p=r.palette||{};
 return {id:r.id,titleAr:r.title_ar,titleEn:r.title_en,authorAr:r.author_ar,authorEn:r.author_en||'',category:r.category,price:Number(r.price),pages:r.pages,year:r.year,isbn:r.isbn||'',bindingLabel:r.binding_label||'مجلد فاخر',coverImage:r.cover_image||null,synopsisAr:r.synopsis_ar||'',excerptAr:r.excerpt_ar||'',chapters:r.chapters||['الفصل الأول'],palette:{coverHex:p.coverHex||'#161A20',spineHex:p.spineHex||'#101318',accentHex:p.accentHex||'#D8AF5A',endpaperHex:p.endpaperHex||'#252B33',ribbonHex:p.ribbonHex||'#B68A39',motif:p.motif||'astrolabe'},createdBy:r.created_by||'',createdAtMs:ms(r.created_at)};
}
function payload(b:Omit<BookItem,'id'|'createdBy'|'createdAtMs'>) {
 return {title_ar:clamp(b.titleAr,140),title_en:clamp(b.titleEn,140)||'Edition',author_ar:clamp(b.authorAr,100),author_en:clamp(b.authorEn,100),category:b.category,price:Math.max(1,Math.min(50000,Number(b.price)||1)),pages:Math.max(1,Math.min(10000,Math.round(Number(b.pages)||120))),year:Math.max(1900,Math.min(2100,Math.round(Number(b.year)||2026))),isbn:clamp(b.isbn,40),binding_label:clamp(b.bindingLabel,80)||'مجلد فاخر',cover_image:clamp(b.coverImage||'',220000)||null,synopsis_ar:clamp(b.synopsisAr,1200),excerpt_ar:clamp(b.excerptAr,600),chapters:(b.chapters.length?b.chapters:['الفصل الأول']).slice(0,24).map(x=>clamp(x,140)).filter(Boolean),palette:{coverHex:b.palette.coverHex.slice(0,7),spineHex:b.palette.spineHex.slice(0,7),accentHex:b.palette.accentHex.slice(0,7),endpaperHex:b.palette.endpaperHex.slice(0,7),ribbonHex:b.palette.ribbonHex.slice(0,7),motif:b.palette.motif}};
}
function watch<T>(table:string,load:()=>Promise<T[]>,cb:(rows:T[])=>void) {
 let active=true;
 const refresh=async()=>{try{const rows=await load();if(active)cb(rows);}catch(e){console.error('Supabase realtime',table,e);}};
 void refresh();
 const ch=supabase.channel('madar-'+table+'-'+crypto.randomUUID()).on('postgres_changes',{event:'*',schema:'public',table},()=>void refresh()).subscribe();
 return ()=>{active=false;void supabase.removeChannel(ch);};
}
export async function syncAuthenticatedUser(u:AuthUser):Promise<UserAccount>{
 const {data:admin,error:ae}=await supabase.rpc('is_store_admin');check(ae,'owner verification');
 const {data:p}=await supabase.from('profiles').select('*').eq('id',u.id).maybeSingle();
 const meta=u.user_metadata||{};
 const name=clamp(p?.display_name||meta.full_name||meta.name||u.email?.split('@')[0]||'قارئ المدار',80)||'قارئ المدار';
 const photo=clamp(p?.photo_url||meta.avatar_url||meta.picture||'',32000);
 const {error:pe}=await supabase.from('profiles').upsert({id:u.id,email:u.email||'',display_name:name,photo_url:photo,updated_at:new Date().toISOString()},{onConflict:'id'});check(pe,'profile sync');
 const {data:pub}=await supabase.from('public_profiles').select('*').eq('id',u.id).maybeSingle();
 const {error:ue}=await supabase.from('public_profiles').upsert({id:u.id,display_name:name,photo_url:photo,bio:pub?.bio||(admin?'مالك ومؤسس دار المدار للكتاب والفنون':''),favorite_genre:pub?.favorite_genre||'فلسفة وعلوم',updated_at:new Date().toISOString()},{onConflict:'id'});check(ue,'public profile sync');
 return {uid:u.id,email:u.email||'',displayName:name,photoURL:photo,role:admin?'admin':'customer',bio:pub?.bio||'',favoriteGenre:pub?.favorite_genre||'فلسفة وعلوم'};
}
export async function updateUserProfile(uid:string,v:{displayName:string;photoURL:string;bio:string;favoriteGenre:string}):Promise<void>{
 const name=clamp(v.displayName,80)||'قارئ المدار',photo=clamp(v.photoURL,32000),now=new Date().toISOString();
 const {error}=await supabase.from('profiles').update({display_name:name,photo_url:photo,updated_at:now}).eq('id',uid);check(error,'profile update');
 const {error:e}=await supabase.from('public_profiles').upsert({id:uid,display_name:name,photo_url:photo,bio:clamp(v.bio,240),favorite_genre:clamp(v.favoriteGenre,50),updated_at:now},{onConflict:'id'});check(e,'public profile update');
}
export function subscribeToBooks(cb:(x:BookItem[])=>void){return watch('books',async()=>{const {data,error}=await supabase.from('books').select('*').order('created_at',{ascending:false}).limit(60);check(error,'books');return(data||[]).map(mapBook);},cb);}
export async function publishAdminBook(u:UserAccount,b:Omit<BookItem,'id'|'createdBy'|'createdAtMs'>):Promise<string>{
 const slug=b.titleEn.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,32)||'book',id=slug+'-'+crypto.randomUUID().slice(0,8);
 const {error}=await supabase.from('books').insert({id,...payload(b),created_by:u.uid});check(error,'book publish');return id;
}
export async function updateAdminBook(id:string,b:Omit<BookItem,'id'|'createdBy'|'createdAtMs'>){const {error}=await supabase.from('books').update(payload(b)).eq('id',id);check(error,'book update');}
export async function deleteAdminBook(id:string){const {error}=await supabase.from('books').delete().eq('id',id);check(error,'book delete');}
function mapNotif(r:any):StoreNotification{return{id:r.id,recipientUid:r.recipient_uid||'ADMIN',recipientRole:r.recipient_role,type:r.type,title:r.title,body:r.body,refId:r.ref_id||'',actorId:r.actor_id,actorName:r.actor_name,actorPhoto:r.actor_photo||'',read:!!r.is_read,createdAtMs:ms(r.created_at)};}
async function notify(p:{recipientUid:string;recipientRole:'admin'|'customer';type:'order'|'chat'|'comment';title:string;body:string;refId:string;actor:UserAccount}){
 const {error}=await supabase.from('notifications').insert({recipient_uid:p.recipientRole==='admin'?null:p.recipientUid,recipient_role:p.recipientRole,type:p.type,title:clamp(p.title,120),body:clamp(p.body,400),ref_id:clamp(p.refId,128),actor_id:p.actor.uid,actor_name:clamp(p.actor.displayName,80)||'مستخدم',actor_photo:clamp(p.actor.photoURL,32000),is_read:false});check(error,'notification');
}
export function subscribeToNotifications(u:UserAccount,cb:(x:StoreNotification[])=>void){return watch('notifications',async()=>{let q=supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(35);q=u.role==='admin'?q.eq('recipient_role','admin'):q.eq('recipient_role','customer').eq('recipient_uid',u.uid);const {data,error}=await q;check(error,'notifications');return(data||[]).map(mapNotif);},cb);}
export async function markNotificationRead(id:string){const {error}=await supabase.from('notifications').update({is_read:true}).eq('id',id);check(error,'notification read');}
export async function markAllNotificationsRead(items:StoreNotification[]){const ids=items.filter(x=>!x.read).slice(0,40).map(x=>x.id);if(!ids.length)return;const {error}=await supabase.from('notifications').update({is_read:true}).in('id',ids);check(error,'read all notifications');}
export function subscribeToBookComments(id:string,cb:(x:BookComment[])=>void){return watch('comments',async()=>{const {data,error}=await supabase.from('comments').select('*').eq('book_id',id).order('created_at',{ascending:false}).limit(30);check(error,'comments');return(data||[]).map(r=>({id:r.id,bookId:r.book_id,authorId:r.author_id,authorName:r.author_name,authorPhoto:r.author_photo||'',authorRole:'customer' as const,rating:r.rating,body:r.body,createdAtMs:ms(r.created_at)}));},cb);}
export async function addBookComment(u:UserAccount,bookId:string,rating:number,body:string,title?:string){
 const safe=clamp(body,1000);if(!safe)return;
 const {error}=await supabase.from('comments').insert({book_id:bookId,author_id:u.uid,author_name:clamp(u.displayName,80)||'قارئ',author_photo:clamp(u.photoURL,32000),rating:Math.max(1,Math.min(5,Math.round(rating))),body:safe});check(error,'comment');
 await notify({recipientUid:'ADMIN',recipientRole:'admin',type:'comment',title:'تعليق وتقييم جديد',body:`علّق ${u.displayName} على «${clamp(title||'الكتاب',80)}»: ${clamp(safe,100)}`,refId:bookId,actor:u});
}
export async function deleteBookComment(id:string){const {error}=await supabase.from('comments').delete().eq('id',id);check(error,'comment delete');}
export function subscribeToAllConversations(cb:(x:ChatThread[])=>void){return watch('conversations',async()=>{const {data,error}=await supabase.from('conversations').select('*').order('updated_at',{ascending:false}).limit(30);check(error,'conversations');return(data||[]).map(r=>({customerId:r.customer_id,customerName:r.customer_name,customerPhoto:r.customer_photo||'',lastMessage:r.last_message||'',unreadByAdmin:!!r.unread_by_admin,unreadByCustomer:!!r.unread_by_customer,updatedAtMs:ms(r.updated_at)}));},cb);}
export function subscribeToConversationMessages(id:string,cb:(x:ChatMessage[])=>void){return watch('chat_messages',async()=>{const {data,error}=await supabase.from('chat_messages').select('*').eq('customer_id',id).order('created_at',{ascending:true}).limit(50);check(error,'chat messages');return(data||[]).map(r=>({id:r.id,senderId:r.sender_id,senderName:r.sender_name,senderRole:r.sender_role,text:r.body,bookRefId:r.book_ref_id||'',createdAtMs:ms(r.created_at)}));},cb);}
export async function ensureConversationExists(u:UserAccount){const {error}=await supabase.from('conversations').upsert({customer_id:u.uid,customer_name:clamp(u.displayName,80)||'عميل',customer_photo:clamp(u.photoURL,32000)},{onConflict:'customer_id',ignoreDuplicates:true});check(error,'conversation');}
export async function sendPrivateChatMessage(p:{customerId:string;sender:UserAccount;senderRole:'customer'|'admin';text:string;bookRefId?:string}){
 const {customerId,sender,senderRole}=p,safe=clamp(p.text,2000);if(!safe)return;if(senderRole==='customer')await ensureConversationExists(sender);
 const {error}=await supabase.from('chat_messages').insert({customer_id:customerId,sender_id:sender.uid,sender_name:clamp(sender.displayName,80)||'مستخدم',sender_role:senderRole,body:safe,book_ref_id:clamp(p.bookRefId,64)});check(error,'chat send');
 const update=senderRole==='customer'?{customer_name:clamp(sender.displayName,80)||'عميل',customer_photo:clamp(sender.photoURL,32000),last_message:clamp(safe,500),unread_by_admin:true,unread_by_customer:false}:{last_message:clamp(safe,500),unread_by_admin:false,unread_by_customer:true};
 const {error:e}=await supabase.from('conversations').update({...update,updated_at:new Date().toISOString()}).eq('customer_id',customerId);check(e,'conversation update');
 await notify({recipientUid:senderRole==='customer'?'ADMIN':customerId,recipientRole:senderRole==='customer'?'admin':'customer',type:'chat',title:senderRole==='customer'?'رسالة خاصة جديدة من قارئ':'رد جديد من مالك دار المدار',body:`${sender.displayName}: ${clamp(safe,120)}`,refId:customerId,actor:sender});
}
export async function placeBookstoreOrder(p:{user:UserAccount;customerName:string;shippingAddress:string;phone:string;items:string[];itemCount:number;totalAmount:number}):Promise<string>{
 const {data,error}=await supabase.from('orders').insert({customer_id:p.user.uid,customer_name:clamp(p.customerName,80),shipping_address:clamp(p.shippingAddress,300),phone:clamp(p.phone,30),items:p.items.slice(0,20).map(x=>clamp(x,200)),item_count:Math.max(1,Math.min(100,Math.round(p.itemCount))),total_amount:Number(p.totalAmount.toFixed(2)),currency:'USD',status:'pending'}).select('id').single();check(error,'order');if(!data)throw new Error('Order was created without a returned id');await notify({recipientUid:'ADMIN',recipientRole:'admin',type:'order',title:'طلب شراء جديد',body:`طلب ${clamp(p.customerName,50)} (${p.itemCount} كتب) بقيمة ${Number(p.totalAmount.toFixed(2))}`,refId:data.id,actor:p.user});return data.id;
}
export async function fetchUserOrders(u:UserAccount):Promise<StoreOrder[]>{const {data,error}=await supabase.from('orders').select('*').order('created_at',{ascending:false}).limit(u.role==='admin'?30:25);check(error,'orders');return(data||[]).map(r=>({id:r.id,customerId:r.customer_id,customerName:r.customer_name,shippingAddress:r.shipping_address,phone:r.phone,items:r.items||[],itemCount:r.item_count,totalAmount:Number(r.total_amount),currency:'USD',status:r.status,createdAtMs:ms(r.created_at)}));}
export async function updateOrderStatusAdmin(u:UserAccount,o:StoreOrder,status:StoreOrder['status']){const {error}=await supabase.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',o.id);check(error,'order status');await notify({recipientUid:o.customerId,recipientRole:'customer',type:'order',title:'تحديث حالة طلبك',body:`أصبحت حالة الطلب #${o.id.slice(0,6)}: ${statuses[status]}`,refId:o.id,actor:u});}
