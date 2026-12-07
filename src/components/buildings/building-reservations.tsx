import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import type { SortingState } from '@tanstack/react-table'
import { Loader2Icon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BuildingSpotsEmpty } from '@/components/buildings/spot-review-table'
import { LicensePlate } from '@/components/cars/license-plate'
import { DataTable } from '@/components/data-table/data-table'
import { columnHelper } from '@/components/data-table/features'
import { serverErrorMessage } from '@/lib/form'
import { formatDate, formatDuration, formatTime, zonedDayKey } from '@/lib/format'
import { useNow } from '@/lib/use-now'
import { displayName } from '@/lib/users'
import { cn } from '@/lib/utils'
import {
  buildingReservationsQuery,
  RESERVATION_TABS,
  type AdminReservation,
  type ReservationTab,
} from '@/queries/admin-spots'

const col = columnHelper<AdminReservation>()

interface BuildingReservationsProps {
  buildingId: string
  /** The pill tab in the URL */
  when: ReservationTab
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
}

/** The Reservations tab: every booking of the building's spots under way or still to come */
export function BuildingReservations({
  buildingId,
  when,
  sorting,
  onSortingChange,
}: BuildingReservationsProps) {
  const { t } = useTranslation()
  // Rows move from upcoming to in progress, and drop off, as time passes
  const now = useNow()
  const { data, error, isPending } = useQuery(buildingReservationsQuery(buildingId))

  if (isPending) {
    return (
      <div className="flex justify-center py-16">
        <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {serverErrorMessage(error)}
      </p>
    )
  }

  const byTab: Record<ReservationTab, AdminReservation[]> = {
    inProgress: data.filter((r) => r.start <= now && r.end > now),
    upcoming: data.filter((r) => r.start > now),
  }
  const shown = byTab[when]

  return (
    <>
      <nav
        aria-label={t('buildings.reservations.title')}
        className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 text-sm font-semibold"
      >
        {RESERVATION_TABS.map((key) => (
          <Link
            key={key}
            to="/building/$buildingId"
            params={{ buildingId }}
            search={{ tab: 'reservations', when: key }}
            replace
            resetScroll={false}
            aria-current={when === key ? 'page' : undefined}
            className={cn(
              'rounded-full px-2 py-2 text-center text-muted-foreground transition-colors hover:text-foreground',
              when === key && 'bg-background text-foreground shadow-sm',
            )}
          >
            {t(`buildings.reservations.tabs.${key}`)} · {byTab[key].length}
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? (
        <BuildingSpotsEmpty message={t(`buildings.reservations.empty.${when}`)} />
      ) : (
        <ReservationTable
          buildingId={buildingId}
          reservations={shown}
          sorting={sorting}
          onSortingChange={onSortingChange}
        />
      )}
    </>
  )
}

function ReservationTable({
  buildingId,
  reservations,
  sorting,
  onSortingChange,
}: {
  buildingId: string
  reservations: AdminReservation[]
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'en'
  const navigate = useNavigate()
  const at = (ms: number) => `${formatDate(ms, language)}, ${formatTime(ms, language)}`

  const columns = col.columns([
    col.accessor((r) => r.spot?.number, {
      id: 'spot',
      header: t('buildings.reservations.columns.spot'),
      meta: { rowHeader: true },
      cell: ({ row: { original: r } }) =>
        r.spot ? (
          // The keyboard-reachable way into the spot; the row click is a mouse shortcut
          <Link
            to="/building/$buildingId/spots/$spotId"
            params={{ buildingId, spotId: r.spotId }}
            aria-label={t('buildings.spots.open', { number: r.spot.number })}
            className="inline-flex size-10 items-center justify-center rounded-lg bg-primary-50 text-base font-bold text-primary outline-none hover:bg-primary-100 focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-primary-950"
          >
            {r.spot.number}
          </Link>
        ) : (
          <span className="text-muted-foreground">–</span>
        ),
    }),
    col.accessor((r) => (r.driver ? displayName(r.driver) || r.driver.email : undefined), {
      id: 'driver',
      header: t('buildings.reservations.columns.driver'),
      meta: { cellClassName: 'max-w-56' },
      cell: ({ row: { original: r } }) => <DriverCell driver={r.driver} />,
    }),
    col.accessor((r) => r.car?.plate, {
      id: 'car',
      header: t('buildings.reservations.columns.car'),
      cell: ({ row: { original: r } }) =>
        r.car ? (
          <span className="grid justify-items-start gap-1">
            <LicensePlate plate={r.car.plate} size="sm" />
            <a
              href={`tel:${r.car.phone}`}
              className="text-sm text-primary tabular-nums hover:underline"
            >
              {r.car.phone}
            </a>
          </span>
        ) : (
          <span className="text-muted-foreground">{t('buildings.reservations.removedCar')}</span>
        ),
    }),
    col.accessor('start', {
      header: t('buildings.reservations.columns.from'),
      meta: { cellClassName: 'whitespace-nowrap tabular-nums' },
      cell: ({ getValue }) => at(getValue()),
    }),
    col.accessor('end', {
      header: t('buildings.reservations.columns.to'),
      meta: { cellClassName: 'whitespace-nowrap tabular-nums' },
      // Same day as the start: the time is enough
      cell: ({ row: { original: r } }) =>
        zonedDayKey(r.end) === zonedDayKey(r.start) ? formatTime(r.end, language) : at(r.end),
    }),
    col.accessor((r) => r.end - r.start, {
      id: 'duration',
      header: t('buildings.reservations.columns.duration'),
      meta: { cellClassName: 'whitespace-nowrap text-muted-foreground tabular-nums' },
      cell: ({ getValue }) => formatDuration(getValue(), language),
    }),
  ])

  return (
    // Six columns don't fit a phone; the table scrolls sideways inside its card
    <DataTable
      data={reservations}
      columns={columns}
      getRowId={(r) => r.id}
      sorting={sorting}
      onSortingChange={onSortingChange}
      onRowClick={(r) =>
        void navigate({
          to: '/building/$buildingId/spots/$spotId',
          params: { buildingId, spotId: r.spotId },
        })
      }
      className="min-w-3xl"
    />
  )
}

function DriverCell({ driver }: { driver: AdminReservation['driver'] }) {
  const { t } = useTranslation()
  if (!driver)
    return (
      <span className="text-muted-foreground">{t('buildings.reservations.unknownDriver')}</span>
    )
  const name = displayName(driver)
  return (
    <span className="grid min-w-0">
      <span className="truncate font-semibold">{name || driver.email}</span>
      {name && <span className="truncate text-muted-foreground">{driver.email}</span>}
    </span>
  )
}
