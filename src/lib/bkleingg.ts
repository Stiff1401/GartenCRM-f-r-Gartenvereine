/**
 * Berechnet den 3. Werktag im August (Mo-Sa) für § 9 Abs. 1 Nr. 1 BKleingG
 * (ohne bundeslandspezifische Feiertage; im August fallen i. d. R. nur Sa/So an).
 */
export function getThirdWorkingDayInAugust(year: number): Date {
  let workingDays = 0;
  for (let day = 1; day <= 10; day++) {
    const d = new Date(Date.UTC(year, 7, day)); // Monat 7 = August
    const dow = d.getUTCDay(); // 0 = So, 1..6 = Mo..Sa
    if (dow !== 0) {
      workingDays++;
      if (workingDays === 3) return d;
    }
  }
  return new Date(Date.UTC(year, 7, 3));
}

export function computeBkleinggTerminationEndDate(receivedDateStr: string): {
  endDate: string;
  thirdWorkingDayAugust: string;
  isSameYear: boolean;
} {
  const received = new Date(`${receivedDateStr}T00:00:00Z`);
  if (Number.isNaN(received.getTime())) {
    return {
      endDate: "",
      thirdWorkingDayAugust: "",
      isSameYear: false,
    };
  }
  const year = received.getUTCFullYear();
  const cutoff = getThirdWorkingDayInAugust(year);
  const isSameYear = received.getTime() <= cutoff.getTime();
  const targetYear = isSameYear ? year : year + 1;

  return {
    endDate: `${targetYear}-11-30`,
    thirdWorkingDayAugust: cutoff.toISOString().slice(0, 10),
    isSameYear,
  };
}

export function formatEuroFromCents(cents: number): string {
  return `${(cents / 100).toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

export function computeAnnualPlotRentEur(
  areaSqm: string | number,
  extraAreaSqm: string | number,
  rentPerSqmEur: string | number | null | undefined
): number {
  const totalSqm = Number(areaSqm || 0) + Number(extraAreaSqm || 0);
  const rate = Number(rentPerSqmEur || 0);
  return Math.round(totalSqm * rate * 100) / 100;
}

export const PLOT_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; mapFill: string; mapStroke: string }
> = {
  leased: {
    label: "Verpachtet",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    mapFill: "#d1fae5",
    mapStroke: "#059669",
  },
  terminated: {
    label: "Gekündigt",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    mapFill: "#fef3c7",
    mapStroke: "#d97706",
  },
  vacant: {
    label: "Frei",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    mapFill: "#e0f2fe",
    mapStroke: "#0284c7",
  },
  in_valuation: {
    label: "In Wertermittlung",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
    mapFill: "#ffedd5",
    mapStroke: "#ea580c",
  },
  inactive: {
    label: "Stillgelegt",
    badgeClass: "bg-slate-200 text-slate-700 border-slate-300",
    mapFill: "#e2e8f0",
    mapStroke: "#64748b",
  },
};

export const MEMBER_TYPE_LABELS: Record<string, string> = {
  active_tenant: "Aktiver Pächter",
  co_tenant: "Mitpächter",
  passive: "Passives / förderndes Mitglied",
  honorary: "Ehrenmitglied",
  former: "Ehemaliges Mitglied",
  applicant: "Bewerber (Warteliste)",
};

export const LEASE_STATUS_LABELS: Record<string, string> = {
  active: "Aktiv",
  terminated: "Gekündigt",
  ended: "Beendet",
};

export const DEPOSIT_STATUS_LABELS: Record<string, string> = {
  pending: "Offen",
  paid: "Eingezahlt",
  partially_refunded: "Teilweise erstattet",
  refunded: "Erstattet",
};

export const WAITLIST_STATUS_LABELS: Record<string, string> = {
  waiting: "Wartend",
  invited: "Eingeladen / Besichtigung",
  accepted: "Zugewiesen",
  declined: "Abgelehnt",
  expired: "Abgelaufen",
};
