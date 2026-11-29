import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { useApp } from "../../app/AppContext";
import { Icon } from "../../components/ui/Icon";
import type { ColumnRepository } from "../../database/columnRepository";
import type { DivisionRepository } from "../../database/divisionRepository";
import type { NotebookOperation } from "../../app/router";
import { operationMessages } from "./columnLabels";

const operations = [
  ["addition", "+", operationMessages.addition],
  ["subtraction", "−", operationMessages.subtraction],
  ["division", "÷", "divisionTitle"],
] as const;

export function ColumnChooser({ repository, division, onChoose }: {
  repository: ColumnRepository;
  division: DivisionRepository;
  onChoose: (operation: NotebookOperation) => void;
}) {
  const { t } = useApp();
  const [pending, setPending] = useState<boolean[]>([]);
  useEffect(() => {
    const reading = liveQuery(() => Promise.all(operations.map(([operation]) =>
      operation === "division" ? division.readOpen() : repository.readOpen(operation))));
    const subscription = reading.subscribe({
      next: (states) => setPending(states.map(({ open }) => !!open)),
      error: () => setPending([]),
    });
    return () => subscription.unsubscribe();
  }, [repository, division]);

  return (
    <section className="column-chooser">
      <h1>{t("columnTitle")}</h1>
      <div className="child-modules">
        {operations.map(([operation, symbol, label], index) => (
          <button type="button" className="module-card" key={operation} onClick={() => onChoose(operation)}>
            <span className="column-operation-symbol" aria-hidden="true">{symbol}</span>
            <span><strong>{t(label)}</strong>
              {pending[index] && <small>{t("resumeLearning")}</small>}
            </span>
            <Icon name="arrow" />
          </button>
        ))}
      </div>
    </section>
  );
}
