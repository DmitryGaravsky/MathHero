import { useState } from "react";
import { useApp } from "../../app/AppContext";
import { PageHeading } from "../../components/ui/PageHeading";
import {
  divisionObservedMisses, divisionResults, divisionTimingSessionLimit, readCurrentDivisionProof,
  readDivisionOverview, readDivisionTiming,
} from "../../database/divisionParentRead";
import { useParentRead } from "../../database/useParentRead";
import type { DivisionFeature } from "../../engine/division/arithmetic";
import { divisionFields } from "../../engine/division/draft";
import { divisionFeatureLabels, fieldLabels, placeLabels } from "../division/divisionLabels";
import { ColumnProofDetails } from "./ColumnProofDetails";
import { ParentDivisionHistory } from "./ParentDivisionHistory";
import { ParentNotebookOperations } from "./ParentModules";
import { ParentReadStatus } from "./ParentReadStatus";
import { useColumnReportFormat } from "./useColumnReportFormat";

type Overview = Awaited<ReturnType<typeof readDivisionOverview>>;
const overviewQuery = () => readDivisionOverview();
const proofQuery = (feature: DivisionFeature) => readCurrentDivisionProof(feature);
const timingQuery = () => readDivisionTiming();

function DivisionAccuracy({ results }: { results: ReturnType<typeof divisionResults> }) {
  const { t } = useApp();
  const { percent, number } = useColumnReportFormat();
  return results.known ? <>{percent(results.accuracy)} <small>({t("columnOutOf", {
    count: number(results.firstPass), total: number(results.known),
  })})</small></> : t("divisionNoKnownResults");
}

function DivisionTotals({ results }: { results: Overview["results"] }) {
  const { t } = useApp();
  const { number } = useColumnReportFormat();
  return <section className="card parent-section" aria-labelledby="division-totals">
    <h2 id="division-totals">{t("practiceTotals")}</h2>
    <dl className="knowledge-counts division-report-counts">
      <div><dt>{t("divisionPresented")}</dt><dd>{number(results.presented)}</dd></div>
      <div><dt>{t("divisionSolved")}</dt><dd>{number(results.solved)}</dd></div>
      <div><dt>{t("divisionFirstAccuracy")}</dt><dd><DivisionAccuracy results={results} /></dd></div>
      <div><dt>{t("divisionIndependent")}</dt><dd>{number(results.independent)}</dd></div>
      <div><dt>{t("columnCorrected")}</dt><dd>{number(results.corrected)}</dd></div>
      <div><dt>{t("columnWithHelp")}</dt><dd>{number(results.helped)}</dd></div>
    </dl>
    <p>{t("divisionFirstOutcomeCounts", { known: number(results.known), miss: number(results.firstMiss) })}</p>
    <dl className="division-outcome-counts">
      <div><dt>{t("divisionOpen")}</dt><dd>{number(results.open)}</dd></div>
      <div><dt>{t("divisionPendingOpen")}</dt><dd>{number(results.pending)}</dd></div>
      <div><dt>{t("divisionSkipped")}</dt><dd>{number(results.skipped)}</dd></div>
      <div><dt>{t("divisionEnded")}</dt><dd>{number(results.endedEarly)}</dd></div>
    </dl>
    <details>
      <summary>{t("columnCountingTitle")}</summary>
      <p>{t("divisionCountingFirst")}</p>
      <p>{t("divisionCountingHelp")}</p>
    </details>
  </section>;
}

function CurrentProof({ feature }: { feature: DivisionFeature }) {
  const { t } = useApp();
  const result = useParentRead(proofQuery, feature);
  return result?.data === null ? <p>{t("columnNoProof")}</p> :
    result?.data ? <ColumnProofDetails proof={result.data} supportMessage="divisionProofSupport" /> : <ParentReadStatus error={result?.error} />;
}

function CurrentProofDisclosure({ feature }: { feature: DivisionFeature }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return <details className="division-review-proof" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t("divisionCurrentProof")}</summary>
    {open && <CurrentProof feature={feature} />}
  </details>;
}

