// عميل الدخول (جوجل) المشترك بين لوحة الأدمن وواجهة صاحب المحل. الجلسة بتتحفظ في المتصفح.
import { createClient } from '@supabase/supabase-js'

export const sharmAuth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sharm-admin-auth' },
})
