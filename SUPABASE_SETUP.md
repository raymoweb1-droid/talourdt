# Talourdte Supabase setup

## 1. Create the database

1. Create a Supabase project.
2. Open **SQL Editor**, paste in `supabase-setup.sql`, and run it. The script creates the product, order, and store-settings tables, row-level security policies, the order-creation function, the initial ten products, and a public product-image bucket with admin-only uploads. Products support up to four images. If the project was already initialized, run the updated script again to add social-link settings, image uploads, and the product image gallery.
3. In **Project Settings → API**, copy the project URL and the public `anon`/publishable key into `supabase-config.js`:

```js
window.TALOURDTE_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_ID.supabase.co",
  anonKey: "YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY"
};
```

The public key is intended for browser use. Never put a `service_role` or secret key in this file or any frontend code.

## 2. Create the administrator

1. In Supabase **Authentication → Users**, create the administrator account with email and password.
2. In Authentication settings, disable public sign-ups if the project does not need customer accounts.
3. Copy that user’s UUID.
4. Run this in the SQL Editor, replacing the placeholder with the UUID:

```sql
insert into public.admin_users (user_id)
values ('YOUR_AUTH_USER_UUID');
```

Public sign-up is not part of this site. Only users listed in `admin_users` can access the administration tables and pages.

## 3. Run the website

Serve this folder over HTTP (do not open pages with `file://`) and open `index.html`. Product data and order creation require a configured Supabase project. The admin panel is at `admin.html`.

The customer checkout stores orders through the database function `create_order`; product prices are recalculated from the database, not trusted from the browser. Order details are private to authorized administrators through row-level security. Administrators can edit the footer's WhatsApp, Instagram, Facebook, and TikTok links in the **Réseaux sociaux** section of `admin.html`.
