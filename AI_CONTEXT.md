# UniKhoj — Token-Optimized Architecture & Codebase Index (`AI_CONTEXT.md`)

## 1. Tech Stack & Core Config
- **Frontend**: React 19 + TypeScript + Vite SPA, Lucide React icons, Tailwind CSS v4 (`@import "tailwindcss";` in `/src/index.css`).
- **Backend (`Full-Stack Express + Vite`)**: `/server.ts` (Port `3000`) mounts REST endpoints (`/api/auth/*`, `/api/leads`, `/api/applications`, `/api/unimatch`, `/api/career-chat`) and Vite middleware in dev.
- **Auth & OTP Flow**:
  - **Supabase Client**: `/src/services/supabaseClient.ts` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
  - **Auth & OTP Service**: `/src/services/supabaseService.ts` (`authService`, lines 264–860) + `/server.ts` (`/api/auth/send-otp`, `/api/auth/verify-otp`, `/api/auth/register-student`, `/api/auth/signin-student`).
  - **Instant 6-Digit Email OTP Delivery**: `/server.ts` (`dispatchInstantOtpEmail`, lines 180–340) uses direct SendGrid REST API (`@sendgrid/mail` / HTTP) or pooled Nodemailer (`pool: true`) with verified custom domain sender (`DEFAULT_VERIFIED_FROM_EMAIL`, never `@gmail.com` as `from`) and non-blocking dispatch.
  - **Password & OTP Validation Logic**: `/src/utils/authValidation.ts` (`validatePasswordStrength`, `parseOtpDigitsArray`, `applyOtpDigitInput`, `validateOtpDigitsRealtime`).
- **Supabase Database Tables**:
  - `public.students` / `public.users_profile` (student accounts & academic profiles)
  - `public.admission_inquiries` & `public.online_admission_applications` (university applications, 6-item document URLs, tracking IDs `US-XXXXXX`)
  - `public.unimatch_submissions` (UniMatch wizard profiles & top 5 ranked university matches)
  - `public.student_leads` (counseling leads & career advice dispatches)
  - `public.universities_catalog` & `public.scholarships_catalog` (CMS-synced catalog overrides)
  - `public.student_connect_questions` & `public.feature_activity_logs`
- **Business & Helpline Config**: `/src/config/business.ts` (`BUSINESS_CONFIG`, Birgunj Head Office `+977 9805007407`, `contact@unikhoj.com`).

---

## 2. File & Component Map

### A. Navigation, Routing & Layout Wrappers
- **Global App Shell & Tab Router**: `/src/App.tsx`
  - `UniKhojApp` (lines 96–617): Manages cached primary tabs (`visitedTabs`: `home`, `universities`, `compare`, `dashboard`, `admission`) + lazy secondary tabs (`scholarships`, `unimatch`, `connect`, `about`, `admin`, `not-found`).
- **Top Navbar**: `/src/components/Navbar.tsx`
  - Desktop nav & `About` tab button (`data-testid="navbar-about-btn"`, lines 128–186); mobile slide-down drawer (lines 285–370).
- **Mobile Bottom Navigation**: `/src/components/MobileBottomNav.tsx`
  - 5-tab floating bottom bar (`Home`, `Universities`, `UniMatch`, `Track` with live `userApplications.length` badge, `Account`).
- **Footer**: `/src/components/Footer.tsx` (Rendered on `activeTab === 'home'`; links `About UniKhoj & Student Support` to `handleNav('about')` at line 336).
- **Standard Desktop Container Alignment**: `max-w-7xl mx-auto px-3 sm:px-6 lg:px-8` (or `max-w-5xl lg:max-w-7xl mx-auto px-3 sm:px-6 lg:px-8` on `UniMatchWizard` and `AboutView`).

