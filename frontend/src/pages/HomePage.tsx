import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getAuthSession, logout } from '@/lib/auth';
import { HeroShowcase } from '@/components/HeroShowcase';
import { SHOWCASE_SCREENS } from '@/lib/showcaseScreens';
import {
    SmartAttendCapLogo,
    Icons8Users,
    Icons8ArrowRight,
    Icons8LogOut,
    Icons8AlertTriangle,
    Icons8Camera,
    Icons8Cpu,
    Icons8ClipboardList,
    Icons8CheckCircle,
    ShowcaseScreenIcon,
} from '@/components/ui/Icons';

export function HomePage() {
    const navigate = useNavigate();
    const { role, user } = getAuthSession();
    const [switchNotice, setSwitchNotice] = useState<string | null>(null);
    const [portalPreview, setPortalPreview] = useState<'Teacher' | 'Student'>('Teacher');
    const [portalScreenIdx, setPortalScreenIdx] = useState(0);

    const handleTeacherPortalClick = () => {
        if (role === 'student') {
            setSwitchNotice(
                'You are currently logged in as a Student. Please log out first before accessing the Teacher Portal.'
            );
            return;
        }
        if (role === 'teacher') {
            navigate('/teacher/dashboard');
            return;
        }
        navigate('/teacher-login');
    };

    const handleStudentPortalClick = () => {
        if (role === 'teacher') {
            setSwitchNotice(
                'You are currently logged in as a Teacher. Please log out first before accessing the Student Portal.'
            );
            return;
        }
        if (role === 'student') {
            navigate('/student/dashboard');
            return;
        }
        navigate('/student-login');
    };

    const handleLogout = () => {
        logout();
        setSwitchNotice(null);
        navigate('/');
    };

    const filteredPortalScreens = SHOWCASE_SCREENS.filter((s) => s.portal === portalPreview);
    const safePortalScreen =
        filteredPortalScreens[portalScreenIdx % filteredPortalScreens.length] ||
        filteredPortalScreens[0];

    const handleSwitchPortalPreview = (portal: 'Teacher' | 'Student') => {
        setPortalPreview(portal);
        setPortalScreenIdx(0);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50/70 via-white to-slate-50 text-slate-900 flex flex-col relative overflow-x-hidden">
            {/* Ambient background accents */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-40 -left-32 w-[480px] h-[480px] rounded-full bg-indigo-200/40 blur-[120px]" />
                <div className="absolute top-1/3 -right-40 w-[440px] h-[440px] rounded-full bg-purple-200/35 blur-[120px]" />
            </div>

            {/* Sticky Top Navbar */}
            <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    <a
                        href="#top"
                        className="flex items-center gap-2.5 text-slate-950 font-bold tracking-tight"
                    >
                        <span className="h-9 w-9 bg-black text-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                            <SmartAttendCapLogo className="w-5 h-5" />
                        </span>
                        <span className="text-base sm:text-lg">Smart Attend</span>
                    </a>

                    <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600">
                        <a href="#how-it-works" className="hover:text-slate-950 transition-colors">
                            How It Works
                        </a>
                        <a href="#portals" className="hover:text-slate-950 transition-colors">
                            Portals
                        </a>
                    </nav>

                    <div className="flex items-center gap-2">
                        {role && user ? (
                            <>
                                <Button
                                    size="sm"
                                    onClick={
                                        role === 'teacher'
                                            ? handleTeacherPortalClick
                                            : handleStudentPortalClick
                                    }
                                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 px-3.5"
                                >
                                    <span>Dashboard</span>
                                    <Icons8ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleLogout}
                                    className="rounded-xl border-slate-200 text-red-600 hover:text-red-700 hover:bg-red-50 text-xs font-semibold h-9 px-3"
                                >
                                    <Icons8LogOut className="w-3.5 h-3.5 sm:mr-1.5" />
                                    <span className="hidden sm:inline">Log Out</span>
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleStudentPortalClick}
                                    className="rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-950 h-9 px-3"
                                >
                                    Student
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={handleTeacherPortalClick}
                                    className="rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold h-9 px-3.5"
                                >
                                    Teacher Portal
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main id="top" className="relative z-10 flex-1">
                {/* HERO SECTION */}
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        {/* Left Column: Core Thesis & Actions */}
                        <div className="lg:col-span-5 text-left space-y-6">
                            <div className="space-y-4">
                                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08] text-slate-950 text-balance">
                                    Classroom attendance in a single photo.
                                </h1>
                                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                                    Students sign in by camera in seconds. Teachers snap or upload
                                    a classroom photo and SmartAttend identifies faces, marks
                                    present and absent rosters, and updates records live.
                                </p>
                            </div>

                            {/* ACTIVE SESSION CARD IF LOGGED IN */}
                            {role && user && (
                                <div className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <span className="text-[11px] font-bold text-indigo-600">
                                            Active {role === 'teacher' ? 'Teacher' : 'Student'} Session
                                        </span>
                                        <p className="text-sm font-semibold text-slate-900 mt-0.5">
                                            Signed in as <span className="text-indigo-700">{user.name}</span>
                                        </p>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleLogout}
                                        className="text-red-600 hover:text-red-700 hover:bg-red-50 text-xs font-semibold self-start sm:self-center"
                                    >
                                        <Icons8LogOut className="w-3.5 h-3.5 mr-1.5" />
                                        Log Out
                                    </Button>
                                </div>
                            )}

                            {/* ROLE SWITCH WARNING */}
                            {switchNotice && (
                                <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-left flex items-start gap-3 text-amber-950">
                                    <Icons8AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                                    <div className="flex-1">
                                        <p className="text-xs sm:text-sm font-medium">{switchNotice}</p>
                                        <div className="flex items-center gap-2.5 mt-3">
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={handleLogout}
                                                className="h-8 text-xs font-semibold"
                                            >
                                                Log Out &amp; Switch
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setSwitchNotice(null)}
                                                className="h-8 text-xs text-amber-900 hover:bg-amber-100"
                                            >
                                                Dismiss
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* PRIMARY PORTAL CTAS */}
                            <div className="flex flex-col sm:flex-row gap-3 pt-1">
                                <Button
                                    size="lg"
                                    className={`w-full sm:w-auto h-12 sm:h-13 px-6 rounded-2xl text-sm sm:text-base font-semibold shadow-md transition-all hover:-translate-y-0.5 cursor-pointer ${
                                        role === 'teacher'
                                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white ring-4 ring-indigo-100'
                                            : 'bg-slate-950 hover:bg-slate-800 text-white'
                                    }`}
                                    onClick={handleTeacherPortalClick}
                                >
                                    <Icons8Users className="mr-2 h-4.5 w-4.5 shrink-0" />
                                    <span>
                                        {role === 'teacher'
                                            ? 'Open Teacher Dashboard'
                                            : 'Teacher Portal'}
                                    </span>
                                    {role === 'teacher' && (
                                        <Icons8ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                                    )}
                                </Button>

                                <Button
                                    variant="outline"
                                    size="lg"
                                    className={`w-full sm:w-auto h-12 sm:h-13 px-6 rounded-2xl text-sm sm:text-base font-semibold border-2 bg-white hover:bg-slate-50 transition-all hover:-translate-y-0.5 cursor-pointer ${
                                        role === 'student'
                                            ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40 ring-4 ring-indigo-100'
                                            : 'border-slate-200 text-slate-900'
                                    }`}
                                    onClick={handleStudentPortalClick}
                                >
                                    <SmartAttendCapLogo className="mr-2 h-4.5 w-4.5 text-indigo-600 shrink-0" />
                                    <span>
                                        {role === 'student'
                                            ? 'Open Student Dashboard'
                                            : 'Student Portal'}
                                    </span>
                                    {role === 'student' && (
                                        <Icons8ArrowRight className="ml-2 h-4 w-4 shrink-0" />
                                    )}
                                </Button>
                            </div>

                            {/* FACTUAL PLATFORM CAPABILITY STRIP */}
                            <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                    <Icons8CheckCircle className="w-4 h-4 text-emerald-600" />
                                    128-d dlib face vectors
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Icons8CheckCircle className="w-4 h-4 text-emerald-600" />
                                    QR self-enrollment
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Icons8CheckCircle className="w-4 h-4 text-emerald-600" />
                                    PostgreSQL audit logs
                                </span>
                            </div>
                        </div>

                        {/* Right Column: Interactive Screenshot Showcase */}
                        <div className="lg:col-span-7">
                            <HeroShowcase />
                        </div>
                    </div>
                </section>

                {/* HOW IT WORKS: 3-STAGE BIOMETRIC PIPELINE */}
                <section
                    id="how-it-works"
                    className="border-t border-slate-200/80 bg-white/80 py-14 sm:py-20"
                >
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="max-w-2xl mb-10 sm:mb-12">
                            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                                Built for fast roll calls without manual sheets
                            </h2>
                            <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                                Every attendance session runs through a three-stage computer vision
                                pipeline connecting React, Express, PostgreSQL, and FastAPI.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
                            <div className="pt-5 border-t-2 border-indigo-600 space-y-2.5">
                                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                    <Icons8Camera className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-slate-950">
                                    1. Capture or Upload Photos
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    Students register once from their camera. Teachers capture live
                                    classroom photos or upload multiple shots from any device.
                                </p>
                            </div>

                            <div className="pt-5 border-t-2 border-slate-300 space-y-2.5">
                                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
                                    <Icons8Cpu className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-slate-950">
                                    2. Extract 128-d Face Vectors
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    Images are EXIF-oriented, detected with dlib frontal &amp;
                                    upsampled detectors, aligned by facial landmarks, and encoded into
                                    128-float descriptors.
                                </p>
                            </div>

                            <div className="pt-5 border-t-2 border-slate-300 space-y-2.5">
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                    <Icons8ClipboardList className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-slate-950">
                                    3. Match &amp; Log Roster Instantly
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    Euclidean distance matching pairs detected faces to enrolled
                                    students, saving timestamped Present and Absent records for both
                                    portals.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* PORTAL WORKFLOW EXPLORER */}
                <section id="portals" className="py-14 sm:py-20 border-t border-slate-200/80">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
                            <div className="max-w-xl">
                                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                                    Explore both portals before signing in
                                </h2>
                                <p className="text-sm text-slate-600 mt-1.5">
                                    Switch between the Teacher and Student workflows to inspect real
                                    screens from the platform.
                                </p>
                            </div>

                            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80 self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={() => handleSwitchPortalPreview('Teacher')}
                                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                        portalPreview === 'Teacher'
                                            ? 'bg-white text-slate-950 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Teacher Portal
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSwitchPortalPreview('Student')}
                                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                        portalPreview === 'Student'
                                            ? 'bg-white text-slate-950 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Student Portal
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                            {/* Screen List Selector */}
                            <div className="lg:col-span-4 space-y-2.5">
                                {filteredPortalScreens.map((screen, idx) => {
                                    const active =
                                        idx === portalScreenIdx % filteredPortalScreens.length;
                                    return (
                                        <button
                                            key={screen.id}
                                            type="button"
                                            onClick={() => setPortalScreenIdx(idx)}
                                            className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                                                active
                                                    ? 'bg-white border-indigo-600 shadow-sm'
                                                    : 'bg-white/60 border-slate-200/80 hover:bg-white hover:border-slate-300'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <span
                                                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                                        active
                                                            ? 'bg-indigo-600 text-white'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}
                                                >
                                                    <ShowcaseScreenIcon iconId={screen.iconId} className="w-4 h-4" />
                                                </span>
                                                <span className="text-sm font-bold text-slate-950">
                                                    {screen.title}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                                                {screen.summary}
                                            </p>
                                        </button>
                                    );
                                })}

                                <div className="pt-2">
                                    <Button
                                        onClick={
                                            portalPreview === 'Teacher'
                                                ? handleTeacherPortalClick
                                                : handleStudentPortalClick
                                        }
                                        className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
                                    >
                                        <span>
                                            Launch{' '}
                                            {portalPreview === 'Teacher'
                                                ? 'Teacher Portal'
                                                : 'Student Portal'}
                                        </span>
                                        <Icons8ArrowRight className="w-4 h-4 ml-2" />
                                    </Button>
                                </div>
                            </div>

                            {/* High-Clarity Portal Preview Frame */}
                            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden">
                                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-800">
                                        {safePortalScreen.title}
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                        {safePortalScreen.route}
                                    </span>
                                </div>
                                <div className="aspect-[16/10] bg-slate-50 p-2.5 sm:p-4 flex items-center justify-center">
                                    <div
                                        key={safePortalScreen.id}
                                        className="w-full h-full flex items-center justify-center animate-showcase-enter"
                                    >
                                        <img
                                            src={safePortalScreen.image}
                                            alt={safePortalScreen.title}
                                            className="w-full h-full object-contain rounded-xl border border-slate-200/80 bg-white"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* FOOTER */}
            <footer className="relative z-10 border-t border-slate-200/80 bg-white py-8">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                    <div className="flex items-center gap-2.5 text-slate-800 font-semibold">
                        <span className="h-7 w-7 bg-black text-white rounded-lg flex items-center justify-center">
                            <SmartAttendCapLogo className="w-4 h-4" />
                        </span>
                        <span>Smart Attend</span>
                    </div>
                    <p>AI Biometric Classroom Attendance Platform</p>
                </div>
            </footer>
        </div>
    );
}
