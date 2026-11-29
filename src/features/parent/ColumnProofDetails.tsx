import { useApp } from "../../app/AppContext";
import type { ColumnProof } from "../../database/columnParentRead";
import { useColumnReportFormat } from "./useColumnReportFormat";

export function ColumnProofDetails({ proof, supportMessage = "columnSupportDates" }: {
  proof: ColumnProof;
  supportMessage?: "columnSupportDates" | "divisionProofSupport";
}) {
  const { t } = useApp();
  const { dates, day, number } = useColumnReportFormat();
  return <>
    <p>{t(supportMessage, { dates: dates(proof.supportDays) })}</p>
    <p>{t("columnReviewDates", {
      review: day(proof.reviewedDay), previous: day(proof.lastPracticeDay), hours: number(proof.gapMs / 3_600_000),
    })}</p>
  </>;
}
