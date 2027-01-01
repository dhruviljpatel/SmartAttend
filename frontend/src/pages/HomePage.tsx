import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getAuthSession, logout } from '@/lib/auth';
import { HeroShowcase } from '@/components/HeroShowcase';
import {
    SmartAttendCapLogo,
    Icons8Users,
    Icons8ArrowRight,
    Icons8LogOut,
    Icons8AlertTriangle,
    Icons8Camera,
    Icons8Cpu,
    Icons8ClipboardList,
} from '@/components/ui/Icons';

export function HomePage() {
    const navigate = useNavigate();
    const { role, user } = getAuthSession();
    const [switchNotice, setSwitchNotice] = useState<string | null>(null);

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

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 text-gray-900 flex flex-col items-center px-4 sm:px-8 pt-16 sm:pt-24 pb-16 relative overflow-hidden">
            {/* Background decorative elements */}
            <div className="pointer-events-none absolute -top-[10%] -left-[10%] w-[45%] h-[45%] rounded-full bg-indigo-200/50 blur-[120px]" />
            <div className="pointer-events-none absolute top-[15%] -right-[10%] w-[45%] h-[45%] rounded-full bg-purple-200/50 blur-[120px]" />

            {/* ORIGINAL CENTERED HERO */}
            <section className="relative z-10 flex flex-col items-center text-center max-w-3xl w-full">
                <div className="mb-6 flex items-center justify-center h-16 w-16 sm:h-20 sm:w-20 bg-black text-white rounded-2xl shadow-xl hover:scale-105 transition-transform duration-300">
                    <SmartAttendCapLogo className="w-8 h-8 sm:w-10 sm:h-10" />
                </div>
                <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold tracking-tight mb-3 sm:mb-4 text-gray-900">
                    Smart Attend
                </h1>
                <p className="text-base sm:text-xl md:text-2xl text-gray-500 mb-6 sm:mb-8 max-w-2xl font-light px-2">
                    Streamlining attendance management for modern educational institutions.
                </p>

                {/* ACTIVE SESSION BADGE IF LOGGED IN */}
                {role && user && (
                    <div className="mb-8 p-4 bg-white/90 backdrop-blur-md rounded-2xl shadow-lg border border-gray-200/80 flex flex-col sm:flex-row items-center justify-between gap-4 w-full max-w-md animate-in fade-in duration-300">
                        <div className="text-left">
                            <span className="text-xs uppercase font-bold tracking-wider text-indigo-600">
                                Active Session
                            </span>
                            <p className="text-sm font-semibold text-gray-900">
                                Logged in as {role === 'teacher' ? 'Teacher' : 'Student'}:{' '}
                                <span className="text-indigo-700">{user.name}</span>
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleLogout}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 text-xs font-semibold"
                        >
                            <Icons8LogOut className="w-3.5 h-3.5 mr-1" />
                            Log Out
                        </Button>
                    </div>
                )}

                {/* ROLE SWITCH NOTICE */}
                {switchNotice && (
                    <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-left max-w-md w-full flex items-start gap-3 text-amber-900 animate-in fade-in duration-200">
                        <Icons8AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <p className="text-xs sm:text-sm font-medium">{switchNotice}</p>
                            <div className="flex items-center gap-3 mt-3">
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={handleLogout}
                                    className="h-8 text-xs font-medium"
                                >
                                    Log Out &amp; Switch
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setSwitchNotice(null)}
                                    className="h-8 text-xs text-amber-800"
                                >
                                    Dismiss
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* PORTAL ACTIONS */}
                <div className="flex gap-3 sm:gap-4 md:gap-6 flex-col sm:flex-row w-full max-w-md md:max-w-xl justify-center px-2">
                    <Button
                        size="lg"
                        className={`w-full sm:w-auto text-base sm:text-lg h-12 sm:h-14 px-6 sm:px-8 rounded-2xl sm:rounded-full shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 cursor-pointer ${
                            role === 'teacher'
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white ring-4 ring-indigo-200'
                                : ''
                        }`}
                        onClick={handleTeacherPortalClick}
                    >
                        <Icons8Users className="mr-2 h-5 w-5 shrink-0" />
                        <span>
                            {role === 'teacher' ? 'Open Teacher Dashboard' : 'Teacher Portal'}
                        </span>
                        {role === 'teacher' && <Icons8ArrowRight className="ml-2 h-5 w-5 shrink-0" />}
                    </Button>
                    <Button
                        variant="outline"
                        size="lg"
                        className={`w-full sm:w-auto text-base sm:text-lg h-12 sm:h-14 px-6 sm:px-8 rounded-2xl sm:rounded-full border-2 hover:bg-gray-50 transition-all hover:-translate-y-1 bg-white/60 backdrop-blur-sm cursor-pointer ${
                            role === 'student'
                                ? 'border-blue-500 bg-blue-50/50 ring-4 ring-blue-100'
                                : ''
                        }`}
                        onClick={handleStudentPortalClick}
                    >
                        <SmartAttendCapLogo className="mr-2 h-5 w-5 text-gray-700 shrink-0" />
                        <span>
                            {role === 'student' ? 'Open Student Dashboard' : 'Student Portal'}
                        </span>
                        {role === 'student' && <Icons8ArrowRight className="ml-2 h-5 w-5 shrink-0" />}
                    </Button>
                </div>
            </section>

            {/* ANIMATED SCREENSHOT SHOWCASE */}
            <section className="relative z-10 w-full max-w-4xl mt-14 sm:mt-16">
                <HeroShowcase />
            </section>

            {/* COMPACT HOW IT WORKS */}
            <section className="relative z-10 w-full max-w-4xl mt-16 sm:mt-20">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 text-center mb-8">
                    How It Works
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="bg-white/85 backdrop-blur-sm rounded-2xl border border-gray-200/80 p-5 shadow-xs space-y-2.5">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <Icons8Camera className="w-5 h-5" />
                        </div>
                        <h3 className="text-sm font-bold text-gray-900">1. Capture or Upload</h3>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            Students sign in via camera; teachers snap or upload classroom photos.
                        </p>
                    </div>

                    <div className="bg-white/85 backdrop-blur-sm rounded-2xl border border-gray-200/80 p-5 shadow-xs space-y-2.5">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                            <Icons8Cpu className="w-5 h-5" />
                        </div>
                        <h3 className="text-sm font-bold text-gray-900">2. 128-d Face Vector</h3>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            dlib detects faces, aligns landmarks, and extracts unique 128-d embeddings.
                        </p>
                    </div>

                    <div className="bg-white/85 backdrop-blur-sm rounded-2xl border border-gray-200/80 p-5 shadow-xs space-y-2.5">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Icons8ClipboardList className="w-5 h-5" />
                        </div>
                        <h3 className="text-sm font-bold text-gray-900">3. Instant Roster Log</h3>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            Matches enrolled students and logs Present and Absent records in real time.
                        </p>
                    </div>
                </div>
            </section>

            {/* PORTAL SIGN-IN CARDS */}
            <section className="relative z-10 w-full max-w-4xl mt-12 sm:mt-14">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-gray-200/80 p-6 shadow-sm flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2.5 text-gray-900 font-bold text-base">
                                <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                    <Icons8Users className="w-4 h-4" />
                                </span>
                                <span>For Teachers</span>
                            </div>
                            <p className="text-xs text-gray-600 leading-relaxed">
                                Create subjects, share enrollment QR codes, and run classroom face scans.
                            </p>
                        </div>
                        <Button
                            onClick={handleTeacherPortalClick}
                            className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                        >
                            <span>
                                {role === 'teacher' ? 'Open Teacher Dashboard' : 'Teacher Sign In'}
                            </span>
                            <Icons8ArrowRight className="w-4 h-4 ml-1.5" />
                        </Button>
                    </div>

                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl border border-gray-200/80 p-6 shadow-sm flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2.5 text-gray-900 font-bold text-base">
                                <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                    <SmartAttendCapLogo className="w-4 h-4" />
                                </span>
                                <span>For Students</span>
                            </div>
                            <p className="text-xs text-gray-600 leading-relaxed">
                                Sign in with your face, join courses via QR or code, and track attendance.
                            </p>
                        </div>
                        <Button
                            variant="outline"
                            onClick={handleStudentPortalClick}
                            className="w-full h-10 rounded-xl border-gray-200 hover:bg-gray-50 text-gray-900 text-xs font-semibold cursor-pointer"
                        >
                            <span>
                                {role === 'student' ? 'Open Student Dashboard' : 'Student Face Login'}
                            </span>
                            <Icons8ArrowRight className="w-4 h-4 ml-1.5" />
                        </Button>
                    </div>
                </div>
            </section>

            {/* MINIMAL FOOTER */}
            <footer className="relative z-10 w-full max-w-4xl mt-14 pt-6 border-t border-gray-200/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-400">
                <span className="font-semibold text-gray-600">Smart Attend</span>
                <span>AI Biometric Classroom Attendance</span>
            </footer>
        </div>
    );
}