### B. Home / Hero Section & Featured University Discovery
- **Home View Container**: `/src/components/HomeView.tsx` (lines 1–190) — Composes stories bar, hero carousel, quick actions, featured universities, and CWS preview.
- **Hero Carousel & Search**: `/src/components/FlipkartHeroCarousel.tsx` (line 169) & `/src/components/CompactSearchBar.tsx` (line 54).
- **Quick Action Cards**: `/src/components/FindYourPerfectUniversity.tsx` (lines 1–180) & `/src/components/HomepageQuickActions.tsx`.
- **Featured University Discovery Carousel**: `/src/components/UniversityDiscoveryCarousel.tsx` (lines 1–280; auto-scroll toggle, `Details`, `Compare`, `Save`, `Apply Now` triggers `openAdmissionInquiry`).
- **Additional Home Sections**: `/src/components/HomeSections.tsx`.

### C. UniMatch Smart Eligibility Engine
- **Main Wizard Component**: `/src/components/UniMatchWizard.tsx`
  - **Outer Wrapper**: Line 425 (`data-testid="unimatch-main-wrapper"`, `max-w-5xl lg:max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 w-full`). Compact header banner (lines 430–466) has `Back` button only (no `X` close button).
  - **Step 1 (Academic Profile & Bounded Qualification Dropdown)**: Lines 515–790 — Custom bounded non-clipping Qualification dropdown (`data-testid="unimatch-qualification-select"` & `unimatch-qualification-menu`, `whitespace-normal break-words`), Percentage vs NEB GPA converter, and bounded Entrance Pathway dropdown.
  - **Step 2 (Target Program & Council Guardrails)**: Lines 793–896 — Synchronously computed & keyed program grid (`key={profile.currentQualification}`, `eligiblePrograms`) + Nepal Council & MoEST NOC Guardrail banner.
  - **Step 3 (Budget, Review & Dedicated Full-View 6.6s AI Loading Screen)**: Lines 898–1165 — When `isGeneratingMatches` is true, immediately hides the Step 3 form and renders a centered full-view AI loading screen (`data-testid="unimatch-ai-processing-panel"`, circular spinner, percentage progress bar, and 3 step-by-step AI status messages) before transitioning directly to Step 4.
  - **Step 4 (Matched Universities & Counseling OTP)**: Lines 1168–1700 — Ranked university cards (`matchedResults`, `stretchResults`), Raxaul transit routes, and 1-on-1 counselor verification.
- **Matching & Qualification Rules**: `/src/utils/matching.ts` & `/src/utils/nepaliKnowledgeBase.ts`.

### D. Core Feature Views (Universities, Scholarships, Compare, CWS, Track/Admission)
- **Explore Universities**: `/src/components/UniversityDirectory.tsx` (lines 1–741) & `/src/components/UniversityDetailModal.tsx` (lines 1–1200).
- **Explore Scholarships**: `/src/components/ScholarshipDirectory.tsx` (lines 1–520).
- **Compare Universities**: `/src/components/UniversityCompareView.tsx` (lines 1–680; side-by-side matrix + quick admission modal).
- **Connect with Students (CWS)**: `/src/components/ConnectWithStudents.tsx` (lines 1–900; compact top header banner `data-testid="cws-compact-header-banner"` matching UniMatch banner height/padding at lines 314–349, verified Nepali senior mentors & Q&A forum).
- **Admission Assistance & Live Tracker (`Track`)**: `/src/components/AdmissionAssistanceView.tsx`
  - **Custom Bounded Dropdowns**: `Select University` (`select-university-dropdown-btn`, lines 408–490) & `Select Program / Degree` (`select-program-dropdown-btn`, lines 493–554) bounded by `w-full max-w-full left-0 right-0`.
  - **6-Item Document Checklist & Instant Preview**: Lines 655–805 (`doc-see` Required, `doc-12-trans` Required, `doc-cit` Required, `doc-photo` Optional, `doc-cc` `'Character Certificate (CC)'` Optional, `doc-migr` Optional) + `previewingDoc` modal (`data-testid="document-preview-modal"`, lines 1480–1575).
  - **Live Application Tracker (`viewMode === 'tracking'`)**: Lines 835–1475 (`userApplications` real-time 5-stage progress cards).
