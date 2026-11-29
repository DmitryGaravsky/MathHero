import { useApp } from "../../app/AppContext";
import { columnReportRoutes, routeHref, type NotebookOperation } from "../../app/router";
import { operationMessages } from "../column/columnLabels";

export function ParentModules({ operation, settings }: { operation?: NotebookOperation; settings: boolean }) {
  const { t } = useApp();
  return <div role="navigation" className="report-links parent-module-links" aria-label={t("parentModules")}>
    <a className="button secondary" href={routeHref("parent", "home")} tabIndex={0}
      aria-current={!operation && !settings ? "true" : undefined}>{t("childTables")}</a>
    <a className="button secondary" href={routeHref("parent", columnReportRoutes[operation ?? "addition"])} tabIndex={0}
      aria-current={operation ? "true" : undefined}>{t("columnTitle")}</a>
  </div>;
}

const notebookMessages = { ...operationMessages, division: "divisionTitle" } as const;

export function ParentNotebookOperations({ operation }: { operation: NotebookOperation }) {
  const { t } = useApp();
  return <nav className="report-links parent-notebook-operations" aria-label={t("columnChooseOperation")}>
    {(["addition", "subtraction", "division"] as const).map((choice) =>
      <a className="button secondary" key={choice} href={routeHref("parent", columnReportRoutes[choice])}
        aria-current={operation === choice ? "page" : undefined}>{t(notebookMessages[choice])}</a>)}
  </nav>;
}
