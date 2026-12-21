-- ==============================================================================
-- UNIKHOJ — PRODUCTION-READY SUPABASE DATABASE SCHEMA & RLS MIGRATION
-- Project URL: https://yjyhqqiqoumnhfemifrw.supabase.co
-- Custom SMTP Sender (SendGrid): contact@unikhoj.com (smtp.sendgrid.net:587)
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- TABLE 1: students_profile
-- Stores authenticated student profiles synced with auth.users
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.students_profile (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    country TEXT DEFAULT 'Nepal',
    city_in_nepal TEXT DEFAULT 'Kathmandu',
    address TEXT DEFAULT 'Kathmandu, Nepal',
    qualification TEXT DEFAULT 'Class 12 / +2',
    course_interest TEXT DEFAULT 'Undergraduate Program',
    stream TEXT DEFAULT 'Engineering',
    marks_percentage NUMERIC(5, 2),
    budget NUMERIC(12, 2),
    target_degree TEXT,
    hostel_required BOOLEAN DEFAULT TRUE,
    role TEXT DEFAULT 'student' CHECK (role IN ('student', 'counselor', 'admin')),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.students_profile ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view own profile" ON public.students_profile;
DROP POLICY IF EXISTS "students_profile_select_own_or_admin" ON public.students_profile;
CREATE POLICY "students_profile_select_own_or_admin"
    ON public.students_profile FOR SELECT
    USING (auth.uid() = id OR auth.role() = 'service_role');

DROP POLICY IF EXISTS "Students can insert own profile" ON public.students_profile;
DROP POLICY IF EXISTS "students_profile_insert_own" ON public.students_profile;
CREATE POLICY "students_profile_insert_own"
    ON public.students_profile FOR INSERT
    WITH CHECK (
        auth.uid() = id
        AND COALESCE(role, 'student') = 'student'
        AND COALESCE(is_verified, FALSE) = FALSE
    );

DROP POLICY IF EXISTS "Students can update own profile" ON public.students_profile;
DROP POLICY IF EXISTS "students_profile_update_own_or_admin" ON public.students_profile;
CREATE POLICY "students_profile_update_own_or_admin"
    ON public.students_profile FOR UPDATE
    USING (auth.uid() = id OR auth.role() = 'service_role')
    WITH CHECK (auth.uid() = id OR auth.role() = 'service_role');

-- Helper for admin/service_role checks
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
            SELECT 1 FROM public.students_profile sp
            WHERE sp.id = auth.uid() AND sp.role IN ('admin', 'counselor')
        );
$$;

-- Automatically create/sync students_profile row when a new user signs up via Supabase Auth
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

-- ==============================================================================
-- TABLE 2: online_admission_applications
-- Real-time Online Admission Tracking table with live status updates
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.online_admission_applications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    tracking_id TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL,
    email TEXT NOT NULL,
    city_district TEXT DEFAULT 'Kathmandu',
    latest_qualification TEXT,
    overall_gpa_percentage TEXT,
    target_university TEXT NOT NULL,
    preferred_course TEXT NOT NULL,
    marksheet_10th_url TEXT,
    marksheet_12th_url TEXT,
    id_proof_url TEXT,
    additional_notes TEXT,
    status TEXT DEFAULT 'Pending Verification',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.online_admission_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert online admission applications" ON public.online_admission_applications;
CREATE POLICY "online_admissions_insert_public_scoped"
    ON public.online_admission_applications FOR INSERT
    WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public can read online admission applications" ON public.online_admission_applications;
CREATE POLICY "online_admissions_select_own_or_admin"
    ON public.online_admission_applications FOR SELECT
    USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

DROP POLICY IF EXISTS "Staff can update or delete online admission applications" ON public.online_admission_applications;
CREATE POLICY "online_admissions_update_admin_only"
    ON public.online_admission_applications FOR UPDATE
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());
CREATE POLICY "online_admissions_delete_admin_only"
    ON public.online_admission_applications FOR DELETE
    USING (public.is_admin_or_service_role());

