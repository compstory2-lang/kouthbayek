-- =====================================================================
-- خوذ بايك (Khouz Bayek) — تحديث قاعدة البيانات إلى v1.1-TN
-- شغّل هذا الملف مرة واحدة في Supabase -> SQL Editor -> Run
-- آمن لإعادة التشغيل ولا يحذف أي بيانات موجودة
-- =====================================================================

-- 1) جدول حسابات المعلنين والحرفيين (Google OAuth + رقم هاتف تونسي إجباري + تجربة 60 يوماً)
CREATE TABLE IF NOT EXISTS public.kb_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'advertiser' CHECK (role IN ('advertiser', 'craftsman')),
  phone text NOT NULL CHECK (phone ~ '^[234579][0-9]{7}$'),
  governorate text NOT NULL DEFAULT 'قابس',
  created_at timestamptz NOT NULL DEFAULT now(),
  trial_ends_at timestamptz NOT NULL DEFAULT (now() + interval '60 days')
);

ALTER TABLE public.kb_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kb_accounts_own_all" ON public.kb_accounts;
CREATE POLICY "kb_accounts_own_all"
  ON public.kb_accounts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2) تحديث جدول العروض (kb_offers): الصورة + الوصف + حالة البيع + المالك + صلاحية 3 أيام (72 ساعة)
ALTER TABLE public.kb_offers
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.kb_offers
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '72 hours');

DROP POLICY IF EXISTS "kb_offers_public_read" ON public.kb_offers;
CREATE POLICY "kb_offers_public_read"
  ON public.kb_offers FOR SELECT
  USING (expires_at > now() AND status <> 'sold');

DROP POLICY IF EXISTS "kb_offers_public_insert" ON public.kb_offers;
DROP POLICY IF EXISTS "kb_offers_auth_insert" ON public.kb_offers;
CREATE POLICY "kb_offers_auth_insert"
  ON public.kb_offers FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

DROP POLICY IF EXISTS "kb_offers_owner_update" ON public.kb_offers;
CREATE POLICY "kb_offers_owner_update"
  ON public.kb_offers FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "kb_offers_owner_delete" ON public.kb_offers;
CREATE POLICY "kb_offers_owner_delete"
  ON public.kb_offers FOR DELETE
  USING (auth.uid() = user_id);

-- 3) تحديث جدول الحرفيين (kb_craftsmen): ربط المالك بـ auth.uid()
ALTER TABLE public.kb_craftsmen
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS "kb_craftsmen_public_insert" ON public.kb_craftsmen;
DROP POLICY IF EXISTS "kb_craftsmen_auth_insert" ON public.kb_craftsmen;
CREATE POLICY "kb_craftsmen_auth_insert"
  ON public.kb_craftsmen FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

DROP POLICY IF EXISTS "kb_craftsmen_owner_delete" ON public.kb_craftsmen;
CREATE POLICY "kb_craftsmen_owner_delete"
  ON public.kb_craftsmen FOR DELETE
  USING (auth.uid() = user_id);

-- 4) تحديث جدول الطوارئ (kb_emergencies): استلام البلاغ (claimed) مثل CareGuard
ALTER TABLE public.kb_emergencies
  ADD COLUMN IF NOT EXISTS claimed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

ALTER TABLE public.kb_emergencies
  DROP CONSTRAINT IF EXISTS kb_emergencies_status_check;
ALTER TABLE public.kb_emergencies
  ADD CONSTRAINT kb_emergencies_status_check CHECK (status IN ('open', 'claimed', 'resolved'));

DROP POLICY IF EXISTS "kb_emergencies_auth_claim" ON public.kb_emergencies;
CREATE POLICY "kb_emergencies_auth_claim"
  ON public.kb_emergencies FOR UPDATE
  USING (auth.uid() IS NOT NULL AND status = 'open')
  WITH CHECK (auth.uid() = claimed_by AND status IN ('claimed', 'resolved'));

-- 5) جدول الإبلاغات عن الإعلانات المخالفة (kb_reports)
CREATE TABLE IF NOT EXISTS public.kb_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL,
  target_id text NOT NULL,
  reason text NOT NULL,
  reporter_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kb_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kb_reports_insert" ON public.kb_reports;
CREATE POLICY "kb_reports_insert"
  ON public.kb_reports FOR INSERT
  WITH CHECK (true);

-- 6) مساحة التخزين السحابية لصور المنتجات والسيارات (Supabase Storage: offer-images)
INSERT INTO storage.buckets (id, name, public)
VALUES ('offer-images', 'offer-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "offer_images_public_read" ON storage.objects;
CREATE POLICY "offer_images_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'offer-images');

DROP POLICY IF EXISTS "offer_images_auth_upload" ON storage.objects;
CREATE POLICY "offer_images_auth_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'offer-images' AND auth.uid() IS NOT NULL);

-- 7) جدولة حذف العروض المنتهية (بعد 3 أيام) والمباعة تلقائياً كل ساعة عبر pg_cron
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'kb-cleanup-expired-offers';
    PERFORM cron.schedule(
      'kb-cleanup-expired-offers',
      '0 * * * *',
      $cron$DELETE FROM public.kb_offers WHERE expires_at < now() OR status = 'sold';$cron$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron skipped: %', SQLERRM;
END $$;
