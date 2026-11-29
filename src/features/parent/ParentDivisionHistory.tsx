import { useRef, useState } from "react";
import { useApp } from "../../app/AppContext";
import {
  divisionReviewFeatures, readDivisionHistory, readDivisionSession, readHistoricalDivisionProofs,
} from "../../database/divisionParentRead";
import { useParentRead } from "../../database/useParentRead";
import { divisionDigits, type DivisionExercise } from "../../engine/division/arithmetic";
import type { DivisionInput } from "../../engine/division/draft";
import { isIndependentDivisionExample } from "../../engine/division/evidence";
import type { DivisionSession } from "../../engine/division/session";
import { divisionFeatureLabels, fieldLabels, placeLabels } from "../division/divisionLabels";
import { ColumnProofDetails } from "./ColumnProofDetails";
import { ParentReadStatus } from "./ParentReadStatus";
import { useColumnReportFormat } from "./useColumnReportFormat";

const readPage = (key: string) => readDivisionHistory(Number(key));
const readSession = (id: string) => readDivisionSession(id);
const readHistoricalProofs = (key: string) => {
  const [id, ordinal] = JSON.parse(key) as [string, number];
  return readHistoricalDivisionProofs(id, ordinal);
};

const phases = {
  answering: "divisionPhaseAnswering", incorrect: "divisionPhaseIncorrect",
  "bring-down": "divisionPhaseBringDown", correct: "divisionPhaseCorrect",
} as const;
const outcomes = {
  open: "divisionExampleOpen", solved: "columnStatusSolved", skipped: "columnStatusSkipped", "ended-early": "divisionExampleEnded",
} as const;
const firstResults = {
  pending: "divisionFirstUnknown", miss: "divisionFirstMiss", success: "divisionFirstPass",
} as const;

function RecordedInput({ input, exercise, firstStep }: { input: DivisionInput; exercise: DivisionExercise; firstStep: boolean }) {
  const { t } = useApp();
  const { list } = useColumnReportFormat();
  const blank = t("columnNoDigits");
  const marks = placeLabels.filter((_, place) => input.marks[place]).map((label) => t(label));
  return <>
    {firstStep && <span>{t("divisionEntry", { field: t("divisionFirstBlock"), value: divisionDigits(exercise).slice(0, input.firstBlock).join("") })}</span>}
    <span>{t("divisionEntry", { field: t("divisionRecordedQuotient"), value: input.quotient?.toString() ?? blank })}</span>
    <span>{t("divisionEntry", { field: t("divisionProduct"), value: input.product || blank })}</span>
    <span>{t("divisionEntry", { field: t("divisionRemainder"), value: input.remainder || blank })}</span>
    {!!marks.length && <span>{t("divisionEntry", { field: t("divisionMarks"), value: list(marks) })}</span>}
  </>;
}

function HistoricalProof({ id, ordinal }: { id: string; ordinal: number }) {
  const { t } = useApp();
  const result = useParentRead(readHistoricalProofs, JSON.stringify([id, ordinal]));
  return !result?.data ? <ParentReadStatus error={result?.error} /> :
    !result.data.length ? <p>{t("divisionNoHistoricalProof")}</p> : <>
      <p>{t("divisionHistoricalNote")}</p>
      {result.data.map(({ feature, proof }) => <div className="column-history-proof" key={feature}>
        <strong>{t(divisionFeatureLabels[feature])}</strong>
        <ColumnProofDetails proof={proof} supportMessage="divisionProofSupport" />
      </div>)}
    </>;
}

function ReviewHistory({ id, ordinal }: { id: string; ordinal: number }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  return <details className="division-review-proof" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t("divisionHistoricalProof")}</summary>
    {open && <HistoricalProof id={id} ordinal={ordinal} />}
  </details>;
}