-- ==============================================================================
-- TABLE 3: admission_inquiries
-- Real-time admissions inquiry submissions from Explore, Scholarships, Compare, UniMatch
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.admission_inquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    percentage_gpa TEXT,
    target_course TEXT,
    target_university TEXT NOT NULL,
    source_feature TEXT NOT NULL,
    message TEXT,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.admission_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert admission inquiries" ON public.admission_inquiries;
CREATE POLICY "admission_inquiries_insert_public_scoped"
    ON public.admission_inquiries FOR INSERT
    WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public read or staff manage inquiries" ON public.admission_inquiries;
CREATE POLICY "admission_inquiries_select_own_or_admin"
    ON public.admission_inquiries FOR SELECT
    USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

DROP POLICY IF EXISTS "Staff can update or delete inquiries" ON public.admission_inquiries;
CREATE POLICY "admission_inquiries_update_admin_only"
    ON public.admission_inquiries FOR UPDATE
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());
CREATE POLICY "admission_inquiries_delete_admin_only"
    ON public.admission_inquiries FOR DELETE
    USING (public.is_admin_or_service_role());

-- ==============================================================================
-- TABLE 4: student_connect_requests
-- Connect With Students (CWS) 1-on-1 senior mentor requests
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.student_connect_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    student_name TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL,
    email TEXT NOT NULL,
    current_education TEXT,
    mentor_name TEXT NOT NULL,
    mentor_university TEXT NOT NULL,
    question_or_message TEXT NOT NULL,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.student_connect_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert student connect requests" ON public.student_connect_requests;
CREATE POLICY "student_connect_insert_public_scoped"
    ON public.student_connect_requests FOR INSERT
    WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public can read student connect requests" ON public.student_connect_requests;
CREATE POLICY "student_connect_select_own_or_admin"
    ON public.student_connect_requests FOR SELECT
    USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

-- ==============================================================================
-- TABLE 5: mentors & community_questions (Connect With Students CWS Hub)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.mentors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    from_city_nepal TEXT DEFAULT 'Kathmandu, Nepal',
    current_university TEXT NOT NULL,
    course TEXT NOT NULL,
    year_of_study TEXT DEFAULT '3rd Year',
    verified_badge BOOLEAN DEFAULT TRUE,
    avatar_url TEXT,
    languages JSONB DEFAULT '["Nepali", "English", "Hindi"]'::jsonb,
    about TEXT,
    helpful_answers_count INTEGER DEFAULT 25,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read access for mentors" ON public.mentors;
CREATE POLICY "Public read access for mentors"
    ON public.mentors FOR SELECT
    USING (true);

CREATE TABLE IF NOT EXISTS public.community_questions (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    question TEXT NOT NULL,
    asked_by TEXT NOT NULL,
    asked_date TEXT DEFAULT 'Just now',
    category TEXT DEFAULT 'Admission & Visas',
    answers JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.community_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read access for community_questions" ON public.community_questions;
CREATE POLICY "Public read access for community_questions"
    ON public.community_questions FOR SELECT
    USING (true);

CREATE POLICY "community_questions_insert_authenticated"
    ON public.community_questions FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()));

DROP POLICY IF EXISTS "Public insert/update for community_questions" ON public.community_questions;
CREATE POLICY "community_questions_update_own_or_admin"
    ON public.community_questions FOR UPDATE
    USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()))
    WITH CHECK (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));
CREATE POLICY "community_questions_delete_admin_only"
    ON public.community_questions FOR DELETE
    USING (public.is_admin_or_service_role());

-- ==============================================================================
-- TABLE 6: unimatch_submissions, scholarship_leads & feature_logs
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.unimatch_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    student_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    nationality TEXT DEFAULT 'Nepal',
    board TEXT,
    percentage_gpa TEXT,
    stream TEXT,
    budget TEXT,
    hostel_preference TEXT,
    career_aspirations TEXT,
    matched_universities JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.unimatch_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert unimatch submissions" ON public.unimatch_submissions;
CREATE POLICY "unimatch_insert_public_scoped"
    ON public.unimatch_submissions FOR INSERT
    WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public and staff can view unimatch submissions" ON public.unimatch_submissions;
CREATE POLICY "unimatch_select_own_or_admin"
    ON public.unimatch_submissions FOR SELECT
    USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

