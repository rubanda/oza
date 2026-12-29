"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";

import { cn } from "cn";

type ViewMode = "today" | "yesterday" | "7day";

interface DayData {
    label: string;
    washes: number;
    gross: number;
    expenses: number;
    net: number;
    cash: number;
    momo: number;
    airtel: number;
    soapAndWater: number;
    workerPayouts: number;
}

const SEVEN_DAY_TREND = [
    { day: "Mon", gross: 145000, expenses: 58000 },
    { day: "Tue", gross: 130000, expenses: 52000 },
    { day: "Wed", gross: 165000, expenses: 64000 },
    { day: "Thu", gross: 150000, expenses: 60000 },
    { day: "Fri", gross: 195000, expenses: 76000 },
    { day: "Sat", gross: 240000, expenses: 92000 },
    { day: "Sun", gross: 210000, expenses: 82000 },
];

const INITIAL_TODAY: DayData = {
    label: "Today (Live)",
    washes: 34,
    gross: 170000,
    expenses: 68000,
    net: 102000,
    cash: 65000,
    momo: 85000,
    airtel: 20000,
    soapAndWater: 18000,
    workerPayouts: 50000,
};

const YESTERDAY_DATA: DayData = {
    label: "Yesterday",
    washes: 29,
    gross: 145000,
    expenses: 59000,
    net: 86000,
    cash: 55000,
    momo: 70000,
    airtel: 20000,
    soapAndWater: 15000,
    workerPayouts: 44000,
};

function formatRWF(amount: number) {
    return `${amount.toLocaleString("en-RW")} RWF`;
}

export interface OzaReportDemoProps {
    logo?: React.ReactNode;
    className?: string;
}