function SessionDetails({ id, dates }: { id: string; dates: Intl.DateTimeFormat }) {
  const { t } = useApp();
  const { number, seconds, day } = useColumnReportFormat();
  const result = useParentRead(readSession, id);
  if (!result?.data) return result?.data === null ? <p>{t("columnNoSessions")}</p> : <ParentReadStatus error={result?.error} />;
  const { session, examples, activeMs } = result.data;
  return <>
    {session.end && <p>{t("columnFinishedDate", { date: dates.format(session.end.at) })}</p>}
    <p className="division-session-time">{t("columnActiveTime", { time: seconds(activeMs) })}</p>
    <ol className="column-history-examples">
      {examples.map(({ example, events, unsubmitted, phase }, ordinal) => {
        const { exercise, fresh, reviews, features } = example.selection;
        const reviewFeatures = features.filter((feature) => reviews[feature]);
        return <li key={ordinal}>
          <h3>{number(exercise.dividend)} ÷ {number(exercise.divisor)}</h3>
          <p>{t(outcomes[example.status])} · {t(firstResults[example.firstCheck])} · {t(fresh ? "divisionFreshPair" : "divisionRepeatedPair")}</p>
          <p>{t("columnActiveTime", { time: seconds(example.activeMs) })} · {t(example.hintShown ? "divisionHintOpened" : "columnWithoutHint")}</p>
          {isIndependentDivisionExample(example) && <p>{t("divisionIndependent")}</p>}
          {example.status === "solved" && example.firstCheck === "miss" && <p>{t("divisionCorrectedSolve")}</p>}
          {example.firstMiss && <p>{t("divisionWholeFirstMismatch", { field: t(fieldLabels[example.firstMiss.field]) })}</p>}
          {example.status === "open" && <p>{t("divisionRecordedPhase", { phase: t(phases[phase]) })}</p>}
          {reviewFeatures.map((feature) => {
            const review = reviews[feature]!;
            return <p key={feature}>{t(divisionFeatureLabels[feature])} · {t("columnReviewOffered", {
              date: day(review.issuedDay), hours: number((review.issuedAt - review.previousPractice.at) / 3_600_000),
            })}</p>;
          })}
          {!!divisionReviewFeatures(example).length && <ReviewHistory id={id} ordinal={ordinal} />}
          {!events.some(({ type }) => type === "check") && <p>{t("divisionNoStepChecks")}</p>}
          {!!events.length && <ol className="column-history-checks">
            {events.map((event) => {
              if (event.type !== "check") {
                const label = event.type === "bring-down" ? t("divisionHistoryBringDown", {
                  place: t(placeLabels[event.place]), digit: number(divisionDigits(exercise)[event.place]),
                }) : t(event.type === "hint" ? "divisionHistoryHint" : "divisionHistoryRetry", { step: number(event.stepIndex + 1) });
                return <li key={event.sequence}>{label}<span>{dates.format(event.at)}</span></li>;
              }
              const { check } = event;
              return <li className="division-history-check" key={check.sequence}>
                <strong>{t("divisionHistoryCheck", {
                  step: number(check.stepIndex + 1), check: number(check.checkNumber),
                  result: t(check.correct ? "columnCheckCorrect" : "columnCheckIncorrect"),
                })}</strong>
                <span>{dates.format(check.at)} · {t("columnActiveAtCheck", { time: seconds(check.activeMs) })}</span>
                <RecordedInput input={check.input} exercise={exercise} firstStep={check.stepIndex === 0} />
                {check.firstMismatch !== null && <span>{t("divisionCheckMismatch", { field: t(fieldLabels[check.firstMismatch]) })}</span>}
                <span>{t(check.hintShown ? "columnHelpAtCheck" : "columnNoHelpAtCheck")}</span>
                <span>{t("divisionRecordedPhase", { phase: t(phases[event.phase]) })}</span>
              </li>;
            })}
          </ol>}
          {unsubmitted && <div className="column-history-draft">
            <strong>{t("columnLastDraft")}</strong>
            <RecordedInput input={unsubmitted.input} exercise={exercise} firstStep={unsubmitted.firstStep} />
          </div>}
        </li>;
      })}
    </ol>
  </>;
}

function HistorySession({ session }: { session: DivisionSession }) {
  const { t, preferences } = useApp();
  const { number } = useColumnReportFormat();
  const [open, setOpen] = useState(false);
  const dates = new Intl.DateTimeFormat(preferences.language, {
    dateStyle: "medium", timeStyle: "short", timeZone: session.timeZone,
  });
  const solved = session.examples.filter(({ status }) => status === "solved").length;
  return <details className="column-history-session" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>
      <time dateTime={new Date(session.startedAt).toISOString()}>{dates.format(session.startedAt)}</time>
      <span className="column-report-note"> · {t(session.end?.reason === "early" ? "columnEndedEarly" :
        session.end ? "divisionSessionComplete" : "inProgress")}
        {" · "}{t("columnSessionSolved", { count: number(solved), total: number(session.examples.length) })}</span>
    </summary>
    {open && <SessionDetails id={session.id} dates={dates} />}
  </details>;
}

export function ParentDivisionHistory() {
  const { t } = useApp();
  const [pages, setPages] = useState([Infinity]);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useParentRead(readPage, String(pages.at(-1)));
  const data = result?.data;
  function changePage(cursors: number[]) {
    heading.current?.focus();
    setPages(cursors);
  }
  return <section className="card parent-section" aria-labelledby="division-history">
    <h2 id="division-history" ref={heading} tabIndex={-1}>{t("sessionHistory")}</h2>
    {!data ? <ParentReadStatus error={result?.error} /> :
      !data.sessions.length ? <p>{t("columnNoSessions")}</p> :
        <div className="column-report-disclosures">
          {data.sessions.map((session) => <HistorySession key={session.id} session={session} />)}
        </div>}
    {(pages.length > 1 || data?.older) && <div className="report-links column-history-pages">
      {pages.length > 1 && <button type="button" className="button secondary"
        onClick={() => changePage(pages.slice(0, -1))}>{t("columnNewerSessions")}</button>}
      {data?.older != null && <button type="button" className="button secondary"
        onClick={() => changePage([...pages, data.older!])}>{t("columnOlderSessions")}</button>}
    </div>}
  </section>;
}
