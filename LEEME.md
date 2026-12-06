# COSMIX · tienda con panel admin (React + Supabase + Vercel)

Todo se hace desde el celular. Los archivos van **todos en la raíz** del repositorio de GitHub (sin carpetas).

## 1. Supabase (base de datos)
1. supabase.com → New project (guarda la contraseña de la base).
2. Menú **SQL Editor** → New query → pega todo `schema.sql` → **Run**. Crea tablas, seguridad (RLS), pedidos validados, Realtime y el almacén de fotos.
3. **Authentication → Sign In / Providers → Email**: apaga "Allow new users to sign up" (nadie más podrá registrarse).
4. **Authentication → Users → Add user → Create new user**: tu correo + contraseña, con "Auto Confirm User" activado.
   - Supabase exige mínimo **6 caracteres**: no acepta "0811". Usa por ejemplo 0811 + 2 números más, o la que prefieras. No va escrita en el código.
5. Vuelve al **SQL Editor** y ejecuta (cambia el correo):
   `update profiles set role='admin' where id=(select id from auth.users where email='TU_CORREO');`
6. **Project Settings → API**: copia *Project URL* y la clave *anon public*. Nunca uses la *service_role*.

## 2. GitHub
Sube a la raíz del repositorio estos **8 archivos**: `index.html, main.tsx, index.css, package.json, vite.config.ts, vercel.json, schema.sql, LEEME.md`.

## 3. Vercel
1. vercel.com → Add New → Project → importa el repositorio (Framework: Vite).
2. **Environment Variables**: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, con los valores del paso 6 de Supabase.
3. Deploy. Tienda: tu-dominio.vercel.app · Panel: tu-dominio.vercel.app/admin (o el candado 🔒 al final de la tienda).

## Cómo usarlo
- Admin → Productos: agrega fotos, precios, stock, colores y tallas. Con stock 0 sale AGOTADO solo.
- Los cambios se ven al instante en todos los celulares (Supabase Realtime).
- Admin → Ajustes: WhatsApp, imagen e instrucciones del QR, logotipo.
