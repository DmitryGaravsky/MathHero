import type { CSSProperties, RefCallback } from "react";
import { useApp } from "../../app/AppContext";
import { divisionDigits, divisionPlaces, type DivisionExercise, type DivisionPlace, type FirstBlock } from "../../engine/division/arithmetic";
import {
  activeDivisionPlace, divisionRow, nextDivisionPlace, type DivisionDraft, type DivisionField, type DivisionInput,
} from "../../engine/division/draft";
import type { DivisionController } from "./DivisionController";
import { fieldLabels, placeLabels } from "./divisionLabels";

function digits(value: string) {
  return [...value].map((digit, index) => <span key={index}>{digit}</span>);
}

export function DivisionNotebook({ controller, exercise, draft, editing, canBring, fieldRef, sourceRef, selectBlock }: {
  controller: DivisionController;
  exercise: DivisionExercise;
  draft: DivisionDraft;
  editing: boolean;
  canBring: boolean;
  fieldRef: (field: DivisionField) => RefCallback<HTMLButtonElement>;
  sourceRef: (place: DivisionPlace) => RefCallback<HTMLButtonElement>;
  selectBlock: (width: FirstBlock) => void;
}) {
  const { t } = useApp();
  const source = divisionDigits(exercise);
  const { place: currentPlace } = divisionRow(exercise, draft);
  const cue = activeDivisionPlace(exercise, draft);
  const nextPlace = nextDivisionPlace(draft);
  const showFirstBlock = draft.broughtDown === null;
  const rows = draft.phase === "answering" || draft.phase === "incorrect"
    ? [...draft.passed, { input: draft.input, place: currentPlace }]
    : draft.passed;

  function entry(field: DivisionField, input: DivisionInput, current: boolean, row: number, column: string) {
    const value = String(input[field] ?? "");
    const label = t("divisionEntry", { field: t(fieldLabels[field]), value: value || t("columnEmpty") });
    const style = { gridRow: row, gridColumn: column, "--entry-digits": Math.max(1, value.length) } as CSSProperties;
    if (!current) return (
      <span className="division-value" style={style} aria-label={label} role="img" data-entry={field}>{digits(value)}</span>
    );
    const selected = draft.phase === "answering" && input.activeField === field;
    return (
      <button type="button" ref={fieldRef(field)} className="division-value division-entry" style={style}
        data-entry={field} data-mismatch={draft.feedback === field} aria-current={selected ? "step" : undefined}
        aria-label={label} disabled={!editing} onFocus={() => {
          if (controller.getSnapshot().session?.draft?.input.activeField !== field) {
            controller.edit({ type: "select-field", field });
          }
        }} onClick={() => controller.edit({ type: "select-field", field })}>
        {digits(value)}
      </button>
    );
  }

  return (
    <div className="division-notebook" role="group"
      aria-label={t("divisionProblem", { dividend: String(exercise.dividend), divisor: String(exercise.divisor) })}>
      {cue !== null && <span aria-hidden="true" className="division-guide" data-place={cue}
        style={{ gridColumn: cue + 3, gridRow: `1 / ${rows.length * 2 + 2}` }} />}
      {showFirstBlock && draft.input.firstBlock === 2 && (
        <span aria-hidden="true" className="division-bracket" data-mismatch={draft.feedback === "firstBlock"} />
      )}
      {divisionPlaces.map((place) => {
        const digit = String(source[place]);
        const style = { gridColumn: place + 3, gridRow: 1 };
        const block = showFirstBlock && place < 2 && draft.phase !== "bring-down";
        if (!block && place !== nextPlace) return <span key={place} className="division-source" style={style}>{digit}</span>;
        const width = (place + 1) as FirstBlock;
        return (
          <button key={place} type="button" ref={sourceRef(place)} className="division-source" style={style}
            disabled={block ? !editing : !canBring}
            data-mismatch={block && draft.feedback === "firstBlock" && draft.input.firstBlock === width}
            aria-pressed={block ? draft.input.firstBlock === width : undefined}
            aria-label={t(block ? "divisionSelectBlock" : "divisionBringDigit", {
              block: source.slice(0, width).join(""), digit, place: t(placeLabels[place]),
            })}
            onClick={() => {
              if (block) selectBlock(width);
              else void controller.act({ type: "bring-down", place });
            }}>
            {digit}
          </button>
        );
      })}
      <span className="division-divisor">{exercise.divisor}</span>
      <div className="division-quotient" role="group" aria-label={t("divisionQuotient")}>
        {rows.map(({ place, input }, index) => (
          <div key={index}>
            {entry("quotient", input, index === draft.passed.length, 1, String(place - input.firstBlock + 2))}
          </div>
        ))}
      </div>
      {rows.map(({ place, input }, index) => {
        const row = index * 2 + 2;
        const current = index === draft.passed.length;
        const end = place + 3;
        const start = Math.min(end - Math.max(input.product.length, 1) + 1,
          index === 0 ? 3 : end - rows[index - 1]!.input.remainder.length);
        return (
          <div className="division-step" key={index} role="group" aria-label={t("divisionStep", { step: String(index + 1) })}>
            {index > 0 && <span className="division-source division-brought" style={{ gridColumn: end, gridRow: row - 1 }}
              aria-label={t("divisionBrought", { digit: String(source[place]) })} role="img">{source[place]}</span>}
            <span className="division-minus" aria-hidden="true" style={{ gridColumn: start - 1, gridRow: row }}>−</span>
            {entry("product", input, current, row, `${end - 1} / ${end + 1}`)}
            <span className="division-rule" aria-hidden="true" style={{ gridColumn: `${start} / ${end + 1}`, gridRow: row }} />
            {entry("remainder", input, current, row + 1, `${end - 1} / ${end + 1}`)}
            {divisionPlaces.filter((mark) => input.marks[mark]).map((mark) => (
              <span key={mark} className="division-note" role="img" aria-label={t("divisionMark", { place: t(placeLabels[mark]) })}
                style={{ gridColumn: mark + 3, gridRow: row }}>•</span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
