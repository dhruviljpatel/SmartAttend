import { type ReactNode, useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
    SmartAttendCapLogo,
    Icons8ServerStack,
    Icons8FaceScan,
    Icons8ShieldCheck,
    Icons8CheckCircle,
    Icons8Refresh,
    Icons8AlertCircle,
} from '@/components/ui/Icons';

type StepStatus = 'pending' | 'active' | 'done' | 'error';

interface HealthPayload {
    status?: string;
    message?: string;
    mlUrl?: string;
    mlService?: {
        url?: string;
        reachable?: boolean;
        statusCode?: number;
        latencyMs?: number;
        modelsLoaded?: boolean;
        error?: string;
        details?: string;
        data?: {
            status?: string;
            models_loaded?: boolean;
        } | null;
    };
}

interface WakeupError {
    title: string;
    message: string;
    isRateLimited?: boolean;
}

interface ServerWakeupGateProps {
    children: ReactNode;
}

const RETRY_WAIT_MS = 60000;
const FETCH_TIMEOUT_MS = 75000;
const MAX_BACKEND_ATTEMPTS = 3;
const MAX_MODEL_POLL_ATTEMPTS = 12;
const MODEL_PRELOAD_POLL_MS = 5000;

class WakeupHttpError extends Error {
    status: number;
    constructor(status: number) {
        super(`HTTP ${status}`);
        this.status = status;
    }
}

/**
 * Sends a CORS "simple" GET request (no Content-Type or Authorization headers)
 * so the browser skips the OPTIONS preflight that Render/Cloudflare often blocks
 * while a free-tier container is sleeping.
 */
async function fetchHealthSimple(
    url: string,
    parentSignal: AbortSignal,
    timeoutMs: number
): Promise<HealthPayload> {
    const controller = new AbortController();
    let timedOut = false;
    const onParentAbort = () => controller.abort();
    parentSignal.addEventListener('abort', onParentAbort, { once: true });

    const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);
    try {
        const res = await fetch(url, {
            method: 'GET',
            signal: controller.signal,
        });
        if (!res.ok) {
            throw new WakeupHttpError(res.status);
        }
        return (await res.json()) as HealthPayload;
    } catch (err: any) {
        if (timedOut && err?.name === 'AbortError') {
            throw new Error('Request timed out');
        }
        throw err;
    } finally {
        window.clearTimeout(timeoutId);
        parentSignal.removeEventListener('abort', onParentAbort);
    }
}

