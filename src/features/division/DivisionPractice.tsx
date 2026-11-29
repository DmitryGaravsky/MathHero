import { useLayoutEffect, useRef } from "react";
import { useApp } from "../../app/AppContext";
import { routeHref, type NotebookOperation } from "../../app/router";
import type { DivisionRepository } from "../../database/divisionRepository";
import { divisionPolicy, summarizeDivisionExamples } from "../../engine/division/evidence";
import type { DivisionController } from "./DivisionController";
import { DivisionExercise } from "./DivisionExercise";
import { useDivisionPractice } from "./useDivisionPractice";

export function DivisionPractice({ controller, repository, covered, takeEntry }: {
  controller: DivisionController;
  repository: DivisionRepository;
  covered: boolean;
  takeEntry: (operation: NotebookOperation) => boolean;
}) {
  const { t } = useApp();
  const { status, session, busy, hintOpen, rowFeedback, canActOnPausedDraft } =
    useDivisionPractice(controller, repository, covered, takeEntry);
  const disabled = busy || covered;
  const chooser = routeHref("child", "columns");
  const departure = useRef(0);
  useLayoutEffect(() => () => { departure.current++; }, [covered]);

  async function saveAndExit() {
    const visit = departure.current;
    const hash = window.location.hash;
    if (await controller.pause() && departure.current === visit && window.location.hash === hash) {
      window.location.hash = chooser;
    }
  }

  return (
    <section className="division-practice column-practice">
      <div className="division-heading">
        <h1 className="column-practice-title">{t("divisionTitle")}</h1>
        {status === "active" && session?.draft && (
          <p className="column-progress">{t("columnProgress", {
            question: String(session.examples.length), total: String(divisionPolicy.sessionLength),
          })}</p>
        )}
      </div>
      {status === "active" && session?.draft ? (
        <div className="card division-card">
          <DivisionExercise key={`${session.id}:${session.examples.length}`} controller={controller} session={session}
            busy={disabled} hintOpen={hintOpen} rowFeedback={rowFeedback} />
          <div className="column-actions">
            <button type="button" className="keyboard-mode" disabled={disabled} onClick={() => void controller.pause()}>{t("pause")}</button>
            <button type="button" className="keyboard-mode" disabled={disabled} onClick={() => void saveAndExit()}>{t("childSaveAndExit")}</button>
          </div>
        </div>
      ) : (
        <div className="card column-landing">
          {status === "loading" ? <p role="status">{t("loading")}</p> :
            status === "stale" || status === "error" ? <>
              <p role="alert">{t(status === "stale" ? "divisionStale" : "storageError")}</p>
              <button type="button" className="button primary" disabled={disabled} onClick={() => void controller.load()}>{t("retryLoad")}</button>
            </> : <>
              <h2>{t(status === "complete" ? "columnComplete" : status === "paused" ? "paused" : "childReady")}</h2>
              {status === "complete" && session && (
                <p>{t("columnSolved", { solved: String(summarizeDivisionExamples(session.examples).solved) })}</p>
              )}
              {status === "paused" && <p>{t("columnSaved")}</p>}
              <button type="button" className="button primary" disabled={disabled} onClick={() => void controller.enter()}>
                {t(status === "paused" ? "resumeLearning" : status === "complete" ? "newSession" : "startLearning")}
              </button>
            </>}
          <a className="button secondary" href={chooser}>{t("columnChooseOperation")}</a>
          {canActOnPausedDraft && <div className="column-actions">
            {session?.draft?.phase !== "correct" && <button type="button" className="keyboard-mode" disabled={disabled}
              onClick={() => void controller.actOnPausedDraft("skip")}>{t("columnSkip")}</button>}
            <button type="button" className="keyboard-mode" disabled={disabled}
              onClick={() => void controller.actOnPausedDraft("finish")}>{t("endSession")}</button>
          </div>}
        </div>
      )}
    </section>
  );
}