- **Quick Admission Inquiry Modal**: `/src/components/AdmissionInquiryModal.tsx` (lines 1–443; `max-h-full overflow-y-auto overflow-x-hidden`).

### E. About View & Student Account / Auth Modals
- **Full-Page About View (`/about`, `activeTab === 'about'`)**: `/src/components/LegalModals.tsx` (`AboutView`, lines 23–270; full-width `lg:max-w-7xl` layout with Mission, 100% Verified Data Promise, and Dedicated Student Support Desks). Other legal modals (`contact`, `privacy`, `terms`, `disclaimer`, `doc-policy`) remain in `LegalModal` (lines 274–490).
- **Auth Modal (Sign In, 2-Step Sign Up, 6-Digit Email OTP)**: `/src/components/AuthModal.tsx`
  - Password regex checklist (`validatePasswordStrength`, lines 90–130), 6-digit OTP inputs with digit-only validation, auto-focus next, and container `handlePaste` (`handleOtpPaste`, lines 315–360, UI lines 660–760).
- **Student Dashboard & Profile (`My Applications`)**: `/src/components/UserDashboard.tsx` (lines 1–980; displays `userApplications` count & cards, profile editor, and OTP verification).
- **Admin CMS & CRM**: `/src/components/AdminDashboard.tsx` & `/src/components/admin/AdminShell.tsx`.

---

## 3. State & Data Rules
- **Global Context**: `/src/context/UniKhojContext.tsx` (`UniKhojProvider`, `NavigationTab` union at line 66, URL sync `pathToTab`/`tabToPath` at lines 303–325).
- **Qualification-to-Program Filtering**: `/src/utils/matching.ts` (`getEligibleProgramsForQualification`, `isClass10SeeQualification`) strictly filters Step 2 degrees based on Step 1 qualification (e.g., SEE/Class 10 -> Diploma programs only; +2 Science PCM/PCB -> Engineering/Medical/IT/Management; Bachelor -> Master's PG programs).
- **University & Scholarship Data**: Seeded from `/src/data/mockData.ts` (`INITIAL_UNIVERSITIES`, `INITIAL_SCHOLARSHIPS`), merged with Supabase catalog & local CMS overrides in `UniKhojContext.tsx`, and sorted globally by NIRF ranking (`sortUniversitiesByNirfRanking`).
- **Application Tracking Synchronization (Zero Mock Data)**:
  - `/src/utils/applicationTrackingSync.ts` (`getUserTrackedApplications`, `doesInquiryBelongToUser`, `isLegacyMockInquiry`, `createStandardApplicationDocuments`, `validateRequiredApplicationDocuments`).
  - `INITIAL_USER.inquiries` in `/src/data/mockData.ts` is `[]`. Hardcoded dummy cards (`Rohan Thapa`, `Aarav Subedi`, legacy IDs) are strictly filtered out.
  - When a user has 0 applications, `userApplications` is `[]` (all `Track` and `My Applications` badges show `0`). Submitting an application from any modal or form calls `submitInquiry` and updates `userApplications` in real time.

---

## 4. AI Execution Rules
1. **Read First**: Always read `/AI_CONTEXT.md` first before running `grep` or scanning multiple files across the repository.
2. **Surgical Edits Only**: Only modify the exact component, function, or section requested by the user. Never rewrite or refactor unrelated working code, styles, or flows.
3. **Preserve Mobile Responsiveness**: Keep existing mobile/tablet classes (`px-3`, `sm:*`, `md:*`) completely intact whenever adjusting desktop (`lg:*`, `xl:*`) container widths or grid layouts.
4. **Verify Before Finishing**: Run unit tests (`npx --yes tsx --test src/utils/*.test.ts`) when touching business logic, and co-execute `compile_applet` + `lint_applet` on the final check.
