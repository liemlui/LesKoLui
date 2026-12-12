import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ReportStatusPanel from "../screens/monthlyReport/ReportStatusPanel";

const commonProps = {
  reportSessionCount: 2,
  reportTargetCount: 2,
  totalHours: 4,
  avgEngagement: 7,
  engagementCounted: 1,
  engagementTrend: "Meningkat",
  readiness: null,
  readinessItems: [],
  readinessPercent: 0,
  moneyVisible: false,
  totalsDrifted: false,
  olderUnpaidCount: 0,
  olderUnpaidTotal: 0,
  onMarkShared: () => {},
  onUnlockReport: () => {},
  unlockBusy: false,
  onOpenBilling: () => {},
  invoiceBusy: false,
};

describe("ReportStatusPanel score model labels", () => {
  it("uses engagement wording for the new model", () => {
    const html = renderToStaticMarkup(
      <ReportStatusPanel {...commonProps} engagementScoreModelVersion={2} />,
    ).replaceAll("<!-- -->", "");

    expect(html).toContain("Keterlibatan dari 1 sesi");
    expect(html).toContain("Keterlibatan tren:");
    expect(html).toContain("<strong>Meningkat</strong>");
    expect(html).not.toContain("Fokus rata²");
  });

  it("keeps historical wording when using the legacy model", () => {
    const html = renderToStaticMarkup(<ReportStatusPanel {...commonProps} />);

    expect(html).toContain("Fokus rata² dari 1 sesi");
    expect(html).toContain("Fokus tren:");
  });
});