CREATE TABLE IF NOT EXISTS public.scholarship_leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL,
    email TEXT NOT NULL,
    neb_gpa TEXT,
    scholarship_name TEXT NOT NULL,
    target_course TEXT,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.scholarship_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert scholarship leads" ON public.scholarship_leads;
CREATE POLICY "scholarship_leads_insert_public_scoped"
    ON public.scholarship_leads FOR INSERT
    WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public can view scholarship leads" ON public.scholarship_leads;
CREATE POLICY "scholarship_leads_select_own_or_admin"
    ON public.scholarship_leads FOR SELECT
    USING (public.is_admin_or_service_role() OR (auth.uid() IS NOT NULL AND user_id = auth.uid()));

CREATE TABLE IF NOT EXISTS public.feature_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    feature_name TEXT NOT NULL,
    action_details TEXT,
    compared_universities JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.feature_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can insert feature logs" ON public.feature_logs;
CREATE POLICY "feature_logs_insert_public_scoped"
    ON public.feature_logs FOR INSERT
    WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_service_role());

DROP POLICY IF EXISTS "Public and staff can view feature logs" ON public.feature_logs;
CREATE POLICY "feature_logs_select_admin_only"
    ON public.feature_logs FOR SELECT
    USING (public.is_admin_or_service_role());

-- ==============================================================================
-- TABLE 7: universities & scholarships
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.universities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    state TEXT,
    country TEXT DEFAULT 'India',
    ranking TEXT,
    tuition_fee TEXT,
    scholarship_info TEXT,
    website TEXT,
    logo_url TEXT,
    courses JSONB DEFAULT '[]'::jsonb,
    highlights JSONB DEFAULT '[]'::jsonb,
    fee_structure JSONB DEFAULT '{}'::jsonb,
    rankings JSONB DEFAULT '{}'::jsonb,
    accredition TEXT DEFAULT 'NAAC A+',
    tu_equivalence_recognized BOOLEAN DEFAULT TRUE,
    nepal_student_association BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read access for universities" ON public.universities;
CREATE POLICY "Public read access for universities" 
    ON public.universities FOR SELECT 
    USING (true);

CREATE TABLE IF NOT EXISTS public.scholarships (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type_compex_iccr_saarc TEXT NOT NULL DEFAULT 'INSTITUTIONAL',
    provider TEXT NOT NULL,
    deadline DATE,
    eligibility_criteria JSONB DEFAULT '[]'::jsonb,
    grant_amount TEXT NOT NULL,
    official_portal_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read access for scholarships" ON public.scholarships;
CREATE POLICY "Public read access for scholarships" 
    ON public.scholarships FOR SELECT 
    USING (true);

-- ==============================================================================
-- ENABLE SUPABASE REALTIME FOR ONLINE ADMISSION TRACKING & CWS
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'online_admission_applications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.online_admission_applications;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'student_connect_requests'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.student_connect_requests;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

-- ==============================================================================
-- PERFORMANCE INDEXES FOR FAST PAGINATION, FILTERING & LOOKUPS
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_universities_name ON public.universities (name);
CREATE INDEX IF NOT EXISTS idx_universities_country_state ON public.universities (country, state);
CREATE INDEX IF NOT EXISTS idx_universities_ranking ON public.universities (ranking);
CREATE INDEX IF NOT EXISTS idx_universities_courses_gin ON public.universities USING GIN (courses);
CREATE INDEX IF NOT EXISTS idx_scholarships_active_deadline ON public.scholarships (is_active, deadline);
CREATE INDEX IF NOT EXISTS idx_online_admissions_tracking_id ON public.online_admission_applications (tracking_id);
CREATE INDEX IF NOT EXISTS idx_online_admissions_created_at ON public.online_admission_applications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admission_inquiries_created_at ON public.admission_inquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_connect_created_at ON public.student_connect_requests (created_at DESC);

-- ==============================================================================
-- MODULE 5: ADMIN PANEL V2 — VERIFICATION DESK, LIVE STUDIO, SETTINGS & LOGS
-- Fully idempotent migration (safe to re-run in Supabase SQL Editor)
-- ==============================================================================

-- TABLE 8: document_submissions
-- Tracks every student-submitted document with exact UTC submission & verification timestamps
CREATE TABLE IF NOT EXISTS public.document_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    student_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    university_name TEXT NOT NULL,
    course_name TEXT DEFAULT 'General Program',
    document_type TEXT NOT NULL CHECK (
        document_type IN (
            '+2 Transcript',
            'Citizenship / Passport',
            'Passport Photo',
            'NOC Document',
            'Offer Letter',
            'Other'
        )
    ),
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    storage_path TEXT,
    mime_type TEXT,
    file_size_bytes BIGINT,
    status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (
        status IN (
            'Pending Review',
            'Verified',
            'Needs Re-upload',
            'Rejected'
        )
    ),
    admin_remarks TEXT,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ,
    verified_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.document_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "document_submissions_insert_own_or_admin" ON public.document_submissions;
CREATE POLICY "document_submissions_insert_own_or_admin"
    ON public.document_submissions FOR INSERT
    WITH CHECK (
        public.is_admin_or_service_role()
        OR (auth.uid() IS NOT NULL AND (student_id IS NULL OR student_id = auth.uid()))
    );

DROP POLICY IF EXISTS "document_submissions_select_own_or_admin" ON public.document_submissions;
CREATE POLICY "document_submissions_select_own_or_admin"
    ON public.document_submissions FOR SELECT
    USING (
        public.is_admin_or_service_role()
        OR (auth.uid() IS NOT NULL AND student_id = auth.uid())
    );

DROP POLICY IF EXISTS "document_submissions_update_admin_only" ON public.document_submissions;
CREATE POLICY "document_submissions_update_admin_only"
    ON public.document_submissions FOR UPDATE
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());

