import { useState, useCallback, useMemo } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { MitarbeiterDialog } from '@/components/dialogs/MitarbeiterDialog';
import { TagesplanungDialog } from '@/components/dialogs/TagesplanungDialog';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import type { Mitarbeiter, Tagesplanung } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  IconCalendar,
  IconUsers,
  IconPlus,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClipboardList,
  IconCircleCheck,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Datum wählen' },
  { label: 'Mitarbeiter' },
  { label: 'Aufgaben' },
  { label: 'Zusammenfassung' },
];

function todayIso(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export default function TagesplanErstellenPage() {
  // --- Step state (1-based) ---
  const [currentStep, setCurrentStep] = useState(1);

  // --- Step 1 ---
  const [selectedDate, setSelectedDate] = useState<string>(todayIso());

  // --- Step 2 ---
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<string>>(new Set());
  const [mitarbeiterDialogOpen, setMitarbeiterDialogOpen] = useState(false);

  // --- Step 3 ---
  // Map: employeeId -> Tagesplanung[]  (records created in this session)
  const [sessionTasks, setSessionTasks] = useState<Record<string, Tagesplanung[]>>({});
  // Which employee sections are expanded
  const [expandedEmployees, setExpandedEmployees] = useState<Set<string>>(new Set());
  // Dialog state: which employee we're adding a task for
  const [addTaskForEmployee, setAddTaskForEmployee] = useState<string | null>(null);

  // --- Data ---
  const { mitarbeiter, aufgabenkategorien, tagesplanung, loading, error, fetchAll } = useDashboardData();

  // Compute existing task counts per employee for the selected date
  const existingCountByEmployee = useMemo(() => {
    const counts: Record<string, number> = {};
    tagesplanung.forEach((t) => {
      if (t.fields.datum === selectedDate) {
        const empId = extractRecordId(t.fields.mitarbeiter_ref);
        if (empId) {
          counts[empId] = (counts[empId] ?? 0) + 1;
        }
      }
    });
    return counts;
  }, [tagesplanung, selectedDate]);

  // Total tasks created in this session
  const totalSessionTasks = useMemo(() => {
    return Object.values(sessionTasks).reduce((sum, tasks) => sum + tasks.length, 0);
  }, [sessionTasks]);

  // Selected employees as array (ordered)
  const selectedEmployees = useMemo<Mitarbeiter[]>(() => {
    return mitarbeiter.filter((m) => selectedEmployeeIds.has(m.record_id));
  }, [mitarbeiter, selectedEmployeeIds]);

  // Toggle employee selection
  const toggleEmployee = useCallback((id: string) => {
    setSelectedEmployeeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const toggleExpanded = useCallback((id: string) => {
    setExpandedEmployees((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleReset = () => {
    setCurrentStep(1);
    setSelectedDate(todayIso());
    setSelectedEmployeeIds(new Set());
    setSessionTasks({});
    setExpandedEmployees(new Set());
    setAddTaskForEmployee(null);
  };

  // Step 1: existing task summary for the chosen date
  const existingTasksForDate = useMemo(() => {
    return tagesplanung.filter((t) => t.fields.datum === selectedDate);
  }, [tagesplanung, selectedDate]);

  // Employees that already have tasks on the selected date
  const plannedEmployeeNames = useMemo(() => {
    const ids = new Set(
      existingTasksForDate.map((t) => extractRecordId(t.fields.mitarbeiter_ref)).filter(Boolean)
    );
    return mitarbeiter
      .filter((m) => ids.has(m.record_id))
      .map((m) => `${m.fields.vorname ?? ''} ${m.fields.nachname ?? ''}`.trim());
  }, [existingTasksForDate, mitarbeiter]);

  return (
    <IntentWizardShell
      title="Tagesplan erstellen"
      subtitle="Plane den Arbeitstag für dein Team in einem Schritt."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── STEP 1: Datum wählen ── */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-6 space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <IconCalendar size={20} className="text-primary" />
              <h2 className="text-base font-semibold">Für welches Datum planst du?</h2>
            </div>
            <div className="max-w-xs">
              <label className="block text-sm font-medium text-muted-foreground mb-1.5">
                Datum
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </div>

            {/* Summary of existing tasks for this date */}
            {selectedDate && (
              <div className="rounded-xl bg-muted/50 border p-4 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Bereits geplant für diesen Tag
                </p>
                {existingTasksForDate.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Noch keine Aufgaben geplant.</p>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm">
                      <span className="font-semibold text-foreground">{existingTasksForDate.length}</span>{' '}
                      Aufgabe{existingTasksForDate.length !== 1 ? 'n' : ''} für{' '}
                      <span className="font-semibold text-foreground">{plannedEmployeeNames.length}</span>{' '}
                      Mitarbeiter{plannedEmployeeNames.length !== 1 ? '' : 'in'}
                    </p>
                    {plannedEmployeeNames.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {plannedEmployeeNames.map((name) => (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5"
                          >
                            <IconCheck size={11} />
                            {name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => setCurrentStep(2)}
              disabled={!selectedDate}
              className="gap-2"
            >
              Weiter
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 2: Mitarbeiter auswählen ── */}
      {currentStep === 2 && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <IconUsers size={20} className="text-primary" />
                <h2 className="text-base font-semibold">Mitarbeiter auswählen</h2>
              </div>
              {selectedEmployeeIds.size > 0 && (
                <Badge variant="secondary" className="shrink-0">
                  {selectedEmployeeIds.size} ausgewählt
                </Badge>
              )}
            </div>

            <p className="text-sm text-muted-foreground -mt-1">
              Klicke auf Mitarbeiter, um sie für die Planung am{' '}
              <span className="font-medium text-foreground">
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('de-DE', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>{' '}
              auszuwählen.
            </p>

            {/* Multi-select employee list */}
            <div className="space-y-2">
              {mitarbeiter.map((m) => {
                const isSelected = selectedEmployeeIds.has(m.record_id);
                const existingCount = existingCountByEmployee[m.record_id] ?? 0;
                const fullName = `${m.fields.vorname ?? ''} ${m.fields.nachname ?? ''}`.trim();
                const subtitle = m.fields.rolle?.label ?? m.fields.abteilung ?? '';
                return (
                  <button
                    key={m.record_id}
                    onClick={() => toggleEmployee(m.record_id)}
                    className={`w-full text-left flex items-center gap-3 p-4 rounded-xl border transition-colors overflow-hidden ${
                      isSelected
                        ? 'bg-primary/5 border-primary/40 ring-1 ring-primary/20'
                        : 'bg-card hover:bg-accent hover:border-primary/20'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {isSelected ? (
                        <IconCheck size={16} stroke={2.5} />
                      ) : (
                        (m.fields.vorname?.[0] ?? '?').toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{fullName || 'Unbekannt'}</p>
                      {subtitle && (
                        <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
                      )}
                    </div>
                    {existingCount > 0 && (
                      <span className="text-xs text-muted-foreground shrink-0">
                        {existingCount} Aufgabe{existingCount !== 1 ? 'n' : ''} vorhanden
                      </span>
                    )}
                  </button>
                );
              })}

              {mitarbeiter.length === 0 && (
                <div className="text-center py-10 text-muted-foreground">
                  <IconUsers size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Noch keine Mitarbeiter angelegt.</p>
                </div>
              )}
            </div>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setMitarbeiterDialogOpen(true)}
            >
              <IconPlus size={16} />
              Neuer Mitarbeiter
            </Button>

            <MitarbeiterDialog
              open={mitarbeiterDialogOpen}
              onClose={() => setMitarbeiterDialogOpen(false)}
              onSubmit={async (fields) => {
                await LivingAppsService.createMitarbeiterEntry(fields);
                await fetchAll();
              }}
              enablePhotoScan={false}
              enablePhotoLocation={false}
            />
          </div>

          <div className="flex justify-between gap-3">
            <Button variant="outline" onClick={() => setCurrentStep(1)}>
              Zurück
            </Button>
            <Button
              onClick={() => {
                // Pre-expand all selected employees
                setExpandedEmployees(new Set(selectedEmployeeIds));
                setCurrentStep(3);
              }}
              disabled={selectedEmployeeIds.size === 0}
              className="gap-2"
            >
              Weiter ({selectedEmployeeIds.size} Mitarbeiter)
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 3: Aufgaben zuweisen ── */}
      {currentStep === 3 && (
        <div className="space-y-6">
          {/* Progress overview */}
          <div className="rounded-2xl border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconClipboardList size={20} className="text-primary" />
                <h2 className="text-base font-semibold">Aufgaben zuweisen</h2>
              </div>
              <Badge variant="secondary" className="shrink-0">
                {totalSessionTasks} Aufgabe{totalSessionTasks !== 1 ? 'n' : ''} erstellt
              </Badge>
            </div>

            {/* Custom progress tracker for task counts */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Fortschritt (Ziel: {selectedEmployees.length * 3} Aufgaben)</span>
                <span className="font-medium text-foreground">
                  {totalSessionTasks} / {selectedEmployees.length * 3}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      selectedEmployees.length * 3 > 0
                        ? (totalSessionTasks / (selectedEmployees.length * 3)) * 100
                        : 0
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Employee accordion sections */}
          <div className="space-y-3">
            {selectedEmployees.map((emp) => {
              const isExpanded = expandedEmployees.has(emp.record_id);
              const empTasks = sessionTasks[emp.record_id] ?? [];
              const fullName = `${emp.fields.vorname ?? ''} ${emp.fields.nachname ?? ''}`.trim();

              return (
                <div
                  key={emp.record_id}
                  className="rounded-2xl border bg-card overflow-hidden"
                >
                  {/* Header row */}
                  <button
                    onClick={() => toggleExpanded(emp.record_id)}
                    className="w-full flex items-center gap-3 p-4 hover:bg-accent transition-colors text-left"
                  >
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                      {(emp.fields.vorname?.[0] ?? '?').toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{fullName || 'Unbekannt'}</p>
                      {emp.fields.rolle?.label && (
                        <p className="text-xs text-muted-foreground truncate">
                          {emp.fields.rolle.label}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={empTasks.length > 0 ? 'default' : 'secondary'}
                      className="shrink-0"
                    >
                      {empTasks.length} Aufgabe{empTasks.length !== 1 ? 'n' : ''}
                    </Badge>
                    {isExpanded ? (
                      <IconChevronUp size={16} className="text-muted-foreground shrink-0" />
                    ) : (
                      <IconChevronDown size={16} className="text-muted-foreground shrink-0" />
                    )}
                  </button>

                  {/* Expanded content */}
                  {isExpanded && (
                    <div className="border-t px-4 pb-4 pt-3 space-y-3">
                      {/* Task list */}
                      {empTasks.length > 0 ? (
                        <div className="space-y-2">
                          {empTasks.map((task, idx) => (
                            <div
                              key={task.record_id ?? idx}
                              className="flex items-start gap-2 p-3 rounded-xl bg-muted/50 border"
                            >
                              <IconCheck
                                size={15}
                                className="text-primary mt-0.5 shrink-0"
                                stroke={2.5}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {task.fields.aufgabe_titel ?? '(Kein Titel)'}
                                </p>
                                {task.fields.aufgabe_beschreibung && (
                                  <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                                    {task.fields.aufgabe_beschreibung}
                                  </p>
                                )}
                                <div className="flex gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                                  {task.fields.zeit_von && (
                                    <span>
                                      Von: <span className="font-medium text-foreground">{task.fields.zeit_von}</span>
                                    </span>
                                  )}
                                  {task.fields.zeit_bis && (
                                    <span>
                                      Bis: <span className="font-medium text-foreground">{task.fields.zeit_bis}</span>
                                    </span>
                                  )}
                                  {task.fields.geplante_dauer != null && (
                                    <span>
                                      Dauer: <span className="font-medium text-foreground">{task.fields.geplante_dauer} Min.</span>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground py-2">
                          Noch keine Aufgaben für diese Person hinzugefügt.
                        </p>
                      )}

                      {/* Add task button */}
                      <Button
                        variant="outline"
                        className="w-full gap-2"
                        onClick={() => setAddTaskForEmployee(emp.record_id)}
                      >
                        <IconPlus size={16} />
                        Aufgabe hinzufügen
                      </Button>

                      {/* TagesplanungDialog for this employee */}
                      {addTaskForEmployee === emp.record_id && (
                        <TagesplanungDialog
                          open={addTaskForEmployee === emp.record_id}
                          onClose={() => setAddTaskForEmployee(null)}
                          mitarbeiterList={mitarbeiter}
                          aufgabenkategorienList={aufgabenkategorien}
                          enablePhotoScan={false}
                          enablePhotoLocation={false}
                          defaultValues={{
                            datum: selectedDate,
                            mitarbeiter_ref: createRecordUrl(APP_IDS.MITARBEITER, emp.record_id),
                          }}
                          onSubmit={async (fields) => {
                            const created = await LivingAppsService.createTagesplanungEntry(fields);
                            // Build a local record to display immediately
                            const newTask: Tagesplanung = {
                              record_id: typeof created === 'object' && created !== null
                                ? (Object.values(created as Record<string, unknown>)[0] as { record_id?: string })?.record_id ?? String(Date.now())
                                : String(Date.now()),
                              createdat: new Date().toISOString(),
                              updatedat: null,
                              fields,
                            };
                            setSessionTasks((prev) => ({
                              ...prev,
                              [emp.record_id]: [...(prev[emp.record_id] ?? []), newTask],
                            }));
                            setAddTaskForEmployee(null);
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-between gap-3">
            <Button variant="outline" onClick={() => setCurrentStep(2)}>
              Zurück
            </Button>
            <Button onClick={() => setCurrentStep(4)} className="gap-2">
              Abschließen
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 4: Zusammenfassung ── */}
      {currentStep === 4 && (
        <div className="space-y-6">
          {/* Success card */}
          <div className="rounded-2xl border border-green-200 bg-green-50 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                <IconCircleCheck size={24} className="text-green-600" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-green-900">Tagesplan erstellt!</h2>
                <p className="text-sm text-green-700">
                  {totalSessionTasks} Aufgabe{totalSessionTasks !== 1 ? 'n' : ''} für{' '}
                  {selectedEmployees.length} Mitarbeiter am{' '}
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString('de-DE', {
                    weekday: 'long',
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}{' '}
                  geplant.
                </p>
              </div>
            </div>
          </div>

          {/* Per-employee summary */}
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b">
              <h3 className="font-semibold text-sm">Übersicht pro Mitarbeiter</h3>
            </div>
            <div className="divide-y">
              {selectedEmployees.map((emp) => {
                const empTasks = sessionTasks[emp.record_id] ?? [];
                const fullName = `${emp.fields.vorname ?? ''} ${emp.fields.nachname ?? ''}`.trim();
                const existingCount = existingCountByEmployee[emp.record_id] ?? 0;
                return (
                  <div
                    key={emp.record_id}
                    className="flex items-center gap-3 px-5 py-3"
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                      {(emp.fields.vorname?.[0] ?? '?').toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{fullName || 'Unbekannt'}</p>
                      {emp.fields.rolle?.label && (
                        <p className="text-xs text-muted-foreground truncate">
                          {emp.fields.rolle.label}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="text-sm font-semibold">
                        +{empTasks.length} neu
                      </p>
                      {existingCount > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {existingCount + empTasks.length} gesamt
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="px-5 py-3 border-t bg-muted/30 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Gesamt neue Aufgaben</span>
              <span className="text-sm font-bold">{totalSessionTasks}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <a href="#/" className="flex-1">
              <Button variant="outline" className="w-full gap-2">
                Zur Übersicht
              </Button>
            </a>
            <Button onClick={handleReset} className="flex-1 gap-2">
              <IconCalendar size={16} />
              Weiteren Tag planen
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