function DivisionFeatureItem({ feature, progress }: Overview["features"][number]) {
  const { t } = useApp();
  const { dates, number } = useColumnReportFormat();
  const [open, setOpen] = useState(false);
  const counts = progress?.counts;
  const misses = open && progress ? divisionObservedMisses(progress) : [];
  return <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>
      {t(divisionFeatureLabels[feature])}
      <span className="column-report-note"> · {t(progress?.retained ? "columnVerified" :
        progress?.supporting.length ? "columnBuildingEvidence" : "columnNoProof")}</span>
    </summary>
    {open && (!progress || !counts ? <p>{t("divisionNoFeatureExamples")}</p> : <>
      <p>{t("divisionFeatureCounts", { presented: number(counts.presented), independent: number(counts.independent) })}</p>
      <p>{t("divisionFirstAccuracy")} · <DivisionAccuracy results={divisionResults(counts)} /></p>
      {progress.recent.length ? <p>{t("columnRecentMisses", {
        count: number(misses.length), total: number(progress.recent.length),
      })}</p> : <p>{t("columnNoFreshChecks")}</p>}
      {!!misses.length && <ul className="division-field-observations">
        {(["firstBlock", ...divisionFields] as const).map((field) => {
          const count = misses.filter((miss) => miss === field).length;
          return count ? <li key={field}>{t("divisionObservedFieldCount", { field: t(fieldLabels[field]), count: number(count) })}</li> : null;
        })}
      </ul>}
      {!!progress.supporting.length && <p>{t("divisionCurrentSupport", { dates: dates(progress.supporting.map(({ day }) => day)) })}</p>}
      {progress.retained && <CurrentProofDisclosure feature={feature} />}
    </>)}
  </details>;
}

function DivisionTiming() {
  const { t } = useApp();
  const { list, number, seconds } = useColumnReportFormat();
  const result = useParentRead(timingQuery);
  const places = (values: readonly (0 | 1 | 2)[]) => values.length ?
    list(values.map((place) => t(placeLabels[place]))) : t("divisionNoTimingPlaces");
  return <>
    <p>{t("divisionTimingRule", { limit: number(divisionTimingSessionLimit) })}</p>
    {!result?.data ? <ParentReadStatus error={result?.error} /> :
      !result.data.length ? <p>{t("columnNoTiming")}</p> :
        <dl className="column-timing-groups">
          {result.data.map(({ key, firstBlock, zeroPlaces, remainderPlaces, twoDigitPlaces, count, medianMs }) => <div key={key}>
            <dt>{t(firstBlock === 1 ? "divisionOneDigitStart" : "divisionTwoDigitStart")}</dt>
            <dd>{t("divisionTimingPatterns", { zeros: places(zeroPlaces), remainders: places(remainderPlaces), products: places(twoDigitPlaces) })}</dd>
            <dd>{t("divisionTimingSample", { time: seconds(medianMs), count: number(count) })}</dd>
          </div>)}
        </dl>}
  </>;
}

export function ParentDivisionReport() {
  const { t } = useApp();
  const [showTiming, setShowTiming] = useState(false);
  const result = useParentRead(overviewQuery);
  return <>
    <PageHeading title={t("divisionReportHeading")} />
    <ParentNotebookOperations operation="division" />
    {result?.data ? <>
      <DivisionTotals results={result.data.results} />
      <section className="card parent-section" aria-labelledby="division-features">
        <h2 id="division-features">{t("divisionReportFeatures")}</h2>
        <p>{t("divisionFeatureOverlap")}</p>
        <div className="column-report-disclosures">
          {result.data.features.map((item) => <DivisionFeatureItem key={item.feature} {...item} />)}
        </div>
        <details>
          <summary>{t("columnReviewRuleTitle")}</summary>
          <p>{t("divisionReviewRule")}</p>
        </details>
      </section>
    </> : <ParentReadStatus error={result?.error} />}
    <details className="card parent-section column-timing" onToggle={(event) => setShowTiming(event.currentTarget.open)}>
      <summary>{t("columnTiming")}</summary>
      {showTiming && <DivisionTiming />}
    </details>
    <ParentDivisionHistory />
  </>;
}