DROP POLICY IF EXISTS "document_submissions_delete_admin_only" ON public.document_submissions;
CREATE POLICY "document_submissions_delete_admin_only"
    ON public.document_submissions FOR DELETE
    USING (public.is_admin_or_service_role());

-- TABLE 9: platform_notifications
-- Live site-wide banners, in-app bell items, and urgent announcements
CREATE TABLE IF NOT EXISTS public.platform_notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    action_url TEXT,
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important', 'urgent')),
    target_audience TEXT NOT NULL DEFAULT 'all' CHECK (target_audience IN ('all', 'logged_in')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_notifications_select_active" ON public.platform_notifications;
CREATE POLICY "platform_notifications_select_active"
    ON public.platform_notifications FOR SELECT
    USING (
        public.is_admin_or_service_role()
        OR (
            is_active = TRUE
            AND starts_at <= NOW()
            AND (expires_at IS NULL OR expires_at > NOW())
            AND (target_audience = 'all' OR auth.uid() IS NOT NULL)
        )
    );

DROP POLICY IF EXISTS "platform_notifications_manage_admin_only" ON public.platform_notifications;
CREATE POLICY "platform_notifications_manage_admin_only"
    ON public.platform_notifications FOR ALL
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());

-- TABLE 10: platform_stories
-- App-style visual stories managed from Notifications & Stories Studio
CREATE TABLE IF NOT EXISTS public.platform_stories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    caption TEXT,
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
    cta_label TEXT,
    cta_url TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_stories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_stories_select_active" ON public.platform_stories;
CREATE POLICY "platform_stories_select_active"
    ON public.platform_stories FOR SELECT
    USING (
        public.is_admin_or_service_role()
        OR (
            is_active = TRUE
            AND (expires_at IS NULL OR expires_at > NOW())
        )
    );

DROP POLICY IF EXISTS "platform_stories_manage_admin_only" ON public.platform_stories;
CREATE POLICY "platform_stories_manage_admin_only"
    ON public.platform_stories FOR ALL
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());

-- TABLE 11: admin_settings
-- Single-row operational settings for WhatsApp/Email alert dispatch
CREATE TABLE IF NOT EXISTS public.admin_settings (
    id TEXT PRIMARY KEY DEFAULT 'default',
    admin_whatsapp_number TEXT DEFAULT '',
    admin_email TEXT DEFAULT '',
    alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    whatsapp_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    email_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    student_email_alerts_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    whatsapp_provider TEXT NOT NULL DEFAULT 'meta' CHECK (whatsapp_provider IN ('meta', 'twilio', 'callmebot')),
    compare_featured_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
    compare_attributes JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_settings_admin_only" ON public.admin_settings;
CREATE POLICY "admin_settings_admin_only"
    ON public.admin_settings FOR ALL
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());

