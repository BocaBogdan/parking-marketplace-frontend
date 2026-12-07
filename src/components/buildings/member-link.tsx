import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** Opens the member dialog over the building page (only used there), keeping the tab, its filters and order */
export function MemberLink({
  userId,
  name,
  children,
}: {
  userId: string
  /** For the accessible label: name, or email */
  name: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Link
      from="/building/$buildingId"
      to="."
      search={(prev) => ({ ...prev, member: userId })}
      replace
      resetScroll={false}
      aria-label={t('buildings.member.open', { name })}
      className="grid min-w-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 hover:[&>*:first-child]:text-primary hover:[&>*:first-child]:underline"
    >
      {children}
    </Link>
  )
}
