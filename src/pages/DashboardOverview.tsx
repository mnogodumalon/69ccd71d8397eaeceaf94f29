import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichTagesplanung } from '@/lib/enrich';
import type { EnrichedTagesplanung } from '@/types/enriched';
import type { Mitarbeiter } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { TagesplanungDialog } from '@/components/dialogs/TagesplanungDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatCard } from '@/components/StatCard';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconChevronLeft, IconChevronRight, IconPlus, IconPencil, IconTrash,
  IconUser, IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconList, IconClock, IconPlayerPlay, IconCalendarPlus, IconCheckbox,
} from '@tabler/icons-react';
import { format, parseISO, addDays } from 'date-fns';
import { de } from 'date-fns/locale';

const APPGROUP_ID = '69ccd71d8397eaeceaf94f29';
const REPAIR_ENDPOINT = '/claude/build/repair';

const TODAY_DATE = format(new Date(), 'yyyy-MM-dd');

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  offen: { label: 'Offen', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  in_bearbeitung: { label: 'In Arbeit', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  abgeschlossen: { label: 'Fertig', cls: 'bg-green-50 text-green-700 border-green-200' },
  blockiert: { label: 'Blockiert', cls: 'bg-red-50 text-red-700 border-red-200' },
  verschoben: { label: 'Verschoben', cls: 'bg-gray-100 text-gray-600 border-gray-200' },
};

const PRIORITY_CLS: Record<string, string> = {
  niedrig: 'bg-gray-300',
  mittel: 'bg-blue-400',
  hoch: 'bg-orange-400',
  kritisch: 'bg-red-500',
};

export default function DashboardOverview() {
  const {
    mitarbeiter, aufgabenkategorien, tagesplanung,
    mitarbeiterMap, aufgabenkategorienMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedTagesplanung = enrichTagesplanung(tagesplanung, { mitarbeiterMap, aufgabenkategorienMap });

  const [selectedDate, setSelectedDate] = useState(TODAY_DATE);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<EnrichedTagesplanung | null>(null);
  const [presetEmployeeId, setPresetEmployeeId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedTagesplanung | null>(null);

  const dayTasks = useMemo(
    () => enrichedTagesplanung.filter(t => t.fields.datum === selectedDate),
    [enrichedTagesplanung, selectedDate],
  );

  const stats = useMemo(() => ({
    total: dayTasks.length,
    offen: dayTasks.filter(t => t.fields.status?.key === 'offen').length,
    inArbeit: dayTasks.filter(t => t.fields.status?.key === 'in_bearbeitung').length,
    fertig: dayTasks.filter(t => t.fields.status?.key === 'abgeschlossen').length,
  }), [dayTasks]);

  const tasksByEmployee = useMemo(() => {
    const map = new Map<string, EnrichedTagesplanung[]>();
    dayTasks.forEach(t => {
      const empId = extractRecordId(t.fields.mitarbeiter_ref) ?? '__unassigned__';
      if (!map.has(empId)) map.set(empId, []);
      map.get(empId)!.push(t);
    });
    return map;
  }, [dayTasks]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const isToday = selectedDate === TODAY_DATE;
  const dateLabel = format(parseISO(selectedDate), 'EEEE, dd. MMMM yyyy', { locale: de });

  const openCreate = (employeeId?: string) => {
    setEditRecord(null);
    setPresetEmployeeId(employeeId ?? null);
    setDialogOpen(true);
  };

  const openEdit = (task: EnrichedTagesplanung) => {
    setEditRecord(task);
    setPresetEmployeeId(null);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditRecord(null);
    setPresetEmployeeId(null);
  };

  const handleSubmit = async (fields: any) => {
    if (editRecord) {
      await LivingAppsService.updateTagesplanungEntry(editRecord.record_id, fields);
    } else {
      await LivingAppsService.createTagesplanungEntry(fields);
    }
    fetchAll();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteTagesplanungEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  const dialogDefaults = editRecord
    ? editRecord.fields
    : {
        datum: selectedDate,
        ...(presetEmployeeId
          ? { mitarbeiter_ref: createRecordUrl(APP_IDS.MITARBEITER, presetEmployeeId) }
          : {}),
      };

  return (
    <div className="space-y-6">
      {/* Workflow-Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="#/intents/tagesplan-erstellen"
          className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary group"
        >
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <IconCalendarPlus size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground">Tagesplan erstellen</p>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">Aufgaben für mehrere Mitarbeiter auf einmal planen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
        </a>
        <a
          href="#/intents/tagesstatus-aktualisieren"
          className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-4 border-l-4 border-l-primary group"
        >
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <IconCheckbox size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground">Tagesstatus aktualisieren</p>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">Aufgabenstatus am Tagesende reviewen & abschließen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
        </a>
      </div>

      {/* Datums-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), -1), 'yyyy-MM-dd'))}
          >
            <IconChevronLeft size={16} />
          </Button>
          <div className="text-center min-w-0 px-1">
            <p className="font-semibold text-sm sm:text-base capitalize truncate">{dateLabel}</p>
            {isToday && <p className="text-xs text-primary leading-tight">Heute</p>}
          </div>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => setSelectedDate(format(addDays(parseISO(selectedDate), 1), 'yyyy-MM-dd'))}
          >
            <IconChevronRight size={16} />
          </Button>
          {!isToday && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs shrink-0"
              onClick={() => setSelectedDate(TODAY_DATE)}
            >
              Heute
            </Button>
          )}
        </div>
        <Button size="sm" className="shrink-0" onClick={() => openCreate()}>
          <IconPlus size={15} className="mr-1.5 shrink-0" />
          Neue Aufgabe
        </Button>
      </div>

      {/* KPI-Karten */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Gesamt"
          value={String(stats.total)}
          description="Aufgaben heute"
          icon={<IconList size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Offen"
          value={String(stats.offen)}
          description="Noch zu erledigen"
          icon={<IconClock size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="In Arbeit"
          value={String(stats.inArbeit)}
          description="In Bearbeitung"
          icon={<IconPlayerPlay size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Fertig"
          value={String(stats.fertig)}
          description="Abgeschlossen"
          icon={<IconCheck size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Swimlanes */}
      {mitarbeiter.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
          <IconUser size={48} stroke={1.5} className="opacity-30" />
          <p className="font-medium">Keine Mitarbeiter vorhanden</p>
          <p className="text-sm text-center">Füge zuerst Mitarbeiter hinzu, um die Tagesplanung zu nutzen.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {mitarbeiter.map(emp => (
            <EmployeeSwimlane
              key={emp.record_id}
              employee={emp}
              tasks={tasksByEmployee.get(emp.record_id) ?? []}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
              onAddTask={() => openCreate(emp.record_id)}
            />
          ))}
          {tasksByEmployee.has('__unassigned__') && (
            <EmployeeSwimlane
              key="__unassigned__"
              employee={null}
              tasks={tasksByEmployee.get('__unassigned__')!}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
              onAddTask={() => openCreate()}
            />
          )}
        </div>
      )}

      {/* Dialoge */}
      <TagesplanungDialog
        open={dialogOpen}
        onClose={closeDialog}
        onSubmit={handleSubmit}
        defaultValues={dialogDefaults}
        mitarbeiterList={mitarbeiter}
        aufgabenkategorienList={aufgabenkategorien}
        enablePhotoScan={AI_PHOTO_SCAN['Tagesplanung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Tagesplanung']}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Aufgabe löschen"
        description={`"${deleteTarget?.fields.aufgabe_titel ?? 'Diese Aufgabe'}" wirklich löschen?`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ─── Swimlane ────────────────────────────────────────────────────────────────

interface EmployeeSwimlaneProps {
  employee: Mitarbeiter | null;
  tasks: EnrichedTagesplanung[];
  onEdit: (task: EnrichedTagesplanung) => void;
  onDelete: (task: EnrichedTagesplanung) => void;
  onAddTask: () => void;
}

function EmployeeSwimlane({ employee, tasks, onEdit, onDelete, onAddTask }: EmployeeSwimlaneProps) {
  const name = employee
    ? `${employee.fields.vorname ?? ''} ${employee.fields.nachname ?? ''}`.trim() || 'Unbekannt'
    : 'Ohne Zuweisung';
  const role = employee?.fields.rolle?.label ?? employee?.fields.abteilung ?? '';
  const initials = employee
    ? `${(employee.fields.vorname ?? ' ')[0]}${(employee.fields.nachname ?? ' ')[0]}`.toUpperCase().trim()
    : '?';

  return (
    <div className="bg-card border rounded-2xl overflow-hidden">
      <div className="flex flex-col sm:flex-row">
        {/* Mitarbeiter-Info */}
        <div className="flex items-center gap-3 p-4 border-b sm:border-b-0 sm:border-r border-border sm:w-52 sm:shrink-0">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary font-semibold text-sm select-none">
            {initials || <IconUser size={15} className="text-primary" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate">{name}</p>
            {role && <p className="text-xs text-muted-foreground truncate">{role}</p>}
          </div>
          <span className="text-xs font-medium text-muted-foreground shrink-0 sm:hidden bg-muted px-2 py-0.5 rounded-full">
            {tasks.length}
          </span>
        </div>
        {/* Aufgaben */}
        <div className="flex-1 p-3 flex flex-wrap gap-2 items-start min-w-0">
          {tasks.map(task => (
            <TaskCard key={task.record_id} task={task} onEdit={onEdit} onDelete={onDelete} />
          ))}
          <button
            onClick={onAddTask}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors text-xs shrink-0"
          >
            <IconPlus size={13} className="shrink-0" />
            Aufgabe
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Aufgaben-Karte ───────────────────────────────────────────────────────────

interface TaskCardProps {
  task: EnrichedTagesplanung;
  onEdit: (task: EnrichedTagesplanung) => void;
  onDelete: (task: EnrichedTagesplanung) => void;
}

function TaskCard({ task, onEdit, onDelete }: TaskCardProps) {
  const statusKey = task.fields.status?.key ?? 'offen';
  const status = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG['offen']!;
  const priorityKey = task.fields.prioritaet_aufgabe?.key ?? '';
  const priorityCls = PRIORITY_CLS[priorityKey] ?? '';

  return (
    <div className="bg-background border rounded-xl p-3 w-full sm:w-64 min-w-0 overflow-hidden space-y-2">
      <div className="flex items-start gap-2">
        {priorityCls && (
          <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${priorityCls}`} />
        )}
        <p className="font-medium text-sm line-clamp-2 flex-1 min-w-0 leading-snug">
          {task.fields.aufgabe_titel ?? 'Aufgabe'}
        </p>
        <div className="flex items-center gap-0.5 shrink-0 -mr-1">
          <button
            onClick={() => onEdit(task)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            title="Bearbeiten"
          >
            <IconPencil size={13} />
          </button>
          <button
            onClick={() => onDelete(task)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Löschen"
          >
            <IconTrash size={13} />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${status.cls}`}>
          {status.label}
        </span>
        {task.aufgabe_kategorie_refName && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-secondary text-secondary-foreground max-w-[120px] truncate">
            {task.aufgabe_kategorie_refName}
          </span>
        )}
        {(task.fields.zeit_von || task.fields.zeit_bis) && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
            <IconClock size={11} className="shrink-0" />
            {task.fields.zeit_von ?? ''}{task.fields.zeit_bis ? `–${task.fields.zeit_bis}` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Skeleton & Fehler ────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
