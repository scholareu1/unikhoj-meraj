-- ==============================================================================
-- UNIKHOJ — IDEMPOTENT SUPABASE RLS & PRIVATE STORAGE HARDENING MIGRATION
-- Safe to run multiple times in Supabase SQL Editor.
-- Drops all permissive OR true / USING (true) policies on student/lead tables,
-- locks down handle_new_user() + role/is_verified escalation, and configures
-- private storage bucket `student-documents` with auth.uid() folder isolation.
-- ==============================================================================

-- 1. Optional owner columns for strict auth.uid() row scoping (nullable for public forms)
ALTER TABLE IF EXISTS public.online_admission_applications
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.admission_inquiries
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.student_connect_requests
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.unimatch_submissions
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.scholarship_leads
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.feature_logs
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.community_questions
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. Admin/Service-role helper (safe search_path prevents hijacking)
CREATE OR REPLACE FUNCTION public.is_admin_or_service_role()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.students_profile sp
      WHERE sp.id = auth.uid()
        AND sp.role IN ('admin', 'counselor')
    );
$$;

-- 3. Harden handle_new_user() trigger (ignore client role/verification metadata)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.students_profile (
    id,
    full_name,
    email,
    phone,
    city_in_nepal,
    address,
    qualification,
    course_interest,
    role,
    is_verified
  )
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'city_in_nepal', 'Kathmandu'),
    COALESCE(NEW.raw_user_meta_data->>'address', 'Kathmandu, Nepal'),
    COALESCE(NEW.raw_user_meta_data->>'qualification', 'NEB +2 Science'),
    COALESCE(NEW.raw_user_meta_data->>'course_interest', 'B.Tech CSE'),
    'student',
    (NEW.email_confirmed_at IS NOT NULL)
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = COALESCE(EXCLUDED.full_name, public.students_profile.full_name),
    phone = COALESCE(EXCLUDED.phone, public.students_profile.phone),
    is_verified = (NEW.email_confirmed_at IS NOT NULL),
    updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent authenticated students from self-escalating role or is_verified via direct UPDATE
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin_or_service_role() THEN
    NEW.role := OLD.role;
    NEW.is_verified := OLD.is_verified;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.students_profile;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.students_profile
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- 4. Enable RLS & drop ALL existing policies on the 8 target tables to eliminate any leftover OR true rules
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
  target_tables TEXT[] := ARRAY[
    'students_profile',
    'online_admission_applications',
    'admission_inquiries',
    'student_connect_requests',
    'unimatch_submissions',
    'scholarship_leads',
    'feature_logs',
    'community_questions'
  ];
BEGIN
  FOREACH tbl IN ARRAY target_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- 5. Strict replacement policies: students_profile
CREATE POLICY "students_profile_select_own_or_admin"
  ON public.students_profile FOR SELECT
  USING (auth.uid() = id OR public.is_admin_or_service_role());

CREATE POLICY "students_profile_insert_own"
  ON public.students_profile FOR INSERT
  WITH CHECK (
    auth.uid() = id
    AND COALESCE(role, 'student') = 'student'
    AND COALESCE(is_verified, FALSE) = FALSE
  );

CREATE POLICY "students_profile_update_own_or_admin"
  ON public.students_profile FOR UPDATE
  USING (auth.uid() = id OR public.is_admin_or_service_role())
  WITH CHECK (auth.uid() = id OR public.is_admin_or_service_role());

CREATE POLICY "students_profile_delete_admin_only"
  ON public.students_profile FOR DELETE
  USING (public.is_admin_or_service_role());

