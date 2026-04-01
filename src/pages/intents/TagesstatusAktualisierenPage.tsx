import { useState, useMemo, useCallback } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichTagesplanung } from '@/lib/enrich';
import type { EnrichedTagesplanung } from '@/types/enriched';
import type { Mitarbeiter, Aufgabenkategorien } from '@/types/app';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { MitarbeiterDialog } from '@/components/dialogs/MitarbeiterDialog';
import { TagesplanungDialog } from '@/components/dialogs/TagesplanungDialog';
import { Button } from '@/components/ui/button';
import {
  IconCalendar,
  IconUsers,
  IconCheck,
  IconAlertTriangle,
  IconClock,
  IconPencil,
  IconArrowRight,
  IconCircleCheck,
  IconArrowLeft,
  IconUser,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Datum wählen' },
  { label: 'Mitarbeiter' },
  { label: 'Aufgaben' },
  { label: 'Abschluss' },
];

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseDeepLinkParams(): { step: number; mitarbeiterId: string | null } {
  const hash = window.location.hash;
  const queryIndex = hash.indexOf('?');
  const search = queryIndex >= 0 ? hash.slice(queryIndex) : '';
  const params = new URLSearchParams(search);
  const step = parseInt(params.get('step') ?? '', 10);
  const mitarbeiterId = params.get('mitarbeiterId') ?? null;
  return {
    step: step >= 1 && step <= 4 ? step : 1,
    mitarbeiterId,
  };
}

const PRIORITY_COLORS: Record<string, string> = {
  kritisch: 'bg-red-500',
  hoch: 'bg-orange-400',
  mittel: 'bg-yellow-400',
  niedrig: 'bg-green-400',
};