export function OzaReportDemo({ logo, className }: OzaReportDemoProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState<ViewMode>("today");
    const [today, setToday] = useState<DayData>(INITIAL_TODAY);
    const [receiptKey, setReceiptKey] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [inView, setInView] = useState(true);
    const [pageVisible, setPageVisible] = useState(true);

    const activeData = view === "yesterday" ? YESTERDAY_DATA : today;

    const handleSimulateWash = () => {
        setView("today");
        setToday((prev) => {
            const washPrice = 5000;
            const workerCut = 1500;
            const gross = prev.gross + washPrice;
            const workerPayouts = prev.workerPayouts + workerCut;
            const expenses = prev.expenses + workerCut;
            return {
                ...prev,
                washes: prev.washes + 1,
                gross,
                momo: prev.momo + washPrice,
                workerPayouts,
                expenses,
                net: gross - expenses,
            };
        });
        setReceiptKey((k) => k + 1);
    };

    const handleReplayClose = useCallback(() => {
        setReceiptKey((k) => k + 1);
    }, []);

    // Pause auto-replay when scrolled off-screen or tab is hidden
    useEffect(() => {
        const element = containerRef.current;
        const observer =
            typeof IntersectionObserver !== "undefined" && element
                ? new IntersectionObserver((entries) => {
                      setInView(entries.some((entry) => entry.isIntersecting));
                  })
                : null;
        if (observer && element) observer.observe(element);

        const onVisibilityChange = () => {
            setPageVisible(document.visibilityState !== "hidden");
        };
        document.addEventListener("visibilitychange", onVisibilityChange);

        return () => {
            observer?.disconnect();
            document.removeEventListener("visibilitychange", onVisibilityChange);
        };
    }, []);

    // Idle-resetting auto-replay (never cuts off a user interaction)
    useEffect(() => {
        if (
            isPaused ||
            !inView ||
            !pageVisible ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return;
        }
        const timer = window.setTimeout(() => {
            setReceiptKey((k) => k + 1);
        }, 9000);
        return () => window.clearTimeout(timer);
    }, [isPaused, inView, pageVisible, receiptKey]);

    const maxWaterfall = Math.max(activeData.gross, 1);
    const grossPct = 100;
    const expPct = Math.round((activeData.expenses / maxWaterfall) * 100);
    const netPct = Math.round((activeData.net / maxWaterfall) * 100);

    return (
        <div
            ref={containerRef}
            className={cn("w-full font-sans text-neutral-950", className)}
        >
            {/* Inline keyframes for the thermal receipt print reveal */}
            <style>{`
        @keyframes ozaReceiptPrint {
          0% {
            opacity: 0.2;
            transform: translateY(-10px);
            clip-path: inset(0 0 100% 0);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
            clip-path: inset(0 0 0% 0);
          }
        }
        .animate-receipt-print {
          animation: ozaReceiptPrint 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-receipt-print {
            animation: none;
          }
        }
      `}</style>

            {/* Main Swiss Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 border border-black/10 bg-white">
                {/* LEFT: Financial Graph / Waterfall Ledger */}
                <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-neutral-200">
                    <div>
                        {/* Top Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-200">
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.14em] text-neutral-500 font-medium">
                                    Daily Reconciliation
                                </p>
                                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight mt-1">
                                    Gross Revenue − Expenses = Net
                                </h2>
                            </div>

                            <div className="inline-flex border border-neutral-200 bg-neutral-50 p-0.5 text-xs font-medium">
                                {(["today", "yesterday", "7day"] as ViewMode[]).map((mode) => {
                                    const labels: Record<ViewMode, string> = {
                                        today: "Today (Live)",
                                        yesterday: "Yesterday",
                                        "7day": "7-Day Trend",
                                    };
                                    const active = view === mode;
                                    return (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => {
                                                setView(mode);
                                                setReceiptKey((k) => k + 1);
                                            }}
                                            className={`px-3 py-1.5 transition-colors cursor-pointer ${active
                                                    ? "bg-neutral-950 text-white"
                                                    : "text-neutral-600 hover:text-neutral-950"
                                                }`}
                                        >
                                            {labels[mode]}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* KPI Summary Row */}
                        <div className="grid grid-cols-3 divide-x divide-neutral-200 border-b border-neutral-200 py-5">
                            <div className="pr-3">
                                <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                                    Gross
                                </p>
                                <p className="text-base sm:text-lg font-semibold font-mono tabular-nums mt-1">
                                    {activeData.gross.toLocaleString("en-RW")}
                                </p>
                                <p className="text-[11px] text-neutral-400">
                                    {activeData.washes} washes · RWF
                                </p>
                            </div>
                            <div className="px-3">
                                <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                                    Expenses
                                </p>
                                <p className="text-base sm:text-lg font-semibold font-mono tabular-nums mt-1 text-neutral-600">
                                    −{activeData.expenses.toLocaleString("en-RW")}
                                </p>
                                <p className="text-[11px] text-neutral-400">
                                    Workers & supplies
                                </p>
                            </div>
                            <div className="pl-3">
                                <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                                    Net Profit
                                </p>
                                <p className="text-base sm:text-lg font-bold font-mono tabular-nums mt-1">
                                    {activeData.net.toLocaleString("en-RW")}
                                </p>
                                <p className="text-[11px] text-neutral-500">
                                    {Math.round((activeData.net / activeData.gross) * 100)}% margin
                                </p>
                            </div>
                        </div>

                        {/* Graph Area */}
                        <div className="pt-8 pb-4">
                            {view !== "7day" ? (
                                <div className="space-y-6">
                                    {/* Gross Bar */}
                                    <div>
                                        <div className="flex justify-between text-xs font-medium mb-2">
                                            <span>Gross Revenue</span>
                                            <span className="font-mono tabular-nums">
                                                {formatRWF(activeData.gross)}
                                            </span>
                                        </div>
                                        <div className="w-full h-7 bg-neutral-100 overflow-hidden">
                                            <div
                                                className="h-full bg-neutral-950 transition-all duration-500 ease-out"
                                                style={{ width: `${grossPct}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Expenses Bar */}
                                    <div>
                                        <div className="flex justify-between text-xs font-medium mb-2">
                                            <span className="text-neutral-600">
                                                Less: Operating Expenses & Worker Payouts
                                            </span>
                                            <span className="font-mono tabular-nums text-neutral-600">
                                                −{formatRWF(activeData.expenses)}
                                            </span>
                                        </div>
                                        <div className="w-full h-7 bg-neutral-100 overflow-hidden">
                                            <div
                                                className="h-full bg-neutral-400 transition-all duration-500 ease-out"
                                                style={{ width: `${expPct}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Net Bar */}
                                    <div>
                                        <div className="flex justify-between text-xs font-semibold mb-2">
                                            <span>Net Take-Home</span>
                                            <span className="font-mono tabular-nums">
                                                {formatRWF(activeData.net)}
                                            </span>
                                        </div>
                                        <div className="w-full h-7 bg-neutral-100 overflow-hidden border border-neutral-950">
                                            <div
                                                className="h-full bg-neutral-950 transition-all duration-500 ease-out flex items-center justify-end pr-2"
                                                style={{ width: `${netPct}%` }}
                                            >
                                                <span className="text-[10px] font-mono text-white tracking-wider uppercase">
                                                    Net
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="h-52 flex items-end justify-between gap-2 sm:gap-4 pt-4">
                                    {SEVEN_DAY_TREND.map((item) => {
                                        const maxGross = 240000;
                                        const grossHeight = Math.round(
                                            (item.gross / maxGross) * 100
                                        );
                                        const netHeight = Math.round(
                                            ((item.gross - item.expenses) / maxGross) * 100
                                        );
                                        return (
                                            <div
                                                key={item.day}
                                                className="flex-1 flex flex-col items-center h-full justify-end group"
                                            >
                                                <div className="w-full flex items-end justify-center gap-1 h-40">
                                                    <div
                                                        title={`Gross: ${formatRWF(item.gross)}`}
                                                        className="w-3 sm:w-4 bg-neutral-200 group-hover:bg-neutral-400 transition-all duration-300"
                                                        style={{ height: `${grossHeight}%` }}
                                                    />
                                                    <div
                                                        title={`Net: ${formatRWF(
                                                            item.gross - item.expenses
                                                        )}`}
                                                        className="w-3 sm:w-4 bg-neutral-950 transition-all duration-300"
                                                        style={{ height: `${netHeight}%` }}
                                                    />
                                                </div>
                                                <span className="text-[11px] font-mono text-neutral-500 mt-2">
                                                    {item.day}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Action Bar */}
                    <div className="pt-6 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={handleSimulateWash}
                                className="min-h-10 px-4 py-2 bg-neutral-950 text-white text-xs font-medium tracking-wide hover:bg-neutral-800 transition-colors cursor-pointer"
                            >
                                + Simulate Wash (+5,000 RWF)
                            </button>
                            <button
                                type="button"
                                onClick={handleReplayClose}
                                className="min-h-10 px-4 py-2 border border-neutral-300 text-neutral-800 text-xs font-medium hover:border-neutral-950 transition-colors cursor-pointer"
                            >
                                Replay Close
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setIsPaused((p) => !p)}
                            className="text-[11px] uppercase tracking-wider text-neutral-500 hover:text-neutral-950 cursor-pointer"
                        >
                            {isPaused ? "▶ Resume Motion" : "❚❚ Pause Motion"}
                        </button>
                    </div>
                </div>

                {/* RIGHT: Animated Thermal Receipt */}
                <div className="lg:col-span-5 bg-neutral-50 p-6 sm:p-8 flex items-center justify-center">
                    <div
                        key={receiptKey}
                        className="w-full max-w-sm bg-white border border-neutral-200 shadow-sm p-6 font-mono text-xs text-neutral-900 animate-receipt-print"
                    >
                        {/* Receipt Header */}
                        <div className="text-center pb-4 border-b border-dashed border-neutral-300">
                            {logo ? (
                                <div className="flex justify-center">{logo}</div>
                            ) : (
                                <p className="font-sans font-bold text-lg tracking-tight">Oza</p>
                            )}
                            <p className="text-[11px] uppercase tracking-widest text-neutral-500 mt-2">
                                Daily Close Report — #042
                            </p>
                            <p className="text-[10px] text-neutral-400 mt-0.5">
                                {activeData.label} · All amounts in RWF
                            </p>
                        </div>

                        {/* Collections */}
                        <div className="py-4 space-y-2 border-b border-dashed border-neutral-300">
                            <div className="flex justify-between">
                                <span className="text-neutral-500">Cars Washed</span>
                                <span className="font-semibold">{activeData.washes}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-neutral-500">Cash</span>
                                <span>{activeData.cash.toLocaleString("en-RW")}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-neutral-500">MTN MoMo</span>
                                <span>{activeData.momo.toLocaleString("en-RW")}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-neutral-500">Airtel Money</span>
                                <span>{activeData.airtel.toLocaleString("en-RW")}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-neutral-100 font-semibold">
                                <span>Gross Revenue</span>
                                <span>{activeData.gross.toLocaleString("en-RW")}</span>
                            </div>
                        </div>

                        {/* Deductions */}
                        <div className="py-4 space-y-2 border-b border-dashed border-neutral-300">
                            <div className="flex justify-between text-neutral-600">
                                <span>Worker Payouts</span>
                                <span>−{activeData.workerPayouts.toLocaleString("en-RW")}</span>
                            </div>
                            <div className="flex justify-between text-neutral-600">
                                <span>Soap & Water</span>
                                <span>−{activeData.soapAndWater.toLocaleString("en-RW")}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-neutral-100 font-medium text-neutral-700">
                                <span>Total Expenses</span>
                                <span>−{activeData.expenses.toLocaleString("en-RW")}</span>
                            </div>
                        </div>

                        {/* Net Total */}
                        <div className="pt-4 pb-2 flex justify-between items-baseline">
                            <span className="text-xs uppercase tracking-wider font-bold">
                                Net Profit
                            </span>
                            <span className="text-lg font-bold tabular-nums">
                                {formatRWF(activeData.net)}
                            </span>
                        </div>

                        {/* Receipt Footer */}
                        <div className="mt-4 pt-3 border-t border-dashed border-neutral-300 flex items-center justify-between text-[10px] text-neutral-400">
                            <span>Status: Reconciled</span>
                            <span>Oza · Kigali</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default OzaReportDemo;