export function ServerWakeupGate({ children }: ServerWakeupGateProps) {
    const [isReady, setIsReady] = useState(false);
    const [retryCycle, setRetryCycle] = useState(0);
    const [mlWakeTrigger, setMlWakeTrigger] = useState(0);
    const [awaitingMlClick, setAwaitingMlClick] = useState(false);

    const [backendStatus, setBackendStatus] = useState<StepStatus>('active');
    const [mlStatus, setMlStatus] = useState<StepStatus>('pending');
    const [modelsStatus, setModelsStatus] = useState<StepStatus>('pending');

    const [statusHeadline, setStatusHeadline] = useState('Waking up cloud services...');
    const [statusDetail, setStatusDetail] = useState(
        'Starting backend API & database connection on Render'
    );
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
    const [showQuickWakeLink, setShowQuickWakeLink] = useState(false);
    const [mlWakeUrl, setMlWakeUrl] = useState<string | null>(null);
    const [mlStepDetail, setMlStepDetail] = useState('FastAPI Recognition Service');
    const [errorInfo, setErrorInfo] = useState<WakeupError | null>(null);

    // Live elapsed clock + retry cooldown countdown while actively waking
    useEffect(() => {
        if (isReady || errorInfo || awaitingMlClick) return;
        const interval = window.setInterval(() => {
            setElapsedSeconds((prev) => prev + 1);
            setRetryCountdown((prev) => (prev !== null && prev > 1 ? prev - 1 : null));
        }, 1000);
        return () => window.clearInterval(interval);
    }, [isReady, errorInfo, awaitingMlClick, retryCycle, mlWakeTrigger]);

    // Stage 1: Wake backend only on initial mount (never auto-calls ML)
    useEffect(() => {
        if (isReady) return;

        let cancelled = false;
        let timerId: number | undefined;
        let activeController: AbortController | null = null;
        let backendAttempts = 0;

        const scheduleBackendRetry = (delayMs: number) => {
            if (cancelled) return;
            setRetryCountdown(delayMs >= 10000 ? Math.ceil(delayMs / 1000) : null);
            timerId = window.setTimeout(() => {
                setRetryCountdown(null);
                wakeBackend();
            }, delayMs);
        };

        const wakeBackend = async () => {
            if (cancelled) return;

            setRetryCountdown(null);
            activeController = new AbortController();
            const startedAt = Date.now();

            try {
                const backendData = await fetchHealthSimple(
                    `${API_BASE_URL}/health?skipMl=1`,
                    activeController.signal,
                    FETCH_TIMEOUT_MS
                );

                if (cancelled) return;

                if (backendData?.status === 'ok') {
                    if (backendData.mlUrl) {
                        setMlWakeUrl(backendData.mlUrl);
                    }
                    setBackendStatus('done');
                    setMlStatus('pending');
                    setModelsStatus('pending');
                    setAwaitingMlClick(true);
                    setMlStepDetail('Waiting for you to wake service');
                    setStatusHeadline('Backend ready');
                    setStatusDetail(
                        'Click the button below to wake the AI face recognition service on demand.'
                    );
                }
            } catch (err: any) {
                if (cancelled || err?.name === 'AbortError') {
                    return;
                }

                const httpStatus = err instanceof WakeupHttpError ? err.status : undefined;
                if (httpStatus === 429) {
                    setBackendStatus('error');
                    setErrorInfo({
                        isRateLimited: true,
                        title: 'Wake-up Temporarily Rate Limited',
                        message:
                            'Render paused rapid wake-up requests (HTTP 429). Please wait 60 seconds, then click Retry.',
                    });
                    return;
                }

                const failedFastMs = Date.now() - startedAt;
                backendAttempts += 1;

                if (failedFastMs < 4000) {
                    setShowQuickWakeLink(true);
                }

                const maxAttemptsForCondition = failedFastMs < 4000 ? 2 : MAX_BACKEND_ATTEMPTS;
                setBackendStatus('active');
                setMlStatus('pending');
                setModelsStatus('pending');
                setStatusHeadline('Waking up cloud services...');
                setStatusDetail(
                    failedFastMs < 4000
                        ? `Initial wakeup check was blocked or dropped (${backendAttempts}/${maxAttemptsForCondition}). Waiting 60s before one automatic re-check—or open the wake page below now.`
                        : `Wake-up signal sent (${backendAttempts}/${MAX_BACKEND_ATTEMPTS}). Waiting 60s for Render container to boot cleanly.`
                );

                if (backendAttempts >= maxAttemptsForCondition) {
                    setBackendStatus('error');
                    setErrorInfo({
                        isRateLimited: failedFastMs < 4000,
                        title:
                            failedFastMs < 4000
                                ? 'Cloudflare / Render Blocked Auto-Wake'
                                : 'Could Not Auto-Wake Backend',
                        message:
                            'Render/Cloudflare blocked background wake-up checks while the server was asleep. Open the backend wake page in a new tab, then click Retry Connection.',
                    });
                    return;
                }

                scheduleBackendRetry(RETRY_WAIT_MS);
            }
        };

        // Short 50ms debounce prevents React StrictMode dev double-mount from firing two wakeups
        timerId = window.setTimeout(wakeBackend, 50);

        return () => {
            cancelled = true;
            if (timerId !== undefined) window.clearTimeout(timerId);
            if (activeController) activeController.abort();
        };
    }, [isReady, retryCycle]);

    // Stage 2: Wake ML service ONLY when explicitly triggered by user click
    useEffect(() => {
        if (isReady || mlWakeTrigger === 0) return;

        let cancelled = false;
        let timerId: number | undefined;
        let activeController: AbortController | null = null;
        let modelPollAttempts = 0;

        const wakeMl = async () => {
            if (cancelled) return;

            activeController = new AbortController();

            try {
                const data = await fetchHealthSimple(
                    `${API_BASE_URL}/health/ml`,
                    activeController.signal,
                    FETCH_TIMEOUT_MS
                );

                if (cancelled) return;

                if (data?.mlService?.url) {
                    setMlWakeUrl(data.mlService.url);
                }

                if (data?.mlService?.reachable) {
                    const latencyLabel =
                        typeof data.mlService.latencyMs === 'number'
                            ? ` • ${(data.mlService.latencyMs / 1000).toFixed(1)}s`
                            : '';
                    setMlStatus('done');
                    setMlStepDetail(
                        `Online (HTTP ${data.mlService.statusCode ?? 200}${latencyLabel})`
                    );

                    const modelsLoaded =
                        data.mlService.modelsLoaded ?? data.mlService.data?.models_loaded;
                    if (modelsLoaded === false) {
                        modelPollAttempts += 1;
                        if (modelPollAttempts >= MAX_MODEL_POLL_ATTEMPTS) {
                            setModelsStatus('error');
                            setErrorInfo({
                                title: 'Biometric Models Taking Too Long',
                                message:
                                    'The ML service is online, but facial recognition models are still loading. Click Retry Connection to check again.',
                            });
                            return;
                        }
                        setModelsStatus('active');
                        setStatusHeadline('Loading biometric models...');
                        setStatusDetail(
                            'ML container is online. Preparing facial recognition weights in memory.'
                        );
                        timerId = window.setTimeout(wakeMl, MODEL_PRELOAD_POLL_MS);
                        return;
                    }

                    setModelsStatus('done');
                    setStatusHeadline('All systems online');
                    setStatusDetail('Launching SmartAttend portal...');
                    timerId = window.setTimeout(() => {
                        if (!cancelled) setIsReady(true);
                    }, 450);
                    return;
                }

                // Do NOT auto-retry unreachable / 429 ML requests; let the user decide when to retry
                const mlHttp = data?.mlService?.statusCode;
                const mlErr = data?.mlService?.error || (mlHttp ? `HTTP ${mlHttp}` : 'Unavailable');
                setMlStatus('error');
                setMlStepDetail(mlErr);
                setErrorInfo({
                    isRateLimited: mlHttp === 429,
                    title:
                        mlHttp === 429
                            ? 'AI Engine Temporarily Rate Limited'
                            : 'AI Face Engine Unavailable',
                    message:
                        mlHttp === 429
                            ? 'Render paused wake-up calls to the ML service (HTTP 429). Open the ML wake page or wait ~60s, then click Retry.'
                            : `Backend could not wake the ML service (${mlErr}). Open the ML wake page or click Retry.`,
                });
            } catch (err: any) {
                if (cancelled || err?.name === 'AbortError') {
                    return;
                }
                setMlStatus('error');
                setMlStepDetail('Request failed');
                setErrorInfo({
                    title: 'Could Not Check AI Engine',
                    message:
                        'The request to /api/health/ml failed or timed out. Click Retry to try waking the ML service again.',
                });
            }
        };

        wakeMl();

        return () => {
            cancelled = true;
            if (timerId !== undefined) window.clearTimeout(timerId);
            if (activeController) activeController.abort();
        };
    }, [isReady, mlWakeTrigger]);

    const handleWakeMl = () => {
        setErrorInfo(null);
        setAwaitingMlClick(false);
        setMlStatus('active');
        setModelsStatus('pending');
        setElapsedSeconds(0);
        setRetryCountdown(null);
        setMlStepDetail('Calling /api/health/ml to wake container...');
        setStatusHeadline('Waking AI face engine...');
        setStatusDetail(
            'Sending one request to wake the ML service container (may take up to 60s on cold start).'
        );
        setMlWakeTrigger((c) => c + 1);
    };

    const handleRetry = () => {
        if (backendStatus === 'done') {
            handleWakeMl();
            return;
        }
        setErrorInfo(null);
        setAwaitingMlClick(false);
        setBackendStatus('active');
        setMlStatus('pending');
        setModelsStatus('pending');
        setStatusHeadline('Reconnecting to cloud services...');
        setStatusDetail('Pinging backend health endpoint');
        setElapsedSeconds(0);
        setRetryCountdown(null);
        setShowQuickWakeLink(false);
        setMlStepDetail('FastAPI Recognition Service');
        setRetryCycle((c) => c + 1);
    };

    if (isReady) {
        return <>{children}</>;
    }

    const progressPercent =
        modelsStatus === 'done'
            ? 100
            : mlStatus === 'done'
            ? 82
            : backendStatus === 'done'
            ? 52
            : 24;

    const formatElapsed = (sec: number) => {
        const mins = Math.floor(sec / 60);
        const rem = sec % 60;
        return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 text-gray-900 flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
            {/* Matching ambient background orbs */}
            <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-indigo-200/50 blur-[120px] pointer-events-none" />
            <div className="absolute top-[25%] -right-[10%] w-[50%] h-[50%] rounded-full bg-purple-200/50 blur-[120px] pointer-events-none" />

            <div className="relative z-10 w-full max-w-md flex flex-col items-center">
                {/* Brand Header */}
                <div className="mb-5 flex items-center gap-3">
                    <div className="h-12 w-12 bg-black text-white rounded-2xl shadow-lg flex items-center justify-center">
                        <SmartAttendCapLogo className="w-6 h-6" />
                    </div>
                    <div className="text-left">
                        <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">
                            Smart Attend
                        </h1>
                        <p className="text-xs text-gray-500">AI Biometric Attendance Platform</p>
                    </div>
                </div>

                {/* Render-style Wake Card */}
                <div className="w-full bg-white/90 backdrop-blur-md rounded-3xl shadow-xl border border-gray-200/80 p-6 sm:p-7 space-y-5">
                    {/* Top Status Pill + Timer */}
                    <div className="flex items-center justify-between gap-2">
                        {errorInfo ? (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                                <span className="w-2 h-2 rounded-full bg-red-500" />
                                Connection Paused
                            </span>
                        ) : modelsStatus === 'done' ? (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Ready
                            </span>
                        ) : awaitingMlClick ? (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Backend Online
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600" />
                                </span>
                                Waking Services
                            </span>
                        )}

                        <span className="text-xs font-semibold text-gray-500 tabular-nums">
                            {formatElapsed(elapsedSeconds)}
                        </span>
                    </div>

                    {/* Headline & Progress Bar */}
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            {errorInfo ? errorInfo.title : statusHeadline}
                        </h2>
                        <p className="text-xs sm:text-sm text-gray-500 mt-1 leading-relaxed">
                            {errorInfo ? errorInfo.message : statusDetail}
                            {!errorInfo && retryCountdown !== null && (
                                <span className="block mt-1 font-semibold text-indigo-600 tabular-nums">
                                    Next check in {retryCountdown}s...
                                </span>
                            )}
                        </p>

                        {!errorInfo && (
                            <div className="mt-4 h-2 w-full bg-gray-100 rounded-full overflow-hidden border border-gray-200/70">
                                <div
                                    className={`h-full rounded-full transition-all duration-700 ease-out ${
                                        modelsStatus === 'done'
                                            ? 'bg-emerald-500'
                                            : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 animate-pulse'
                                    }`}
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>
                        )}
                    </div>

                    {/* 3-Step Boot Checklist */}
                    <div className="space-y-2.5 pt-1">
                        <ServiceStepRow
                            icon={<Icons8ServerStack className="w-4 h-4" />}
                            title="Backend API & Database"
                            subtitle="Express + Supabase PostgreSQL"
                            status={backendStatus}
                        />
                        <ServiceStepRow
                            icon={<Icons8FaceScan className="w-4 h-4" />}
                            title="AI Face Engine"
                            subtitle={mlStepDetail}
                            status={mlStatus}
                        />
                        <ServiceStepRow
                            icon={<Icons8ShieldCheck className="w-4 h-4" />}
                            title="Biometric Models"
                            subtitle="dlib 128-d Landmarks & ResNet"
                            status={modelsStatus}
                        />
                    </div>

                    {/* Footer Hint, Wake ML Button, or Retry Action */}
                    {errorInfo ? (
                        <div className="space-y-2.5">
                            <Button
                                onClick={handleRetry}
                                className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md transition-all flex items-center justify-center gap-2"
                            >
                                <Icons8Refresh className="w-4 h-4" />
                                <span>
                                    {backendStatus === 'done'
                                        ? 'Retry Waking AI Engine'
                                        : 'Retry Connection'}
                                </span>
                            </Button>
                            {backendStatus !== 'done' && (
                                <a
                                    href={`${API_BASE_URL}/health`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full h-10 rounded-2xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                                >
                                    <span>Open Backend Wake Page ↗</span>
                                </a>
                            )}
                            {mlWakeUrl && !mlWakeUrl.includes('localhost') && (
                                <a
                                    href={`${mlWakeUrl.replace(/\/+$/, '')}/health`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full h-10 rounded-2xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                                >
                                    <span>Open ML Wake Page ↗</span>
                                </a>
                            )}
                        </div>
                    ) : awaitingMlClick ? (
                        <div className="space-y-2.5 pt-1">
                            <Button
                                onClick={handleWakeMl}
                                className="w-full h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md transition-all flex items-center justify-center gap-2"
                            >
                                <Icons8FaceScan className="w-4 h-4" />
                                <span>Wake AI Engine &amp; Enter</span>
                            </Button>
                            <p className="text-[11px] text-center text-gray-400">
                                ML service only wakes when you click to avoid unnecessary Render rate limits.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-1.5 pt-1 text-center">
                            <p className="text-[11px] text-gray-400">
                                Free-tier cloud instances sleep after inactivity. First wake-up usually takes 20–50 seconds.
                            </p>
                            {(showQuickWakeLink || elapsedSeconds >= 18) && backendStatus !== 'done' && (
                                <a
                                    href={`${API_BASE_URL}/health`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-block text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
                                >
                                    {showQuickWakeLink
                                        ? 'Open backend wake page now ↗'
                                        : 'Taking too long? Open backend wake page ↗'}
                                </a>
                            )}
                            {elapsedSeconds >= 25 &&
                                backendStatus === 'done' &&
                                mlStatus !== 'done' &&
                                mlWakeUrl &&
                                !mlWakeUrl.includes('localhost') && (
                                    <a
                                        href={`${mlWakeUrl.replace(/\/+$/, '')}/health`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-block text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
                                    >
                                        ML taking too long? Open ML wake page ↗
                                    </a>
                                )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

interface ServiceStepRowProps {
    icon: ReactNode;
    title: string;
    subtitle: string;
    status: StepStatus;
}

function ServiceStepRow({ icon, title, subtitle, status }: ServiceStepRowProps) {
    const containerClass =
        status === 'done'
            ? 'bg-emerald-50/70 border-emerald-200/80'
            : status === 'active'
            ? 'bg-indigo-50/70 border-indigo-200'
            : status === 'error'
            ? 'bg-red-50/70 border-red-200'
            : 'bg-gray-50/70 border-gray-200/70 opacity-70';

    const iconClass =
        status === 'done'
            ? 'bg-emerald-100 text-emerald-700'
            : status === 'active'
            ? 'bg-indigo-100 text-indigo-700'
            : status === 'error'
            ? 'bg-red-100 text-red-700'
            : 'bg-gray-200/70 text-gray-500';

    return (
        <div
            className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all duration-300 ${containerClass}`}
        >
            <div className="flex items-center gap-3 min-w-0">
                <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}
                >
                    {icon}
                </div>
                <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                        {title}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">{subtitle}</p>
                </div>
            </div>

            <div className="shrink-0 flex items-center">
                {status === 'done' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <Icons8CheckCircle className="w-4 h-4" />
                        Online
                    </span>
                )}
                {status === 'active' && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                        <span className="w-3.5 h-3.5 border-2 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                        Booting
                    </span>
                )}
                {status === 'pending' && (
                    <span className="text-[11px] font-medium text-gray-400">Queued</span>
                )}
                {status === 'error' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600">
                        <Icons8AlertCircle className="w-4 h-4" />
                        Failed
                    </span>
                )}
            </div>
        </div>
    );
}
