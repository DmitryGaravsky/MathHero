import { useEffect, useRef, type KeyboardEvent } from "react";
import { useApp } from "../../app/AppContext";
import { NumericKeypad } from "../../components/ui/NumericKeypad";
import { divisionDigits, divisionPlaces, divisionWork } from "../../engine/division/arithmetic";
import { hasDivisionAnswer, nextDivisionPlace, type DivisionEdit, type DivisionField } from "../../engine/division/draft";
import { divisionPolicy } from "../../engine/division/evidence";
import type { DivisionSession } from "../../engine/division/session";
import type { DivisionController } from "./DivisionController";
import { DivisionNotebook } from "./DivisionNotebook";
import { fieldLabels, placeLabels } from "./divisionLabels";

export function DivisionExercise({ controller, session, busy, hintOpen, rowFeedback }: {
  controller: DivisionController;
  session: DivisionSession;
  busy: boolean;
  hintOpen: boolean;
  rowFeedback: boolean;
}) {
  const { t } = useApp();
  const ordinal = session.examples.length;
  const exercise = session.examples.at(-1)!.selection.exercise;
  const draft = session.draft!;
  const { phase, input, feedback } = draft;
  const editing = !busy && !hintOpen && phase === "answering";
  const canHint = phase === "answering" || phase === "incorrect";
  const canEnter = editing && input.activeField !== "firstBlock";
  const hasAnswer = hasDivisionAnswer(input);
  const nextPlace = nextDivisionPlace(draft);
  const form = useRef<HTMLFormElement>(null);
  const fields = useRef<Partial<Record<DivisionField, HTMLButtonElement | null>>>({});
  const sources = useRef<(HTMLButtonElement | null)[]>([]);
  const feedbackButton = useRef<HTMLButtonElement>(null);
  const hintHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (hintOpen) {
      hintHeading.current?.focus();
      return;
    }
    if (busy || rowFeedback) return;
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused.id !== "main-content" && !form.current?.contains(focused)) return;
    const active = controller.getSnapshot().session?.draft?.input;
    const control = phase === "answering" && active
      ? active.activeField === "firstBlock" ? sources.current[active.firstBlock - 1] : fields.current[active.activeField]
      : nextPlace !== null ? sources.current[nextPlace] : feedbackButton.current;
    control?.focus({ preventScroll: true });
  }, [controller, busy, hintOpen, phase, ordinal, nextPlace, rowFeedback]);

  function edit(change: DivisionEdit) {
    const focused = document.activeElement;
    const moveFocus = Object.values(fields.current).some((field) => field === focused);
    controller.edit(change);
    const active = controller.getSnapshot().session?.draft?.input.activeField;
    if (moveFocus && active && active !== "firstBlock") fields.current[active]?.focus({ preventScroll: true });
  }

  function handleKey(event: KeyboardEvent<HTMLFormElement>) {
    if (!editing || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing) return;
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.closest(".division-notebook, .keypad")) return;
    if (/^[0-9]$/.test(event.key) && canEnter) edit({ type: "digit", digit: Number(event.key) });
    else if (event.key === "Backspace" || event.key === "Delete") edit({ type: "erase" });
    else if (event.key === "Enter" && Object.values(fields.current).some((field) => field === target)) {
      void controller.act({ type: "check" });
    } else return;
    event.preventDefault();
  }

  const hint = hintOpen ? divisionWork(exercise).steps[draft.passed.length] : null;
  const status = phase === "correct" || rowFeedback ? t("correct") :
    feedback ? t("divisionMismatch", { field: t(fieldLabels[feedback]) }) :
    nextPlace !== null ? t("divisionBringDigit", { digit: String(divisionDigits(exercise)[nextPlace]),
      place: t(placeLabels[nextPlace]) }) : t(input.activeField === "firstBlock" ? "divisionChooseBlock" : "divisionEnterStep");

  return (
    <form ref={form} className="division-form" onKeyDown={handleKey} onSubmit={(event) => {
      event.preventDefault();
      void controller.act({ type: "check" });
    }}>
      <DivisionNotebook controller={controller} exercise={exercise} draft={draft} editing={editing}
        canBring={!busy && !rowFeedback}
        selectBlock={(width) => {
          controller.edit({ type: "select-block", width });
          fields.current.quotient?.focus({ preventScroll: true });
        }}
        fieldRef={(field) => (node) => { fields.current[field] = node; }}
        sourceRef={(place) => (node) => { sources.current[place] = node; }} />
      <div className="division-controls">
        <p className="division-status" role="status" data-correct={phase === "correct" || rowFeedback} data-incorrect={phase === "incorrect"}>
          {status}
        </p>
        {phase === "answering" ? (
          <NumericKeypad disabled={!canEnter} canErase={input.activeField !== "firstBlock" && !!String(input[input.activeField] ?? "")}
            canSubmit={hasAnswer} onDigit={(digit) => edit({ type: "digit", digit: Number(digit) })}
            onErase={() => edit({ type: "erase" })} />
        ) : (phase === "incorrect" || phase === "correct") && (
          <button ref={feedbackButton} type="button" className="button primary full-width" disabled={busy || hintOpen}
            onClick={() => void controller.act({ type: phase === "incorrect" ? "retry" : "advance" })}>
            {t(phase === "incorrect" ? "columnRetry" : ordinal === divisionPolicy.sessionLength ? "viewSummary" : "next")}
          </button>
        )}
        {canHint && (
          <div className="division-tools">
            <button type="button" className="button secondary" disabled={busy} aria-expanded={hintOpen}
              aria-controls={hintOpen ? "division-explanation" : undefined} onClick={() => controller.toggleHint()}>
              {t(hintOpen ? "columnHideHint" : "columnHint")}
            </button>
            {phase === "answering" && <details className="division-notes">
              <summary>{t("divisionMarks")}</summary>
              <div role="group" aria-label={t("divisionMarks")}>
                {divisionPlaces.map((place) => (
                  <button type="button" key={place} aria-label={t("divisionMark", { place: t(placeLabels[place]) })}
                    aria-pressed={input.marks[place]} disabled={!editing} onClick={() => controller.edit({ type: "mark", place })}>
                    {t(placeLabels[place])}
                  </button>
                ))}
              </div>
            </details>}
          </div>
        )}
      </div>
      {hint && <section id="division-explanation" className="column-explanation" aria-labelledby="division-hint-title">
        <h2 id="division-hint-title" ref={hintHeading} tabIndex={-1}>{t("columnExplanation")}</h2>
        {draft.broughtDown === null && <p>{t("divisionHintBlock", { block: String(hint.partialDividend) })}</p>}
        <p>{t("divisionHintQuotient", {
          partial: String(hint.partialDividend), divisor: String(exercise.divisor), quotient: String(hint.quotient),
        })}</p>
        <p>{hint.quotient} × {exercise.divisor} = {hint.product}</p>
        <p>{hint.partialDividend} − {hint.product} = {hint.remainder}</p>
      </section>}
    </form>
  );
}