INSERT INTO public.admin_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- TABLE 12: notification_logs
-- Complete audit log of every WhatsApp/Email delivery attempt
CREATE TABLE IF NOT EXISTS public.notification_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID REFERENCES public.document_submissions(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
    recipient TEXT NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
    error_message TEXT,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_logs_admin_only" ON public.notification_logs;
CREATE POLICY "notification_logs_admin_only"
    ON public.notification_logs FOR ALL
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());

-- ==============================================================================
-- STORAGE BUCKETS: student-documents (private) & stories-media (public read)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'student-documents',
    'student-documents',
    FALSE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
    public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'stories-media',
    'stories-media',
    TRUE,
    26214400,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
)
ON CONFLICT (id) DO UPDATE SET
    public = TRUE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "student_documents_upload_own" ON storage.objects;
CREATE POLICY "student_documents_upload_own"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'student-documents'
        AND (
            public.is_admin_or_service_role()
            OR (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
        )
    );

DROP POLICY IF EXISTS "student_documents_select_own_or_admin" ON storage.objects;
CREATE POLICY "student_documents_select_own_or_admin"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'student-documents'
        AND (
            public.is_admin_or_service_role()
            OR (auth.uid() IS NOT NULL AND (storage.foldername(name))[1] = auth.uid()::text)
        )
    );

DROP POLICY IF EXISTS "student_documents_delete_admin_only" ON storage.objects;
CREATE POLICY "student_documents_delete_admin_only"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'student-documents' AND public.is_admin_or_service_role());

DROP POLICY IF EXISTS "stories_media_public_read" ON storage.objects;
CREATE POLICY "stories_media_public_read"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'stories-media');

DROP POLICY IF EXISTS "stories_media_admin_write" ON storage.objects;
CREATE POLICY "stories_media_admin_write"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'stories-media' AND public.is_admin_or_service_role());

DROP POLICY IF EXISTS "stories_media_admin_update" ON storage.objects;
CREATE POLICY "stories_media_admin_update"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'stories-media' AND public.is_admin_or_service_role())
    WITH CHECK (bucket_id = 'stories-media' AND public.is_admin_or_service_role());

DROP POLICY IF EXISTS "stories_media_admin_delete" ON storage.objects;
CREATE POLICY "stories_media_admin_delete"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'stories-media' AND public.is_admin_or_service_role());

-- ==============================================================================
-- REALTIME PUBLICATIONS FOR NEW ADMIN V2 TABLES
-- ==============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'document_submissions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.document_submissions;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'platform_notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_notifications;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'platform_stories'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_stories;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;

-- ==============================================================================
-- INDEXES FOR FAST PAGINATION (20 ROWS/PAGE) & FILTERING
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_document_submissions_submitted_at ON public.document_submissions (submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_submissions_status ON public.document_submissions (status);
CREATE INDEX IF NOT EXISTS idx_document_submissions_type ON public.document_submissions (document_type);
CREATE INDEX IF NOT EXISTS idx_document_submissions_student_id ON public.document_submissions (student_id);
CREATE INDEX IF NOT EXISTS idx_platform_notifications_active_window ON public.platform_notifications (is_active, starts_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_platform_notifications_created_at ON public.platform_notifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_stories_active_order ON public.platform_stories (is_active, display_order ASC, expires_at);
CREATE INDEX IF NOT EXISTS idx_notification_logs_created_at ON public.notification_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_document_id ON public.notification_logs (document_id);

-- ==============================================================================
-- TABLE 13: student_activity_logs (Lightweight Behavior & Analytics Tracking)
-- Tracks page_view, click, search, and dwell_time events for both anonymous
-- visitors (session_id) and logged-in students/leads (user_id / lead_id).
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.student_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id TEXT NOT NULL,
    user_id TEXT,
    lead_id TEXT,
    student_name TEXT,
    student_email TEXT,
    student_phone TEXT,
    event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'click', 'search', 'dwell_time')),
    page_path TEXT NOT NULL DEFAULT '/',
    entity_type TEXT,
    entity_id TEXT,
    entity_name TEXT,
    search_query TEXT,
    filters JSONB DEFAULT '{}'::jsonb,
    result_count INTEGER,
    dwell_seconds INTEGER CHECK (dwell_seconds IS NULL OR (dwell_seconds >= 0 AND dwell_seconds <= 86400)),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Required high-precision lookup & pagination indexes
