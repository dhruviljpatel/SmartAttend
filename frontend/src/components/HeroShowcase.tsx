import { useEffect, useState } from 'react';
import {
    Icons8ArrowLeft,
    Icons8ArrowRight,
    Icons8Pause,
    Icons8Play,
    ShowcaseScreenIcon,
} from '@/components/ui/Icons';
import { SHOWCASE_SCREENS } from '@/lib/showcaseScreens';

const AUTO_ADVANCE_MS = 4800;

export function HeroShowcase() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [isHovering, setIsHovering] = useState(false);

    const activeScreen = SHOWCASE_SCREENS[activeIndex];
    const nextScreen = SHOWCASE_SCREENS[(activeIndex + 1) % SHOWCASE_SCREENS.length];

    const isAutoPlaying = !isPaused && !isHovering;

    useEffect(() => {
        if (!isAutoPlaying) return;
        const timer = window.setTimeout(() => {
            setActiveIndex((prev) => (prev + 1) % SHOWCASE_SCREENS.length);
        }, AUTO_ADVANCE_MS);
        return () => window.clearTimeout(timer);
    }, [activeIndex, isAutoPlaying]);

    const handlePrev = () => {
        setIsPaused(true);
        setActiveIndex((prev) => (prev - 1 + SHOWCASE_SCREENS.length) % SHOWCASE_SCREENS.length);
    };

    const handleNext = () => {
        setIsPaused(true);
        setActiveIndex((prev) => (prev + 1) % SHOWCASE_SCREENS.length);
    };

    const handleSelect = (idx: number) => {
        setActiveIndex(idx);
    };

    return (
        <div
            className="w-full"
            onMouseEnter={() => setIsHovering(true)}
            onMouseLeave={() => setIsHovering(false)}
        >
            {/* Layered Browser Stage */}
            <div className="relative pt-2 lg:pr-5 lg:pb-4">
                {/* Subtle peeking background frame (desktop depth layer) */}
                <div
                    aria-hidden="true"
                    className="hidden lg:block absolute inset-y-4 right-0 left-8 top-6 rounded-2xl border border-indigo-200/70 bg-white/60 shadow-lg pointer-events-none overflow-hidden opacity-75"
                >
                    <div className="h-8 bg-slate-100/90 border-b border-slate-200/70 px-3 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                    </div>
                    <img
                        src={nextScreen.image}
                        alt=""
                        className="w-full h-full object-contain object-top bg-slate-50/70 opacity-40"
                    />
                </div>

                {/* Primary Foreground App Frame */}
                <div className="relative z-10 rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_60px_-20px_rgba(30,27,75,0.22)] overflow-hidden">
                    {/* Browser Chrome Bar */}
                    <div className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5 bg-slate-50 border-b border-slate-200/80">
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                        </div>

                        <div className="flex-1 max-w-xs sm:max-w-sm mx-auto px-3 py-1 rounded-lg bg-white border border-slate-200/80 text-[11px] text-slate-600 truncate text-center">
                            {activeScreen.route}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                onClick={() => setIsPaused((p) => !p)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
                                aria-label={isPaused ? 'Resume tour' : 'Pause tour'}
                            >
                                {isPaused ? (
                                    <>
                                        <Icons8Play className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Play</span>
                                    </>
                                ) : (
                                    <>
                                        <Icons8Pause className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Pause</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Active Screenshot Viewport */}
                    <div className="relative aspect-[16/10] w-full bg-slate-50 overflow-hidden">
                        <div
                            key={activeScreen.id}
                            className="w-full h-full p-2 sm:p-3 flex items-center justify-center animate-showcase-enter"
                        >
                            <img
                                src={activeScreen.image}
                                alt={activeScreen.title}
                                className="w-full h-full object-contain rounded-lg border border-slate-200/70 bg-white shadow-xs"
                            />
                        </div>
                    </div>

                    {/* Active Screen Caption Bar */}
                    <div className="px-4 py-3 bg-white border-t border-slate-100 flex items-center justify-between gap-4">
                        <div className="min-w-0 text-left">
                            <div className="flex items-center gap-2">
                                <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                        activeScreen.portal === 'Teacher'
                                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                    }`}
                                >
                                    {activeScreen.portal} Portal
                                </span>
                                <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                    {activeScreen.title}
                                </h3>
                            </div>
                            <p className="text-[11px] sm:text-xs text-slate-600 mt-1 line-clamp-2 sm:line-clamp-1">
                                {activeScreen.summary}
                            </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={handlePrev}
                                className="w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-950 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer"
                                aria-label="Previous screenshot"
                            >
                                <Icons8ArrowLeft className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={handleNext}
                                className="w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-950 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer"
                                aria-label="Next screenshot"
                            >
                                <Icons8ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Interactive 5-Screen Selector Strip */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {SHOWCASE_SCREENS.map((screen, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                        <button
                            key={screen.id}
                            type="button"
                            onClick={() => handleSelect(idx)}
                            className={`relative overflow-hidden text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                                isActive
                                    ? 'bg-white border-indigo-600 text-slate-950 shadow-sm'
                                    : 'bg-white/70 border-slate-200/80 text-slate-600 hover:bg-white hover:border-slate-300 hover:text-slate-900'
                            }`}
                        >
                            <div className="flex items-center gap-2">
                                <span
                                    className={`shrink-0 ${
                                        isActive ? 'text-indigo-600' : 'text-slate-400'
                                    }`}
                                >
                                    <ShowcaseScreenIcon iconId={screen.iconId} className="w-4 h-4" />
                                </span>
                                <span className="text-xs font-semibold truncate">{screen.label}</span>
                            </div>

                            {isActive && isAutoPlaying && (
                                <span
                                    key={`progress-${activeIndex}`}
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 animate-showcase-progress"
                                />
                            )}
                            {isActive && !isAutoPlaying && (
                                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
