import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Loader2Icon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RoleBadge } from '@/components/buildings/building-members'
import { LicensePlate } from '@/components/cars/license-plate'
import { SpotStatusBadge } from '@/components/spots/spot-status-badge'
import { UndergroundBadge } from '@/components/spots/underground-badge'
import { serverErrorMessage } from '@/lib/form'
import { displayName } from '@/lib/users'
import { buildingCarsQuery } from '@/queries/admin-cars'
import type { AdminSpot, BuildingMember } from '@/types/models'

interface MemberDialogProps {
  buildingId: string
  /** Undefined keeps the dialog closed, e.g. for someone no longer in the building */
  member: BuildingMember | undefined
  /** The building's spots, already loaded by the page */
  spots: AdminSpot[]
  onOpenChange: (open: boolean) => void
}

/** One resident as the admin sees them: who they are, the spots they own and their cars */
export function MemberDialog({ buildingId, member, spots, onOpenChange }: MemberDialogProps) {
  return (
    <Dialog open={member !== undefined} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {member && <MemberDetails buildingId={buildingId} member={member} spots={spots} />}
      </DialogContent>
    </Dialog>
  )
}

function MemberDetails({
  buildingId,
  member,
  spots,
}: {
  buildingId: string
  member: BuildingMember
  spots: AdminSpot[]
}) {
  const { t } = useTranslation()
  const name = displayName(member.user)

  // The ones they created, and those shared with their apartment of this building
  const owned = spots
    .filter(
      (spot) =>
        spot.userId === member.userId ||
        (member.apartment !== '' &&
          spot.apartmentBuildingId === buildingId &&
          spot.apartment === member.apartment),
    )
    .sort((a, b) => a.number - b.number)

  return (
    <>
      <DialogHeader>
        <DialogTitle>{name || member.user.email}</DialogTitle>
        <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {name && <span>{member.user.email}</span>}
          {member.apartment && (
            <span>{t('buildings.member.apartment', { apartment: member.apartment })}</span>
          )}
          <RoleBadge role={member.role} />
        </DialogDescription>
      </DialogHeader>

      <section className="grid gap-2">
        <h3 className="text-sm font-semibold text-muted-foreground">
          {t('buildings.member.spots')} · {owned.length}
        </h3>
        {owned.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('buildings.member.noSpots')}</p>
        ) : (
          <ul className="grid gap-2">
            {owned.map((spot) => (
              <li key={spot.id}>
                <Link
                  to="/building/$buildingId/spots/$spotId"
                  params={{ buildingId, spotId: spot.id }}
                  className="flex items-center gap-3 rounded-xl border p-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-base font-bold text-primary dark:bg-primary-950">
                    {spot.number}
                  </span>
                  <span className="grid min-w-0 gap-1">
                    <span className="flex flex-wrap gap-1.5">
                      <SpotStatusBadge status={spot.status} />
                      {spot.underground && <UndergroundBadge />}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">
                      {spot.description}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MemberCars buildingId={buildingId} userId={member.userId} />
    </>
  )
}

function MemberCars({ buildingId, userId }: { buildingId: string; userId: string }) {
  const { t } = useTranslation()
  // One person's cars fit in the first page
  const { data, error, isPending } = useQuery(buildingCarsQuery(buildingId, { userId, page: 1 }))

  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold text-muted-foreground">
        {t('buildings.member.cars')}
        {data && ` · ${data.total}`}
      </h3>
      {isPending ? (
        <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {serverErrorMessage(error)}
        </p>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('buildings.member.noCars')}</p>
      ) : (
        <ul className="grid gap-2">
          {data.items.map((car) => (
            <li key={car.id} className="flex items-center gap-3 rounded-xl border p-2.5">
              <LicensePlate plate={car.plate} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {car.description}
              </span>
              <a
                href={`tel:${car.phone}`}
                className="text-sm font-semibold text-primary tabular-nums hover:underline"
              >
                {car.phone}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
