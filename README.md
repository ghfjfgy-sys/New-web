# دار المدار — Al-Madar 3D Bookstore

واجهة مكتبة ثلاثية الأبعاد مبنية بـ React وVite، مع Supabase للهوية والبيانات اللحظية.

## Backend

- Supabase project: `al-madar`
- Region: `ca-central-1`
- Auth: passwordless email magic links
- Database: profiles, public_profiles, books, comments, conversations, chat_messages, orders, notifications
- Row Level Security is enabled on every application table.
- The owner permission is evaluated server-side from the verified Supabase Auth email `nasmeimad@gmail.com`. No client-editable role column is used.

## Environment

Copy `.env.example` to `.env.local` for local development. The Supabase URL and publishable key are browser-safe. Keep `GEMINI_API_KEY` server-side only.

## Build

```bash
npm install
npm run lint
npm run build
npm run start
```

GitHub Actions runs the type check and production build on pushes and pull requests to `main`.

## Auth redirect setup

After choosing the production host, add its exact HTTPS origin to Supabase Authentication URL Configuration > Redirect URLs. Email sign-in sends a one-time magic link to the address entered by the reader.
