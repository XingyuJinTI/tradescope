"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, RotateCcw, ScanSearch } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useDemo } from "@/lib/demo-state";
import { Button, Modal } from "./ui";
import { GuidedTour } from "./GuidedTour";

export function Shell({ children }: { children: ReactNode }) {
  const { resetAll, setTourStep } = useDemo();
  const router = useRouter();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 bg-[#0b1b33] text-white" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-sky-500/20 text-sky-300"><ScanSearch size={17} /></span>
            TradeScope
          </Link>
          <span className="hidden text-sm text-slate-400 sm:inline">Surveillance investigation workbench</span>
          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-medium text-amber-200 ring-1 ring-inset ring-amber-300/30">Synthetic demo data</span>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="onDark" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={15} /> <span className="hidden sm:inline">Reset demo</span>
            </Button>
            <Button variant="accent" onClick={() => { setTourStep(0); router.push("/"); }}>
              <Compass size={15} /> Try the guided demo
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 bg-white px-4 py-4 pb-24 text-center text-xs text-slate-500">
        Independent concept demo · 100% synthetic data and fictional instruments, traders and entities · Not affiliated with any exchange or bank · Agent activity is a pre-recorded illustration
      </footer>
      <GuidedTour />
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset demo?">
        <p className="text-sm text-slate-600">Clears all analyst decisions, notes and follow-ups recorded in this browser.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setConfirmReset(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => { resetAll(); setConfirmReset(false); }}>Reset</Button>
        </div>
      </Modal>
    </div>
  );
}