-- 6. Strict replacement policies: online_admission_applications (100% auth.uid()-bound tracking records)
CREATE POLICY "online_admissions_insert_own_or_admin"
  ON public.online_admission_applications FOR INSERT
  WITH CHECK (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "online_admissions_select_own_or_admin"
  ON public.online_admission_applications FOR SELECT
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "online_admissions_update_own_or_admin"
  ON public.online_admission_applications FOR UPDATE
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "online_admissions_delete_own_or_admin"
  ON public.online_admission_applications FOR DELETE
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

-- 7. Strict replacement policies: admission_inquiries
CREATE POLICY "admission_inquiries_insert_public_scoped"
  ON public.admission_inquiries FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

CREATE POLICY "admission_inquiries_select_own_or_admin"
  ON public.admission_inquiries FOR SELECT
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "admission_inquiries_update_admin_only"
  ON public.admission_inquiries FOR UPDATE
  USING (public.is_admin_or_service_role())
  WITH CHECK (public.is_admin_or_service_role());

CREATE POLICY "admission_inquiries_delete_admin_only"
  ON public.admission_inquiries FOR DELETE
  USING (public.is_admin_or_service_role());

-- 8. Strict replacement policies: student_connect_requests
CREATE POLICY "student_connect_insert_public_scoped"
  ON public.student_connect_requests FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

CREATE POLICY "student_connect_select_own_or_admin"
  ON public.student_connect_requests FOR SELECT
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "student_connect_manage_admin_only"
  ON public.student_connect_requests FOR UPDATE
  USING (public.is_admin_or_service_role())
  WITH CHECK (public.is_admin_or_service_role());

CREATE POLICY "student_connect_delete_admin_only"
  ON public.student_connect_requests FOR DELETE
  USING (public.is_admin_or_service_role());

-- 9. Strict replacement policies: unimatch_submissions
CREATE POLICY "unimatch_insert_public_scoped"
  ON public.unimatch_submissions FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

CREATE POLICY "unimatch_select_own_or_admin"
  ON public.unimatch_submissions FOR SELECT
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "unimatch_update_admin_only"
  ON public.unimatch_submissions FOR UPDATE
  USING (public.is_admin_or_service_role())
  WITH CHECK (public.is_admin_or_service_role());

CREATE POLICY "unimatch_delete_admin_only"
  ON public.unimatch_submissions FOR DELETE
  USING (public.is_admin_or_service_role());

-- 10. Strict replacement policies: scholarship_leads
CREATE POLICY "scholarship_leads_insert_public_scoped"
  ON public.scholarship_leads FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

CREATE POLICY "scholarship_leads_select_own_or_admin"
  ON public.scholarship_leads FOR SELECT
  USING (
    public.is_admin_or_service_role()
    OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
  );

CREATE POLICY "scholarship_leads_update_admin_only"
  ON public.scholarship_leads FOR UPDATE
  USING (public.is_admin_or_service_role())
  WITH CHECK (public.is_admin_or_service_role());

CREATE POLICY "scholarship_leads_delete_admin_only"
  ON public.scholarship_leads FOR DELETE
  USING (public.is_admin_or_service_role());

-- 11. Strict replacement policies: feature_logs (insert allowed; reads/admin ops locked)
CREATE POLICY "feature_logs_insert_public_scoped"
  ON public.feature_logs FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

CREATE POLICY "feature_logs_select_admin_only"
  ON public.feature_logs FOR SELECT
  USING (public.is_admin_or_service_role());

CREATE POLICY "feature_logs_delete_admin_only"
  ON public.feature_logs FOR DELETE
  USING (public.is_admin_or_service_role());

-- 12. Strict replacement policies: community_questions (public read; authenticated owner/admin writes)
CREATE POLICY "community_questions_select_public"
  ON public.community_questions FOR SELECT
  USING (true);

CREATE POLICY "community_questions_insert_authenticated"
  ON public.community_questions FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()));

CREATE POLICY "community_questions_update_own_or_admin"
  ON public.community_questions FOR UPDATE
  USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()))
  WITH CHECK (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

CREATE POLICY "community_questions_delete_admin_only"
  ON public.community_questions FOR DELETE
  USING (public.is_admin_or_service_role());

-- 13. Catalog tables (read-only for public; writes restricted to service_role/admin)
ALTER TABLE IF EXISTS public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.scholarships ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.mentors ENABLE ROW LEVEL SECURITY;

-- 14. Private Storage Bucket: `student-documents` (5 MB max, PDF/JPEG/PNG only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-documents',
  'student-documents',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png'];

-- Ensure legacy duplicate bucket (if present) is also locked private
UPDATE storage.buckets SET public = FALSE WHERE id = 'student_documents';

-- Drop old storage policies for student-documents before recreating
DROP POLICY IF EXISTS "student_docs_select_own_or_admin" ON storage.objects;
DROP POLICY IF EXISTS "student_docs_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "student_docs_update_own" ON storage.objects;
DROP POLICY IF EXISTS "student_docs_delete_own_or_admin" ON storage.objects;

CREATE POLICY "student_docs_select_own_or_admin"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'student-documents'
    AND (
      public.is_admin_or_service_role()
      OR (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

CREATE POLICY "student_docs_insert_own"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'student-documents'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "student_docs_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'student-documents'
    AND (
      public.is_admin_or_service_role()
      OR (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  )
  WITH CHECK (
    bucket_id = 'student-documents'
    AND (
      public.is_admin_or_service_role()
      OR (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

CREATE POLICY "student_docs_delete_own_or_admin"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'student-documents'
    AND (
      public.is_admin_or_service_role()
      OR (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

-- Helpful ownership indexes for fast RLS evaluation
CREATE INDEX IF NOT EXISTS idx_online_admissions_user_id ON public.online_admission_applications (user_id);
CREATE INDEX IF NOT EXISTS idx_admission_inquiries_user_id ON public.admission_inquiries (user_id);
CREATE INDEX IF NOT EXISTS idx_student_connect_user_id ON public.student_connect_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_unimatch_user_id ON public.unimatch_submissions (user_id);
CREATE INDEX IF NOT EXISTS idx_scholarship_leads_user_id ON public.scholarship_leads (user_id);
CREATE INDEX IF NOT EXISTS idx_feature_logs_user_id ON public.feature_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_community_questions_user_id ON public.community_questions (user_id);
