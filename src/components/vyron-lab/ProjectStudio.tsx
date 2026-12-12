import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Download,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormattedOutput } from './FormattedOutput';
import { requestLabChat } from './labApi';
import { copyTextToClipboard, downloadTextFile } from './types';

type TaskStatus = 'todo' | 'in_progress' | 'done';
type TaskPriority = 'low' | 'medium' | 'high';
type ProjectTab = 'tasks' | 'notes';
type StatusFilter = 'all' | TaskStatus;

interface LabTask {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  createdAt: string;
}

interface LabProject {
  id: string;
  name: string;
  stack: string;
  summary: string;
  notes: string;
  tasks: LabTask[];
  updatedAt: string;
}

const STORAGE_KEY = 'vyron_ai_lab_projects_v1';

const STATUS_META: Record<TaskStatus, { label: string; next: TaskStatus; textClass: string }> = {
  todo: { label: 'To Do', next: 'in_progress', textClass: 'text-slate-300' },
  in_progress: { label: 'In Progress', next: 'done', textClass: 'text-blue-300' },
  done: { label: 'Done', next: 'todo', textClass: 'text-emerald-300' },
};

const PRIORITY_META: Record<TaskPriority, { label: string; textClass: string }> = {
  high: { label: 'High', textClass: 'text-rose-300' },
  medium: { label: 'Medium', textClass: 'text-amber-300' },
  low: { label: 'Low', textClass: 'text-slate-400' },
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createStarterProject(): LabProject {
  const now = new Date().toISOString();
  return {
    id: 'starter-blueprint',
    name: 'Client Portal Release',
    stack: 'React, TypeScript, Express, Tailwind CSS',
    summary: 'Scoped engineering plan and task tracker stored exclusively inside Vyron AI Lab.',
    notes: [
      '## Goals',
      '- Ship a clean responsive overview screen with isolated module styling.',
      '- Keep API request handling predictable with clear error feedback.',
      '',
      '## Architecture Notes',
      '- Reuse existing backend endpoints rather than duplicating server logic.',
      '- Validate form payloads before sending mutations.',
    ].join('\n'),
    tasks: [
      {
        id: 'task-1',
        title: 'Define component hierarchy and isolated state boundaries',
        status: 'done',
        priority: 'high',
        createdAt: now,
      },
      {
        id: 'task-2',
        title: 'Document error and empty states for network requests',
        status: 'in_progress',
        priority: 'medium',
        createdAt: now,
      },
      {
        id: 'task-3',
        title: 'Verify keyboard navigation and mobile drawer layout',
        status: 'todo',
        priority: 'medium',
        createdAt: now,
      },
      {
        id: 'task-4',
        title: 'Export final release checklist as Markdown',
        status: 'todo',
        priority: 'low',
        createdAt: now,
      },
    ],
    updatedAt: now,
  };
}

function loadStoredProjects(): LabProject[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createStarterProject()];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [createStarterProject()];
    const valid = parsed.filter(
      (item): item is LabProject =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        Array.isArray(item.tasks),
    );
    return valid.length > 0 ? valid : [createStarterProject()];
  } catch {
    return [createStarterProject()];
  }
}

function buildMarkdownExport(project: LabProject): string {
  const lines = [
    `# ${project.name}`,
    '',
    project.stack ? `**Stack:** ${project.stack}` : '',
    project.summary ? `${project.summary}` : '',
    '',
    '## Tasks',
    ...project.tasks.map((task) => {
      const box = task.status === 'done' ? '[x]' : task.status === 'in_progress' ? '[-]' : '[ ]';
      return `- ${box} ${task.title} (${PRIORITY_META[task.priority].label} priority · ${STATUS_META[task.status].label})`;
    }),
    '',
    '## Architecture & Brief',
    project.notes || '_No notes written yet._',
  ];
  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'vyron-project'
  );
}

const StatusIcon: React.FC<{ status: TaskStatus }> = ({ status }) => {
  if (status === 'done') return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
  if (status === 'in_progress') return <Clock className="w-4 h-4 text-blue-400 shrink-0" />;
  return <Circle className="w-4 h-4 text-slate-400 shrink-0" />;
};

