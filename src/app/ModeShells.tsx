import { AppShell } from "../components/layout/AppShell";
import { useUnlockedAchievements } from "../database/usePracticeData";
import { ChildAchievements } from "../features/child/ChildAchievements";
import { ChildHome } from "../features/child/ChildHome";
import { ColumnChooser } from "../features/column/ColumnChooser";
import { ColumnPractice } from "../features/column/ColumnPractice";
import type { ColumnController } from "../features/column/ColumnController";
import type { ColumnRepository } from "../database/columnRepository";
import type { ColumnOperation } from "../engine/column/arithmetic";
import type { DivisionRepository } from "../database/divisionRepository";
import type { DivisionController } from "../features/division/DivisionController";
import { DivisionPractice } from "../features/division/DivisionPractice";
import { ParentSummary } from "../features/parent/ParentSummary";
import { MultiplicationMap } from "../features/multiplication/MultiplicationMap";
import { Settings } from "../features/settings/Settings";
import { Achievements } from "../features/statistics/Achievements";
import { ParentAnalytics } from "../features/parent/ParentAnalytics";
import { ParentDiagnosis } from "../features/parent/ParentDiagnosis";
import { ParentHistory } from "../features/parent/ParentHistory";
import { ParentWeakSpots } from "../features/parent/ParentWeakSpots";
import { ParentReadStatus } from "../features/parent/ParentReadStatus";
import { ParentColumnReport } from "../features/parent/ParentColumnReport";
import { ParentDivisionReport } from "../features/parent/ParentDivisionReport";
import { ParentModules } from "../features/parent/ParentModules";
import { Training } from "../features/training/Training";
import { reportOperation, type AppMode, type NotebookOperation, type Route } from "./router";

interface ModeShellProps {
  screen: Route;
  targetPair?: string;
  onSwitchMode: () => void;
}

function AchievementsPage() {
  const { state, error } = useUnlockedAchievements();
  return state ? <Achievements rewards={state} /> : <ParentReadStatus error={error} />;
}

function practice(mode: AppMode, screen: "training" | "weak" | "diagnostic", targetPair?: string, covered = false) {
  return (
    <Training key={`${screen}:${targetPair ?? ""}`}
      mode={screen === "training" ? "adaptive" : screen}
      targetPair={targetPair} covered={covered} appMode={mode} />
  );
}

export function ChildShell({ covered, columns, division, chooseColumn, takeColumnEntry, ...props }: ModeShellProps & {
  covered: boolean;
  columns: Record<ColumnOperation, ColumnController> & { repository: ColumnRepository };
  division: { controller: DivisionController; repository: DivisionRepository };
  chooseColumn: (operation: NotebookOperation) => void;
  takeColumnEntry: (operation: NotebookOperation) => boolean;
}) {
  const { screen, targetPair } = props;
  const operation = screen === "column-addition" ? "addition" : screen === "column-subtraction" ? "subtraction" : null;
  const content = screen === "achievements" ? <ChildAchievements /> :
    screen === "training" || screen === "weak" ? practice("child", screen, targetPair, covered) :
    screen === "columns" ? <ColumnChooser repository={columns.repository} division={division.repository} onChoose={chooseColumn} /> :
    screen === "column-division" ? <DivisionPractice {...division} covered={covered} takeEntry={takeColumnEntry} /> :
    operation ? <ColumnPractice key={operation} controller={columns[operation]} repository={columns.repository}
      operation={operation} covered={covered} takeEntry={takeColumnEntry} /> :
      <ChildHome />;
  return <AppShell mode="child" {...props}>{content}</AppShell>;
}

export function ParentShell(props: ModeShellProps) {
  const { screen, targetPair } = props;
  const operation = reportOperation(screen);
  let content;
  switch (screen) {
    case "training":
    case "weak":
    case "diagnostic":
      content = practice("parent", screen, targetPair);
      break;
    case "results":
      content = <ParentAnalytics />;
      break;
    case "diagnosis":
      content = <ParentDiagnosis />;
      break;
    case "weak-spots":
      content = <ParentWeakSpots />;
      break;
    case "history":
      content = <ParentHistory />;
      break;
    case "map":
      content = <MultiplicationMap />;
      break;
    case "settings":
      content = <Settings />;
      break;
    case "achievements":
      content = <AchievementsPage />;
      break;
    default:
      content = operation === "division" ? <ParentDivisionReport /> :
        operation ? <ParentColumnReport key={operation} operation={operation} /> : <ParentSummary />;
  }
  return <AppShell mode="parent" {...props}>
    <ParentModules operation={operation} settings={screen === "settings"} />
    {content}
  </AppShell>;
}
