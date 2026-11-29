import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRegisterSW } from "virtual:pwa-register/react";

import ResponsiveNavigation from "./components/ResponsiveNavigation";
import Header from "./components/Header";
import TaskList from "./components/TaskList";
import SettingsModal from "./components/SettingsModal";
import AboutModal from "./components/AboutModal";
import TodayWidget from "./components/TodayWidget";
import FocusWriteMode from "./components/FocusWriteMode";
import AddTaskModal from "./components/AddTaskModal";
import EditTaskModal from "./components/EditTaskModal";
import { Icons } from "./components/Icons";

import useIndexedDB from "./hooks/useIndexedDB";
import useTheme from "./hooks/useTheme";
import { phasesData, generateTrackerData } from "./data/scheduleData";

const ACTIVE_PHASE_STORAGE_KEY = "sde-tracker-active-phase";
const TEMP_BACKUP_STORAGE_KEY = "sde_temp_backup";

const getInitialActivePhase = () => {
  const fallback = phasesData[0]?.id || "phase1";
  try {
    const saved = localStorage.getItem(ACTIVE_PHASE_STORAGE_KEY);
    if (saved && phasesData.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return fallback;
};

// Pure O(N) merge helper so curriculum updates never overwrite progress or custom tasks
const mergeUserDataWithFreshCurriculum = (userBackup) => {
  const freshCurriculum = generateTrackerData();
  if (!Array.isArray(userBackup) || userBackup.length === 0) {
    return freshCurriculum;
  }

  const backupMap = new Map(userBackup.map((task) => [task.id, task]));
  const freshIds = new Set(freshCurriculum.map((task) => task.id));

  const mergedTasks = freshCurriculum.map((freshTask) => {
    const savedTask = backupMap.get(freshTask.id);
    if (!savedTask) return freshTask;

    return {
      ...freshTask,
      isCompleted: Boolean(savedTask.isCompleted),
      notes: typeof savedTask.notes === "string" ? savedTask.notes : "",
      links: Array.isArray(savedTask.links) ? savedTask.links : [],
    };
  });

  const orphanedTasks = userBackup.filter(
    (savedTask) =>
      savedTask &&
      typeof savedTask.id === "string" &&
      !freshIds.has(savedTask.id) &&
      (savedTask.isCustom ||
        String(savedTask.id).startsWith("custom_") ||
        savedTask.isCompleted ||
        savedTask.notes ||
        (Array.isArray(savedTask.links) && savedTask.links.length > 0))
  );

  return [...mergedTasks, ...orphanedTasks];
};

const App = () => {
  const initialCurriculum = useMemo(() => generateTrackerData(), []);

  const [activePhase, setActivePhase] = useState(getInitialActivePhase);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(false);
  const [focusWriteTaskId, setFocusWriteTaskId] = useState(null);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [sysNotification, setSysNotification] = useState(null);
  const [isUpdateBannerDismissed, setIsUpdateBannerDismissed] = useState(false);

  const [tasks, setTasks, isDbLoaded] = useIndexedDB(
    "sde-tracker-tasks",
    initialCurriculum
  );

  const [theme, toggleTheme] = useTheme();
  const fileInputRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered() {
      console.log("SW Registered");
    },
    onRegisterError(error) {
      console.log("SW registration error", error);
    },
  });

  // Persist active phase so reopening the app returns to where you left off
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_PHASE_STORAGE_KEY, activePhase);
    } catch {
      // Ignore storage quota / privacy errors
    }
  }, [activePhase]);

  // Derive active modal tasks directly from `tasks` to prevent stale snapshots
  const focusWriteTask = useMemo(
    () => (focusWriteTaskId ? tasks.find((t) => t.id === focusWriteTaskId) || null : null),
    [tasks, focusWriteTaskId]
  );

  const editingTask = useMemo(
    () => (editingTaskId ? tasks.find((t) => t.id === editingTaskId) || null : null),
    [tasks, editingTaskId]
  );

  const hasOpenModal = Boolean(
    focusWriteTask || editingTask || isSettingsOpen || isAboutOpen || isAddTaskOpen
  );

  // ============================================================================
  // MODAL, HARDWARE BACK-BUTTON & ESCAPE KEY MANAGEMENT
  // ============================================================================

  const closeAllModals = useCallback(() => {
    setFocusWriteTaskId(null);
    setEditingTaskId(null);
    setIsSettingsOpen(false);
    setIsAboutOpen(false);
    setIsAddTaskOpen(false);
  }, []);

  const pushModalState = useCallback((modalName) => {
    if (window.history.state?.modal !== modalName) {
      window.history.pushState({ modal: modalName }, "");
    }
  }, []);

  const closeActiveModal = useCallback(() => {
    if (window.history.state?.modal) {
      window.history.back();
    } else {
      closeAllModals();
    }
  }, [closeAllModals]);

  useEffect(() => {
    window.addEventListener("popstate", closeAllModals);
    return () => window.removeEventListener("popstate", closeAllModals);
  }, [closeAllModals]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.fullscreenElement) return; // Let browser exit fullscreen first
      if (hasOpenModal) {
        closeActiveModal();
      } else if (sysNotification) {
        setSysNotification(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasOpenModal, closeActiveModal, sysNotification]);

  // Auto-dismiss floating toast notifications
  useEffect(() => {
    if (!sysNotification) return undefined;
    const duration = sysNotification.type === "error" ? 6000 : 3500;
    const timer = setTimeout(() => setSysNotification(null), duration);
    return () => clearTimeout(timer);
  }, [sysNotification]);

  // Reset scroll position when switching phases
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setIsScrolled(false);
  }, [activePhase]);

  const handleOpenFocusWrite = useCallback(
    (task) => {
      if (!task?.id) return;
      pushModalState("focusWrite");
      setFocusWriteTaskId(task.id);
    },
    [pushModalState]
  );

  const handleOpenEditTask = useCallback(
    (task) => {
      if (!task?.id) return;
      pushModalState("editTask");
      setEditingTaskId(task.id);
    },
    [pushModalState]
  );

  const handleOpenSettings = useCallback(() => {
    pushModalState("settings");
    setIsSettingsOpen(true);
  }, [pushModalState]);

  const handleOpenAbout = useCallback(() => {
    pushModalState("about");
    setIsAboutOpen(true);
  }, [pushModalState]);

  const handleOpenAddTask = useCallback(() => {
    pushModalState("addTask");
    setIsAddTaskOpen(true);
  }, [pushModalState]);

  // ============================================================================
  // TASK CRUD & DATA SYNC
  // ============================================================================

  const handleAddNewTask = useCallback(
    (newTask) => {
      setTasks((prev) => [...prev, newTask]);
      if (newTask.phaseId && newTask.phaseId !== activePhase) {
        setActivePhase(newTask.phaseId);
      }
      closeActiveModal();
      setSysNotification({
        type: "success",
        title: "Task Created",
        message: `"${newTask.topic}" added to your workspace.`,
      });
    },
    [setTasks, activePhase, closeActiveModal]
  );

  const handleEditTask = useCallback(
    (updatedTask) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
      );
      closeActiveModal();
      setSysNotification({
        type: "success",
        title: "Task Updated",
        message: "Your custom task changes have been saved.",
      });
    },
    [setTasks, closeActiveModal]
  );

  const handleDeleteTask = useCallback(
    (taskId) => {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSysNotification({
        type: "success",
        title: "Task Deleted",
        message: "The custom task has been permanently removed.",
      });
    },
    [setTasks]
  );

  const handleToggleTask = useCallback(
    (taskId) => {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, isCompleted: !task.isCompleted } : task
        )
      );
    },
    [setTasks]
  );

  const handleUpdateNote = useCallback(
    (taskId, noteText) => {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, notes: noteText } : task
        )
      );
    },
    [setTasks]
  );

  const handleUpdateLinks = useCallback(
    (taskId, linksArray) => {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, links: linksArray } : task
        )
      );
    },
    [setTasks]
  );

  const handleReset = useCallback(() => {
    setTasks(generateTrackerData());
    setSysNotification({
      type: "success",
      title: "Workspace Reset",
      message: "All tasks and notes have been restored to defaults.",
    });
  }, [setTasks]);

  // Restore backup after PWA service worker update
  useEffect(() => {
    if (!isDbLoaded) return;
    let tempBackup = null;
    try {
      tempBackup = sessionStorage.getItem(TEMP_BACKUP_STORAGE_KEY);
    } catch {
      return;
    }
    if (!tempBackup) return;

    try {
      const parsedBackup = JSON.parse(tempBackup);
      if (Array.isArray(parsedBackup) && parsedBackup.length > 0) {
        setTasks(mergeUserDataWithFreshCurriculum(parsedBackup));
        sessionStorage.removeItem(TEMP_BACKUP_STORAGE_KEY);
        setSysNotification({
          type: "success",
          title: "Update Complete",
          message: "Curriculum updated and your progress was safely restored.",
        });
      }
    } catch (e) {
      console.error("Failed to restore backup after update:", e);
    }
  }, [setTasks, isDbLoaded]);

  const handleSafeUpdate = useCallback(() => {
    try {
      if (tasks && tasks.length > 0) {
        sessionStorage.setItem(TEMP_BACKUP_STORAGE_KEY, JSON.stringify(tasks));
      }
    } catch (e) {
      console.error("Failed to store pre-update backup:", e);
    }
    updateServiceWorker(true);
  }, [tasks, updateServiceWorker]);

  // Single-pass progress computation for both overall and per-phase metrics
  const { overallProgress, phaseProgress } = useMemo(() => {
    if (!tasks || tasks.length === 0) {
      return { overallProgress: 0, phaseProgress: {} };
    }

    let totalCompleted = 0;
    const totalsByPhase = {};
    const completedByPhase = {};

    for (const task of tasks) {
      totalsByPhase[task.phaseId] = (totalsByPhase[task.phaseId] || 0) + 1;
      if (task.isCompleted) {
        totalCompleted += 1;
        completedByPhase[task.phaseId] = (completedByPhase[task.phaseId] || 0) + 1;
      }
    }

    const progressMap = {};
    for (const phase of phasesData) {
      const total = totalsByPhase[phase.id] || 0;
      const done = completedByPhase[phase.id] || 0;
      progressMap[phase.id] = total > 0 ? (done / total) * 100 : 0;
    }

    return {
      overallProgress: (totalCompleted / tasks.length) * 100,
      phaseProgress: progressMap,
    };
  }, [tasks]);

  const handleExportData = useCallback(() => {
    const dataStr = JSON.stringify(tasks, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SDE_Transition_Backup_${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Delay revocation slightly so mobile Safari finishes capturing the blob
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    setSysNotification({
      type: "success",
      title: "Backup Saved",
      message: "Progress, custom tasks, notes, and links downloaded.",
    });
  }, [tasks]);

  const handleImportData = useCallback(
    (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const importedTasks = JSON.parse(e.target.result);
          const isValid =
            Array.isArray(importedTasks) &&
            importedTasks.length > 0 &&
            typeof importedTasks[0]?.id === "string" &&
            typeof importedTasks[0]?.phaseId === "string";

          if (isValid) {
            setTasks(mergeUserDataWithFreshCurriculum(importedTasks));
            closeActiveModal();
            setSysNotification({
              type: "success",
              title: "Data Restored",
              message: "Your backup has been restored and synced.",
            });
          } else {
            setSysNotification({
              type: "error",
              title: "Invalid Backup File",
              message: "The selected JSON file does not match the tracker format.",
            });
          }
        } catch {
          setSysNotification({
            type: "error",
            title: "Parse Error",
            message: "Could not read the file. Ensure it is valid JSON.",
          });
        }
        if (fileInputRef.current) fileInputRef.current.value = "";
      };
      reader.readAsText(file);
    },
    [setTasks, closeActiveModal]
  );

  const handleScroll = useCallback((e) => {
    const scrolled = e.currentTarget.scrollTop > 45;
    setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
  }, []);

  if (!isDbLoaded) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-5">
          <div className="relative flex h-14 w-14 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-slate-200 dark:border-slate-800" />
            <div className="absolute inset-0 rounded-full border-t-2 border-indigo-500 animate-spin" />
            <div className="absolute inset-2 rounded-full border-r-2 border-cyan-500 animate-[spin_1.4s_linear_infinite_reverse]" />
          </div>
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tracking-[0.2em] uppercase animate-pulse">
            Initializing Workspace
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-[100dvh] w-full max-w-[100vw] overflow-hidden bg-slate-50 font-sans text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100 selection:bg-indigo-200 dark:selection:bg-indigo-900/50">
      {/* Ambient Background Blobs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-[10%] -top-[10%] h-[48vmin] w-[48vmin] rounded-full bg-blue-400/15 blur-[100px] dark:bg-blue-600/10" />
        <div className="absolute right-0 top-[20%] h-[40vmin] w-[40vmin] rounded-full bg-indigo-400/15 blur-[100px] dark:bg-indigo-600/10" />
        <div className="absolute -bottom-[10%] left-[20%] h-[46vmin] w-[46vmin] rounded-full bg-cyan-400/15 blur-[120px] dark:bg-cyan-600/10" />
      </div>

      <div className="relative z-10 flex h-full w-full min-w-0">
        <ResponsiveNavigation
          activePhase={activePhase}
          setActivePhase={setActivePhase}
          phases={phasesData}
          onProfileClick={handleOpenSettings}
        />

        <main className="relative flex h-[100dvh] min-w-0 flex-1 flex-col overflow-hidden md:ml-72">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-px bg-gradient-to-b from-transparent via-slate-200/80 to-transparent dark:via-slate-800/80 md:block" />

          {/* Unified Scroll Container */}
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="custom-scrollbar relative flex-1 w-full overflow-x-hidden overflow-y-auto scroll-smooth pb-36 md:pb-24"
          >
            <Header
              activePhase={activePhase}
              setActivePhase={setActivePhase}
              phasesData={phasesData}
              overallProgress={overallProgress}
              phaseProgress={phaseProgress}
              onOpenSettings={handleOpenSettings}
              onOpenAbout={handleOpenAbout}
              isScrolled={isScrolled}
              tasks={tasks}
            />

            <div className="mx-auto w-full max-w-4xl px-3.5 sm:px-6 md:px-10 lg:px-12 mt-2 md:mt-4">
              <div className="space-y-5 sm:space-y-7">
                {/* Non-Intrusive PWA Update Banner */}
                {needRefresh && !isUpdateBannerDismissed && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:px-4 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 shadow-sm animate-fade-in">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/25">
                        <Icons.Bolt duotone={false} className="w-4 h-4" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          New tracker update available
                        </p>
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                          Your progress and custom tasks stay safely backed up.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleSafeUpdate}
                        className="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
                      >
                        Update Now
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsUpdateBannerDismissed(true)}
                        aria-label="Dismiss update notice"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Icons.Close className="w-4 h-4" strokeWidth={2.3} />
                      </button>
                    </div>
                  </div>
                )}

                <TodayWidget
                  tasks={tasks}
                  onToggleTask={handleToggleTask}
                  activePhase={activePhase}
                  phasesData={phasesData}
                  onOpenFocusWrite={handleOpenFocusWrite}
                />

                <TaskList
                  tasks={tasks}
                  activePhase={activePhase}
                  onToggleTask={handleToggleTask}
                  onOpenFocusWrite={handleOpenFocusWrite}
                  onEditTask={handleOpenEditTask}
                  onDeleteTask={handleDeleteTask}
                />
              </div>
            </div>
          </div>

          {/* Floating Action Button (Hidden while any modal is active) */}
          {!hasOpenModal && (
            <button
              type="button"
              onClick={handleOpenAddTask}
              className="group fixed z-40 bottom-[calc(88px+env(safe-area-inset-bottom))] right-4 md:bottom-8 md:right-8 inline-flex items-center justify-center gap-2 h-14 w-14 md:w-auto md:px-5 rounded-full text-white bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 hover:from-indigo-500 hover:via-violet-500 hover:to-blue-500 shadow-[0_10px_28px_-6px_rgba(99,102,241,0.55)] hover:shadow-[0_14px_34px_-6px_rgba(99,102,241,0.7)] ring-1 ring-white/20 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer"
              aria-label="Add Custom Task"
              title="Add Custom Task"
            >
              <Icons.Plus
                className="w-6 h-6 transition-transform duration-200 group-hover:rotate-90"
                strokeWidth={2.5}
              />
              <span className="hidden md:inline text-sm font-bold tracking-tight pr-0.5">
                New Task
              </span>
            </button>
          )}

          <input
            type="file"
            accept=".json,application/json"
            ref={fileInputRef}
            onChange={handleImportData}
            className="hidden"
          />
        </main>
      </div>

      {/* Modals */}
      <FocusWriteMode
        task={focusWriteTask}
        isOpen={Boolean(focusWriteTask)}
        onClose={closeActiveModal}
        onUpdateNote={handleUpdateNote}
        onUpdateLinks={handleUpdateLinks}
      />

      <AddTaskModal
        isOpen={isAddTaskOpen}
        onClose={closeActiveModal}
        onAddTask={handleAddNewTask}
        phasesData={phasesData}
        defaultPhase={activePhase}
      />

      <EditTaskModal
        isOpen={Boolean(editingTask)}
        task={editingTask}
        onClose={closeActiveModal}
        onUpdateTask={handleEditTask}
        phasesData={phasesData}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={closeActiveModal}
        onConfirmReset={handleReset}
        onExport={handleExportData}
        onTriggerImport={() => fileInputRef.current?.click()}
        theme={theme}
        onToggleTheme={toggleTheme}
        needRefresh={needRefresh}
        onSafeUpdate={handleSafeUpdate}
      />

      <AboutModal isOpen={isAboutOpen} onClose={closeActiveModal} />

      {/* Portaled Non-Blocking Floating Toast (Always visible above every modal) */}
      {sysNotification &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[250] pointer-events-auto animate-fade-in-up"
          >
            <div
              className={`flex items-start gap-3.5 p-4 rounded-2xl border backdrop-blur-xl shadow-2xl ${
                sysNotification.type === "error"
                  ? "bg-white/95 dark:bg-slate-900/95 border-red-200 dark:border-red-900/60 shadow-red-500/10"
                  : "bg-white/95 dark:bg-slate-900/95 border-emerald-200 dark:border-emerald-900/60 shadow-emerald-500/10"
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                  sysNotification.type === "error"
                    ? "bg-red-50 dark:bg-red-950/50 border-red-100 dark:border-red-900/50 text-red-500"
                    : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-100 dark:border-emerald-900/50 text-emerald-500"
                }`}
              >
                {sysNotification.type === "error" ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                ) : (
                  <Icons.Check className="w-5 h-5" strokeWidth={2.6} />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {sysNotification.title}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {sysNotification.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSysNotification(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Icons.Close className="w-4 h-4" strokeWidth={2.4} />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default App;