export const ProjectStudio: React.FC = () => {
  const [projects, setProjects] = useState<LabProject[]>(() => loadStoredProjects());
  const [activeId, setActiveId] = useState<string>(() => loadStoredProjects()[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<ProjectTab>('tasks');

  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectStack, setNewProjectStack] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [notesView, setNotesView] = useState<'write' | 'read'>('write');
  const [planFocus, setPlanFocus] = useState('');
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<{ text: string; modelUsed: string; isFallback: boolean } | null>(
    null,
  );
  const [planError, setPlanError] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // Ignore quota or restricted storage failures without breaking editing.
    }
  }, [projects]);

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeId) ?? projects[0] ?? null,
    [projects, activeId],
  );

  useEffect(() => {
    if (activeProject && activeProject.id !== activeId) {
      setActiveId(activeProject.id);
    }
  }, [activeProject, activeId]);

  const updateActiveProject = (updater: (project: LabProject) => LabProject) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((project) =>
        project.id === activeProject.id
          ? { ...updater(project), updatedAt: new Date().toISOString() }
          : project,
      ),
    );
  };

  const handleCreateProject = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const created: LabProject = {
      id: makeId('proj'),
      name: trimmed,
      stack: newProjectStack.trim(),
      summary: '',
      notes: '',
      tasks: [],
      updatedAt: now,
    };
    setProjects((prev) => [created, ...prev]);
    setActiveId(created.id);
    setNewProjectName('');
    setNewProjectStack('');
    setIsCreating(false);
    setGeneratedPlan(null);
    setPlanError(null);
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => prev.filter((item) => item.id !== projectId));
    setConfirmDeleteId(null);
    setGeneratedPlan(null);
    setPlanError(null);
  };

  const handleAddTask = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = taskTitle.trim();
    if (!trimmed || !activeProject) return;
    const task: LabTask = {
      id: makeId('task'),
      title: trimmed,
      status: 'todo',
      priority: taskPriority,
      createdAt: new Date().toISOString(),
    };
    updateActiveProject((project) => ({
      ...project,
      tasks: [task, ...project.tasks],
    }));
    setTaskTitle('');
  };

  const handleUpdateTaskStatus = (taskId: string, nextStatus: TaskStatus) => {
    updateActiveProject((project) => ({
      ...project,
      tasks: project.tasks.map((task) => (task.id === taskId ? { ...task, status: nextStatus } : task)),
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    updateActiveProject((project) => ({
      ...project,
      tasks: project.tasks.filter((task) => task.id !== taskId),
    }));
  };

  const handleCopyMarkdown = async () => {
    if (!activeProject) return;
    const ok = await copyTextToClipboard(buildMarkdownExport(activeProject));
    if (ok) {
      setCopiedMarkdown(true);
      window.setTimeout(() => setCopiedMarkdown(false), 1600);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!activeProject) return;
    downloadTextFile(`${slugifyName(activeProject.name)}.md`, buildMarkdownExport(activeProject), 'text/markdown;charset=utf-8');
  };

  const handleDownloadJson = () => {
    if (!activeProject) return;
    downloadTextFile(`${slugifyName(activeProject.name)}.json`, JSON.stringify(activeProject, null, 2), 'application/json;charset=utf-8');
  };

  const handleGeneratePlan = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeProject || isGeneratingPlan) return;

    setIsGeneratingPlan(true);
    setPlanError(null);

    const existingTasks =
      activeProject.tasks.length > 0
        ? activeProject.tasks.map((t) => `- [${t.status}] ${t.title} (${t.priority})`).join('\n')
        : 'None yet';

    const prompt = [
      `Project: ${activeProject.name}`,
      activeProject.stack ? `Stack: ${activeProject.stack}` : '',
      activeProject.summary ? `Summary: ${activeProject.summary}` : '',
      `Existing tasks:\n${existingTasks}`,
      planFocus.trim() ? `Focus area: ${planFocus.trim()}` : 'Produce a practical technical plan with architecture sections, milestones, and key risks.',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const response = await requestLabChat({
        message: prompt,
        answerMode: 'pro',
        systemInstruction:
          'You are a pragmatic software architect. Return a crisp Markdown engineering plan with short headings, concrete deliverables, and edge cases to verify. Avoid fluff.',
      });
      setGeneratedPlan({
        text: response.text,
        modelUsed: response.modelUsed,
        isFallback: response.isFallback,
      });
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : 'Unable to generate technical plan.');
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const filteredTasks = useMemo(() => {
    if (!activeProject) return [];
    const query = searchQuery.trim().toLowerCase();
    return activeProject.tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (query && !task.title.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [activeProject, statusFilter, searchQuery]);

  const totalTasks = activeProject?.tasks.length ?? 0;
  const doneTasks = activeProject?.tasks.filter((task) => task.status === 'done').length ?? 0;
  const completionPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[276px_minmax(0,1fr)] gap-5 items-start">
      <aside className="vlab-panel overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 vlab-hairline-b">
          <span className="text-sm font-medium text-white">Projects</span>
          <button
            type="button"
            onClick={() => setIsCreating((prev) => !prev)}
            className="vlab-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{isCreating ? 'Cancel' : 'New'}</span>
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreateProject} className="p-3.5 vlab-hairline-b bg-slate-950/55 space-y-2.5">
            <input
              type="text"
              value={newProjectName}
              onChange={(event) => setNewProjectName(event.target.value)}
              placeholder="Project title"
              aria-label="New project title"
              required
              className="vlab-input w-full px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newProjectStack}
              onChange={(event) => setNewProjectStack(event.target.value)}
              placeholder="Tech stack (optional)"
              aria-label="New project tech stack"
              className="vlab-input w-full px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="vlab-btn-primary w-full py-2 rounded-lg text-xs whitespace-nowrap cursor-pointer"
            >
              Create project
            </button>
          </form>
        )}

        <div className="p-2.5 space-y-1 max-h-[440px] overflow-y-auto">
          {projects.length === 0 ? (
            <p className="text-xs text-slate-400 px-2.5 py-4 text-center">No projects yet. Create one above.</p>
          ) : (
            projects.map((project) => {
              const completed = project.tasks.filter((t) => t.status === 'done').length;
              const isSelected = activeProject?.id === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  data-active={isSelected}
                  onClick={() => {
                    setActiveId(project.id);
                    setConfirmDeleteId(null);
                    setGeneratedPlan(null);
                    setPlanError(null);
                  }}
                  className="vlab-nav-item w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{project.name}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {project.stack || 'No stack specified'}
                    </div>
                  </div>
                  <span className="vlab-mono text-[11px] text-slate-400 shrink-0">
                    {completed}/{project.tasks.length}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-3 vlab-hairline-t text-[11px] text-slate-500">
          Stored locally in this browser under an isolated Vyron AI Lab key.
        </div>
      </aside>

      {!activeProject ? (
        <section className="vlab-panel p-10 text-center space-y-3">
          <h2 className="text-base font-semibold text-white">No project selected</h2>
          <p className="text-sm text-slate-400">Create a local workspace project to track tasks and technical notes.</p>
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="vlab-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New project</span>
          </button>
        </section>
      ) : (
        <section className="vlab-panel overflow-hidden">
          <div className="p-4 sm:p-6 vlab-hairline-b space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="flex-1 min-w-0 space-y-2">
                <input
                  type="text"
                  value={activeProject.name}
                  onChange={(event) => updateActiveProject((p) => ({ ...p, name: event.target.value }))}
                  aria-label="Project title"
                  className="w-full bg-transparent text-lg sm:text-xl font-semibold text-white focus:outline-none border-b border-transparent focus:border-indigo-400/60 pb-0.5"
                />
                <input
                  type="text"
                  value={activeProject.stack}
                  onChange={(event) => updateActiveProject((p) => ({ ...p, stack: event.target.value }))}
                  placeholder="Add tech stack (e.g. React, Node.js, PostgreSQL)"
                  aria-label="Project stack"
                  className="w-full bg-transparent text-xs text-slate-400 placeholder:text-slate-600 focus:outline-none border-b border-transparent focus:border-slate-700 pb-0.5"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyMarkdown()}
                  className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedMarkdown ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMarkdown ? 'Copied' : 'Copy MD'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.md</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="vlab-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.json</span>
                </button>
                {confirmDeleteId === activeProject.id ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(activeProject.id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/20 border border-rose-400/45 text-rose-200 hover:bg-rose-500/30 whitespace-nowrap cursor-pointer"
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="vlab-btn-secondary px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeProject.id)}
                    className="vlab-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
                    aria-label="Delete project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="vlab-tabular">
                  {doneTasks} of {totalTasks} completed · Saved locally
                </span>
                <span className="vlab-mono text-slate-300">{completionPercent}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-[width] duration-300"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>

            <div className="vlab-segment inline-grid grid-cols-2 gap-1" role="tablist" aria-label="Project workspace tab">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tasks'}
                data-active={activeTab === 'tasks'}
                onClick={() => setActiveTab('tasks')}
                className="vlab-segment-btn px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Tasks
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'notes'}
                data-active={activeTab === 'notes'}
                onClick={() => setActiveTab('notes')}
                className="vlab-segment-btn px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Architecture & Brief
              </button>
            </div>
          </div>

          {activeTab === 'tasks' ? (
            <div className="p-4 sm:p-6 space-y-5">
              <form onSubmit={handleAddTask} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(event) => setTaskTitle(event.target.value)}
                  placeholder="Add an actionable task..."
                  aria-label="Task title"
                  className="vlab-input flex-1 px-3.5 py-2 text-sm"
                />
                <select
                  value={taskPriority}
                  onChange={(event) => setTaskPriority(event.target.value as TaskPriority)}
                  aria-label="Task priority"
                  className="vlab-input px-3 py-2 text-xs sm:w-36 cursor-pointer"
                >
                  <option value="high">High priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="low">Low priority</option>
                </select>
                <button
                  type="submit"
                  disabled={!taskTitle.trim()}
                  className="vlab-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add task</span>
                </button>
              </form>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="vlab-segment inline-flex flex-wrap gap-1 w-fit" role="group" aria-label="Filter tasks by status">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'todo', label: 'To Do' },
                      { id: 'in_progress', label: 'In Progress' },
                      { id: 'done', label: 'Done' },
                    ] as const
                  ).map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      data-active={statusFilter === filter.id}
                      onClick={() => setStatusFilter(filter.id)}
                      className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Filter tasks..."
                    aria-label="Filter tasks"
                    className="vlab-input w-full pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/85 bg-slate-950/45 overflow-hidden">
                {filteredTasks.length === 0 ? (
                  <div className="px-4 py-10 text-center text-xs text-slate-400">
                    {activeProject.tasks.length === 0
                      ? 'No tasks in this project yet.'
                      : 'No tasks match the current filter.'}
                  </div>
                ) : (
                  <ul>
                    {filteredTasks.map((task, idx) => (
                      <li
                        key={task.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 ${
                          idx < filteredTasks.length - 1 ? 'vlab-hairline-b' : ''
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateTaskStatus(task.id, STATUS_META[task.status].next)}
                            aria-label={`Change status for ${task.title}`}
                            title="Cycle task status"
                            className="mt-0.5 sm:mt-0 cursor-pointer hover:opacity-85 transition-opacity"
                          >
                            <StatusIcon status={task.status} />
                          </button>
                          <span
                            className={`text-sm break-words ${
                              task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-100'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-3 pl-7 sm:pl-0 shrink-0">
                          <span className={`text-xs font-medium whitespace-nowrap ${PRIORITY_META[task.priority].textClass}`}>
                            {PRIORITY_META[task.priority].label}
                          </span>
                          <span className="text-slate-700" aria-hidden="true">
                            ·
                          </span>
                          <select
                            value={task.status}
                            onChange={(event) => handleUpdateTaskStatus(task.id, event.target.value as TaskStatus)}
                            aria-label={`Status for ${task.title}`}
                            className={`bg-transparent text-xs font-medium focus:outline-none cursor-pointer ${STATUS_META[task.status].textClass}`}
                          >
                            <option value="todo" className="bg-[#0b1120] text-slate-200">
                              To Do
                            </option>
                            <option value="in_progress" className="bg-[#0b1120] text-blue-200">
                              In Progress
                            </option>
                            <option value="done" className="bg-[#0b1120] text-emerald-200">
                              Done
                            </option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="text-slate-500 hover:text-rose-300 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-6 space-y-5">
              <div className="space-y-2">
                <label htmlFor="vlab-project-summary" className="block text-xs font-medium text-slate-300">
                  Short Summary
                </label>
                <input
                  id="vlab-project-summary"
                  type="text"
                  value={activeProject.summary}
                  onChange={(event) => updateActiveProject((p) => ({ ...p, summary: event.target.value }))}
                  placeholder="One-line overview of what this project delivers"
                  className="vlab-input w-full px-3.5 py-2 text-sm"
                />
              </div>

              <form
                onSubmit={handleGeneratePlan}
                className="rounded-xl border border-slate-800/85 bg-slate-950/50 p-3.5 space-y-3"
              >
                <div className="text-xs font-medium text-slate-200">Draft Technical Plan with Vyron AI</div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={planFocus}
                    onChange={(event) => setPlanFocus(event.target.value)}
                    placeholder="Optional focus (e.g. API endpoints, deployment milestones, auth flow)"
                    aria-label="Plan focus"
                    className="vlab-input flex-1 px-3.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={isGeneratingPlan}
                    className="vlab-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isGeneratingPlan ? 'Drafting...' : 'Generate Plan'}</span>
                  </button>
                </div>

                {planError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{planError}</span>
                  </div>
                )}

                {generatedPlan && (
                  <div className="rounded-xl border border-indigo-400/30 bg-[#070d1a] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 vlab-hairline-b pb-2.5">
                      <span className="text-xs text-slate-300">
                        Draft ready · <span className="vlab-mono text-slate-400">{generatedPlan.modelUsed}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateActiveProject((p) => ({
                              ...p,
                              notes: p.notes.trim() ? `${p.notes.trim()}\n\n${generatedPlan.text}` : generatedPlan.text,
                            }));
                            setGeneratedPlan(null);
                          }}
                          className="vlab-btn-secondary px-2.5 py-1 rounded-md text-xs whitespace-nowrap cursor-pointer"
                        >
                          Append to notes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateActiveProject((p) => ({ ...p, notes: generatedPlan.text }));
                            setGeneratedPlan(null);
                          }}
                          className="vlab-btn-primary px-2.5 py-1 rounded-md text-xs whitespace-nowrap cursor-pointer"
                        >
                          Replace notes
                        </button>
                        <button
                          type="button"
                          onClick={() => setGeneratedPlan(null)}
                          className="text-xs text-slate-400 hover:text-white px-1 cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>

                    {generatedPlan.isFallback && (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <span>Fallback output returned by the backend because live generation was unavailable.</span>
                      </div>
                    )}

                    <div className="max-h-72 overflow-y-auto pr-1">
                      <FormattedOutput text={generatedPlan.text} />
                    </div>
                  </div>
                )}
              </form>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="vlab-project-notes" className="text-xs font-medium text-slate-300">
                    Markdown Notes
                  </label>
                  <div className="vlab-segment inline-grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-active={notesView === 'write'}
                      onClick={() => setNotesView('write')}
                      className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      Write
                    </button>
                    <button
                      type="button"
                      data-active={notesView === 'read'}
                      onClick={() => setNotesView('read')}
                      className="vlab-segment-btn px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      Read
                    </button>
                  </div>
                </div>

                {notesView === 'write' ? (
                  <textarea
                    id="vlab-project-notes"
                    value={activeProject.notes}
                    onChange={(event) => updateActiveProject((p) => ({ ...p, notes: event.target.value }))}
                    rows={12}
                    placeholder="Capture architecture decisions, endpoints, edge cases, and release steps..."
                    className="vlab-input vlab-mono w-full px-4 py-3 text-xs leading-6 resize-y"
                  />
                ) : (
                  <div className="rounded-xl border border-slate-800/85 bg-slate-950/50 p-4 min-h-[260px]">
                    {activeProject.notes.trim() ? (
                      <FormattedOutput text={activeProject.notes} />
                    ) : (
                      <p className="text-xs text-slate-500">No notes written yet.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