export default function TagesstatusAktualisierenPage() {
  const { mitarbeiter, aufgabenkategorien, tagesplanung, loading, error, fetchAll, mitarbeiterMap, aufgabenkategorienMap } = useDashboardData();

  const deepLink = useMemo(() => parseDeepLinkParams(), []);

  const [currentStep, setCurrentStep] = useState<number>(deepLink.step);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr());
  const [selectedMitarbeiterId, setSelectedMitarbeiterId] = useState<string | null>(deepLink.mitarbeiterId);
  const [localTasks, setLocalTasks] = useState<EnrichedTagesplanung[] | null>(null);
  const [mitarbeiterDialogOpen, setMitarbeiterDialogOpen] = useState(false);
  const [tagesplanungDialogTask, setTagesplanungDialogTask] = useState<EnrichedTagesplanung | null>(null);

  const enrichedTagesplanung = useMemo(
    () => enrichTagesplanung(tagesplanung, { mitarbeiterMap, aufgabenkategorienMap }),
    [tagesplanung, mitarbeiterMap, aufgabenkategorienMap]
  );

  const tasksForDate = useMemo(
    () => enrichedTagesplanung.filter(t => t.fields.datum === selectedDate),
    [enrichedTagesplanung, selectedDate]
  );

  const totalForDate = tasksForDate.length;
  const doneForDate = tasksForDate.filter(t => t.fields.status?.key === 'abgeschlossen').length;

  const employeesWithTasks = useMemo(() => {
    const ids = new Set(tasksForDate.map(t => extractRecordId(t.fields.mitarbeiter_ref)).filter(Boolean) as string[]);
    return mitarbeiter.filter(m => ids.has(m.record_id));
  }, [tasksForDate, mitarbeiter]);

  const activeTasks: EnrichedTagesplanung[] = useMemo(() => {
    if (localTasks !== null) return localTasks;
    if (!selectedMitarbeiterId) return [];
    return tasksForDate.filter(t => extractRecordId(t.fields.mitarbeiter_ref) === selectedMitarbeiterId);
  }, [localTasks, selectedMitarbeiterId, tasksForDate]);

  const selectedEmployee: Mitarbeiter | undefined = useMemo(
    () => selectedMitarbeiterId ? mitarbeiterMap.get(selectedMitarbeiterId) : undefined,
    [selectedMitarbeiterId, mitarbeiterMap]
  );

  const doneCount = activeTasks.filter(t => t.fields.status?.key === 'abgeschlossen').length;
  const blockedCount = activeTasks.filter(t => t.fields.status?.key === 'blockiert').length;
  const postponedCount = activeTasks.filter(t => t.fields.status?.key === 'verschoben').length;
  const openCount = activeTasks.filter(t => {
    const k = t.fields.status?.key;
    return !k || k === 'offen' || k === 'in_bearbeitung';
  }).length;
  const totalTasks = activeTasks.length;
  const progressPct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  const handleStepChange = useCallback((step: number) => {
    setCurrentStep(step);
  }, []);

  const handleSelectEmployee = useCallback((id: string) => {
    setSelectedMitarbeiterId(id);
    setLocalTasks(null);
    setCurrentStep(3);
  }, []);

  const handleUpdateStatus = useCallback(async (taskId: string, statusKey: string) => {
    try {
      await LivingAppsService.updateTagesplanungEntry(taskId, { status: statusKey });
      setLocalTasks(prev => {
        const base = prev ?? activeTasks;
        return base.map(t => {
          if (t.record_id !== taskId) return t;
          const label = statusKey === 'abgeschlossen' ? 'Abgeschlossen'
            : statusKey === 'blockiert' ? 'Blockiert'
            : statusKey === 'verschoben' ? 'Verschoben'
            : statusKey === 'in_bearbeitung' ? 'In Bearbeitung'
            : 'Offen';
          return { ...t, fields: { ...t.fields, status: { key: statusKey, label } } };
        });
      });
    } catch (err) {
      console.error('Status-Update fehlgeschlagen:', err);
    }
  }, [activeTasks]);

  const handleMarkAllDone = useCallback(async () => {
    const pending = activeTasks.filter(t => t.fields.status?.key !== 'abgeschlossen');
    await Promise.all(pending.map(t => handleUpdateStatus(t.record_id, 'abgeschlossen')));
  }, [activeTasks, handleUpdateStatus]);

  const handleNextEmployee = useCallback(() => {
    setSelectedMitarbeiterId(null);
    setLocalTasks(null);
    setCurrentStep(2);
  }, []);

  const allDone = totalTasks > 0 && doneCount === totalTasks;

  if (loading) {
    return (
      <IntentWizardShell
        title="Tagesstatus aktualisieren"
        subtitle="Aufgaben des Tages abschliessen"
        steps={WIZARD_STEPS}
        currentStep={currentStep}
        onStepChange={handleStepChange}
        loading={true}
        error={null}
      >
        <div />
      </IntentWizardShell>
    );
  }

  return (
    <IntentWizardShell
      title="Tagesstatus aktualisieren"
      subtitle="Aufgaben des Tages abschliessen"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={handleStepChange}
      loading={false}
      error={error}
      onRetry={fetchAll}
    >
      {/* Step 1: Datum wählen */}
      {currentStep === 1 && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-6 space-y-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <IconCalendar size={18} className="text-primary" />
              Welchen Tag möchtest du abschliessen?
            </div>
            <div className="space-y-2">
              <label htmlFor="datum-input" className="text-sm font-medium text-foreground">
                Datum
              </label>
              <input
                id="datum-input"
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="w-full max-w-xs px-3 py-2 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            {selectedDate && (
              <div className="rounded-xl bg-muted/40 border p-4 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Tagesübersicht
                </p>
                <div className="flex gap-6 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-foreground">{totalForDate}</span>
                    <span className="text-sm text-muted-foreground">Aufgaben gesamt</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-green-600">{doneForDate}</span>
                    <span className="text-sm text-muted-foreground">bereits abgeschlossen</span>
                  </div>
                  {totalForDate > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-bold text-amber-600">{totalForDate - doneForDate}</span>
                      <span className="text-sm text-muted-foreground">noch offen</span>
                    </div>
                  )}
                </div>
                {totalForDate === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Keine Aufgaben für dieses Datum gefunden.
                  </p>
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
              <IconArrowRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Mitarbeiter auswählen */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-semibold">Mitarbeiter auswählen</h2>
              <p className="text-sm text-muted-foreground">
                Datum: <span className="font-medium text-foreground">{selectedDate}</span>
                {' · '}
                {employeesWithTasks.length} Mitarbeiter mit Aufgaben
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setCurrentStep(1)} className="gap-1.5">
              <IconArrowLeft size={14} />
              Datum ändern
            </Button>
          </div>

          {employeesWithTasks.length === 0 ? (
            <div className="rounded-2xl border bg-card p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mx-auto">
                <IconUsers size={22} className="text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium text-sm">Keine Aufgaben für dieses Datum</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Für den {selectedDate} gibt es noch keine Tagesplanung.
                </p>
              </div>
              <a href="#/intents/tagesplan-erstellen" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                <IconCalendar size={14} />
                Zum Planungs-Wizard
              </a>
            </div>
          ) : (
            <EntitySelectStep
              items={employeesWithTasks.map((m: Mitarbeiter) => {
                const empTasks = tasksForDate.filter(
                  t => extractRecordId(t.fields.mitarbeiter_ref) === m.record_id
                );
                const empOpen = empTasks.filter(
                  t => !t.fields.status?.key || t.fields.status.key === 'offen' || t.fields.status.key === 'in_bearbeitung'
                ).length;
                return {
                  id: m.record_id,
                  title: [m.fields.vorname, m.fields.nachname].filter(Boolean).join(' ') || m.record_id,
                  subtitle: m.fields.rolle?.label ?? m.fields.abteilung ?? '',
                  stats: [
                    { label: 'Aufgaben', value: empTasks.length },
                    { label: 'Offen', value: empOpen },
                  ],
                  icon: <IconUser size={18} className="text-primary" />,
                };
              })}
              onSelect={handleSelectEmployee}
              searchPlaceholder="Mitarbeiter suchen..."
              emptyIcon={<IconUsers size={28} />}
              emptyText="Kein Mitarbeiter gefunden."
              createLabel="Neuer Mitarbeiter"
              onCreateNew={() => setMitarbeiterDialogOpen(true)}
              createDialog={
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
              }
            />
          )}
        </div>
      )}

      {/* Step 3: Aufgabenstatus aktualisieren */}
      {currentStep === 3 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-semibold">
                Aufgaben von {selectedEmployee
                  ? [selectedEmployee.fields.vorname, selectedEmployee.fields.nachname].filter(Boolean).join(' ')
                  : '—'}
              </h2>
              <p className="text-sm text-muted-foreground">
                {selectedDate} · {totalTasks} Aufgaben
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setCurrentStep(2)} className="gap-1.5">
              <IconArrowLeft size={14} />
              Mitarbeiter wechseln
            </Button>
          </div>

          {/* Progress bar */}
          <div className="rounded-xl border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{doneCount} von {totalTasks} Aufgaben abgeschlossen</span>
              <span className="text-muted-foreground font-semibold">{progressPct}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
              <div
                className="h-2 rounded-full bg-green-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex gap-4 text-xs text-muted-foreground flex-wrap">
              <span className="text-green-600 font-medium">{doneCount} fertig</span>
              {blockedCount > 0 && <span className="text-red-500 font-medium">{blockedCount} blockiert</span>}
              {postponedCount > 0 && <span className="text-amber-500 font-medium">{postponedCount} verschoben</span>}
              {openCount > 0 && <span className="text-orange-500 font-medium">{openCount} offen</span>}
            </div>
          </div>

          {/* Alle als Fertig button */}
          {activeTasks.some(t => t.fields.status?.key !== 'abgeschlossen') && (
            <Button
              variant="outline"
              className="w-full gap-2 border-green-200 text-green-700 hover:bg-green-50"
              onClick={handleMarkAllDone}
            >
              <IconCircleCheck size={16} />
              Alle als Fertig markieren
            </Button>
          )}

          {/* Task list */}
          {activeTasks.length === 0 ? (
            <div className="rounded-2xl border bg-card p-10 text-center">
              <p className="text-sm text-muted-foreground">Keine Aufgaben für diesen Mitarbeiter und dieses Datum.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeTasks.map(task => {
                const statusKey = task.fields.status?.key ?? 'offen';
                const priorityKey = task.fields.prioritaet_aufgabe?.key ?? '';
                const priorityColor = PRIORITY_COLORS[priorityKey] ?? 'bg-gray-300';
                const isDone = statusKey === 'abgeschlossen';

                return (
                  <div
                    key={task.record_id}
                    className={`rounded-xl border bg-card p-4 space-y-3 overflow-hidden transition-opacity ${isDone ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {priorityKey && (
                        <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${priorityColor}`} title={task.fields.prioritaet_aufgabe?.label} />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`font-medium text-sm truncate ${isDone ? 'line-through text-muted-foreground' : ''}`}>
                            {task.fields.aufgabe_titel ?? '(Ohne Titel)'}
                          </span>
                          <StatusBadge statusKey={statusKey} label={task.fields.status?.label ?? 'Offen'} />
                        </div>
                        {task.aufgabe_kategorie_refName && (
                          <p className="text-xs text-muted-foreground mt-0.5">{task.aufgabe_kategorie_refName}</p>
                        )}
                        {(task.fields.zeit_von || task.fields.zeit_bis) && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                            <IconClock size={12} />
                            <span>
                              {task.fields.zeit_von ?? '—'} – {task.fields.zeit_bis ?? '—'}
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => setTagesplanungDialogTask(task)}
                        className="p-2 rounded-lg hover:bg-muted transition-colors shrink-0"
                        title="Bearbeiten"
                      >
                        <IconPencil size={14} className="text-muted-foreground" />
                      </button>
                    </div>

                    {/* Quick action buttons */}
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        size="sm"
                        variant={statusKey === 'abgeschlossen' ? 'default' : 'outline'}
                        className={`gap-1.5 text-xs h-8 ${statusKey === 'abgeschlossen' ? 'bg-green-600 hover:bg-green-700' : 'border-green-200 text-green-700 hover:bg-green-50'}`}
                        onClick={() => handleUpdateStatus(task.record_id, 'abgeschlossen')}
                      >
                        <IconCheck size={13} />
                        Fertig
                      </Button>
                      <Button
                        size="sm"
                        variant={statusKey === 'blockiert' ? 'destructive' : 'outline'}
                        className={`gap-1.5 text-xs h-8 ${statusKey === 'blockiert' ? '' : 'border-red-200 text-red-600 hover:bg-red-50'}`}
                        onClick={() => handleUpdateStatus(task.record_id, 'blockiert')}
                      >
                        <IconAlertTriangle size={13} />
                        Blockiert
                      </Button>
                      <Button
                        size="sm"
                        variant={statusKey === 'verschoben' ? 'secondary' : 'outline'}
                        className={`gap-1.5 text-xs h-8 ${statusKey === 'verschoben' ? '' : 'border-amber-200 text-amber-600 hover:bg-amber-50'}`}
                        onClick={() => handleUpdateStatus(task.record_id, 'verschoben')}
                      >
                        <IconClock size={13} />
                        Verschoben
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button onClick={() => setCurrentStep(4)} className="gap-2">
              Abschliessen
              <IconArrowRight size={16} />
            </Button>
          </div>

          {/* TagesplanungDialog for full edit */}
          <TagesplanungDialog
            open={tagesplanungDialogTask !== null}
            onClose={() => setTagesplanungDialogTask(null)}
            onSubmit={async (fields) => {
              if (tagesplanungDialogTask) {
                await LivingAppsService.updateTagesplanungEntry(tagesplanungDialogTask.record_id, fields);
                await fetchAll();
                setLocalTasks(null);
              }
            }}
            defaultValues={tagesplanungDialogTask?.fields}
            mitarbeiterList={mitarbeiter}
            aufgabenkategorienList={aufgabenkategorien as Aufgabenkategorien[]}
            enablePhotoScan={false}
            enablePhotoLocation={false}
          />
        </div>
      )}

      {/* Step 4: Abschluss */}
      {currentStep === 4 && (
        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${allDone ? 'bg-green-100' : 'bg-primary/10'}`}>
                {allDone
                  ? <IconCircleCheck size={24} className="text-green-600" />
                  : <IconCheck size={24} className="text-primary" />
                }
              </div>
              <div>
                <h2 className="text-base font-semibold">Tag abgeschlossen</h2>
                <p className="text-sm text-muted-foreground">
                  {selectedEmployee
                    ? [selectedEmployee.fields.vorname, selectedEmployee.fields.nachname].filter(Boolean).join(' ')
                    : '—'} · {selectedDate}
                </p>
              </div>
            </div>

            {allDone && (
              <div className="rounded-xl bg-green-50 border border-green-200 p-4">
                <p className="text-sm font-medium text-green-700">
                  Alle Aufgaben erledigt — super gemacht!
                </p>
                <p className="text-xs text-green-600 mt-0.5">
                  Der Tag wurde vollständig abgeschlossen.
                </p>
              </div>
            )}

            {/* Status breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-green-50 border border-green-100 p-3 text-center">
                <div className="text-2xl font-bold text-green-600">{doneCount}</div>
                <div className="text-xs text-green-700 mt-0.5">Fertig</div>
              </div>
              <div className="rounded-xl bg-red-50 border border-red-100 p-3 text-center">
                <div className="text-2xl font-bold text-red-500">{blockedCount}</div>
                <div className="text-xs text-red-600 mt-0.5">Blockiert</div>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-100 p-3 text-center">
                <div className="text-2xl font-bold text-amber-500">{postponedCount}</div>
                <div className="text-xs text-amber-600 mt-0.5">Verschoben</div>
              </div>
              <div className="rounded-xl bg-orange-50 border border-orange-100 p-3 text-center">
                <div className="text-2xl font-bold text-orange-500">{openCount}</div>
                <div className="text-xs text-orange-600 mt-0.5">Offen</div>
              </div>
            </div>

            {/* Progress summary */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{doneCount} von {totalTasks} abgeschlossen</span>
                <span className="font-semibold">{progressPct}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                <div
                  className="h-2 rounded-full bg-green-500 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Button
              variant="outline"
              onClick={handleNextEmployee}
              className="gap-2 flex-1 sm:flex-none"
            >
              <IconUsers size={16} />
              Nächsten Mitarbeiter
            </Button>
            <a
              href="#/"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border bg-background text-sm font-medium hover:bg-accent transition-colors flex-1 sm:flex-none"
            >
              <IconCheck size={16} />
              Zur Übersicht
            </a>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