CREATE INDEX IF NOT EXISTS idx_student_activity_logs_user_id ON public.student_activity_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_student_activity_logs_lead_id ON public.student_activity_logs (lead_id);
CREATE INDEX IF NOT EXISTS idx_student_activity_logs_session_id ON public.student_activity_logs (session_id);
CREATE INDEX IF NOT EXISTS idx_student_activity_logs_event_type ON public.student_activity_logs (event_type);
CREATE INDEX IF NOT EXISTS idx_student_activity_logs_created_at ON public.student_activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_activity_logs_session_created ON public.student_activity_logs (session_id, created_at DESC);

ALTER TABLE public.student_activity_logs ENABLE ROW LEVEL SECURITY;

-- Public/anonymous visitors may INSERT lightweight events (cannot read/modify/delete)
DROP POLICY IF EXISTS "student_activity_logs_insert_public" ON public.student_activity_logs;
CREATE POLICY "student_activity_logs_insert_public"
    ON public.student_activity_logs FOR INSERT
    WITH CHECK (
        char_length(session_id) BETWEEN 4 AND 128
        AND event_type IN ('page_view', 'click', 'search', 'dwell_time')
    );

-- Only authenticated Admins / Service Role may SELECT analytics logs
DROP POLICY IF EXISTS "student_activity_logs_select_admin_only" ON public.student_activity_logs;
CREATE POLICY "student_activity_logs_select_admin_only"
    ON public.student_activity_logs FOR SELECT
    USING (public.is_admin_or_service_role());

-- Only Admins / Service Role may UPDATE/DELETE logs (e.g. identity stitching or retention cleanup)
DROP POLICY IF EXISTS "student_activity_logs_update_admin_only" ON public.student_activity_logs;
CREATE POLICY "student_activity_logs_update_admin_only"
    ON public.student_activity_logs FOR UPDATE
    USING (public.is_admin_or_service_role())
    WITH CHECK (public.is_admin_or_service_role());

DROP POLICY IF EXISTS "student_activity_logs_delete_admin_only" ON public.student_activity_logs;
CREATE POLICY "student_activity_logs_delete_admin_only"
    ON public.student_activity_logs FOR DELETE
    USING (public.is_admin_or_service_role());

-- Identity Stitching Helper RPC (call via service_role / server after login or lead submission)
CREATE OR REPLACE FUNCTION public.stitch_student_activity_session(
    p_session_id TEXT,
    p_user_id TEXT DEFAULT NULL,
    p_lead_id TEXT DEFAULT NULL,
    p_student_name TEXT DEFAULT NULL,
    p_student_email TEXT DEFAULT NULL,
    p_student_phone TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    updated_count INTEGER := 0;
BEGIN
    IF p_session_id IS NULL OR char_length(trim(p_session_id)) < 4 THEN
        RETURN 0;
    END IF;

    UPDATE public.student_activity_logs
    SET
        user_id = COALESCE(user_id, NULLIF(trim(p_user_id), '')),
        lead_id = COALESCE(lead_id, NULLIF(trim(p_lead_id), '')),
        student_name = COALESCE(student_name, NULLIF(trim(p_student_name), '')),
        student_email = COALESCE(student_email, NULLIF(lower(trim(p_student_email)), '')),
        student_phone = COALESCE(student_phone, NULLIF(trim(p_student_phone), ''))
    WHERE session_id = trim(p_session_id);

    GET DIAGNOSTICS updated_count = ROW_COUNT;
    RETURN updated_count;
END;
$$;

REVOKE ALL ON FUNCTION public.stitch_student_activity_session(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stitch_student_activity_session(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- Add to Realtime publication for live Admin Analytics refresh
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'student_activity_logs'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.student_activity_logs;
    END IF;
EXCEPTION WHEN OTHERS THEN
    NULL;
END $$;
