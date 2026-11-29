import { liveQuery } from "dexie";
import { useLayoutEffect, useSyncExternalStore } from "react";
import type { NotebookOperation } from "../../app/router";
import type { DivisionRepository } from "../../database/divisionRepository";
import type { DivisionController } from "./DivisionController";

export function useDivisionPractice(
  controller: DivisionController, repository: DivisionRepository, covered: boolean,
  takeEntry: (operation: NotebookOperation) => boolean,
) {
  const view = useSyncExternalStore(controller.subscribe, controller.getSnapshot);

  useLayoutEffect(() => {
    if (covered) return;
    const hash = window.location.hash;
    controller.attach(!document.hidden, () => !document.hidden && window.location.hash === hash);
    let attached = true;
    queueMicrotask(() => {
      if (!attached) return;
      if (takeEntry("division") && !document.hidden) void controller.enter();
      else void controller.load();
    });
    const subscription = liveQuery(() => repository.readOpen()).subscribe({
      next: ({ open }) => { void controller.verifyOwnership(open?.token); },
      error: () => { void controller.verifyOwnership(); },
    });
    const syncVisibility = () => {
      controller.setVisible(!document.hidden);
      if (!document.hidden && controller.getSnapshot().status === "loading") void controller.load();
    };
    const hide = () => controller.setVisible(false);
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("pageshow", syncVisibility);
    window.addEventListener("pagehide", hide);
    return () => {
      attached = false;
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("pageshow", syncVisibility);
      window.removeEventListener("pagehide", hide);
      void controller.detach();
    };
  }, [controller, repository, covered, takeEntry]);

  const { status, busy, hintOpen, rowFeedback, session } = view;
  const phase = session?.draft?.phase;
  useLayoutEffect(() => {
    if (covered || status !== "active" || busy || hintOpen) return;
    controller.reveal();
    return () => controller.conceal();
  }, [controller, covered, status, busy, hintOpen, rowFeedback, session?.id, session?.examples.length, phase]);

  return view;
}
