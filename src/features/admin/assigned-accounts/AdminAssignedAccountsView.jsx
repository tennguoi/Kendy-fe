import { Eye, EyeOff, KeyRound, PackageOpen, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../../api/admin.api'
import { normalizePaged } from '../../../utils/pagination'
import Loading from '../../../components/Loading/Loading'
import { AdminEmptyState } from '../AdminShared'
import { formatAdminDate } from '../adminFormat'
import Pagination from '../../../components/Pagination/Pagination'
import SearchField from '../../../components/SearchField/SearchField'
import { useTranslation } from 'react-i18next'
import BaseInput from '../../../components/ui/BaseInput'
import BaseSelect from '../../../components/ui/BaseSelect'
import { resolveAdminError } from '../adminErrorResolver'

function toInstant(value, endOfDay = false) {
  if (!value) return undefined
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00'}`)
  return date.toISOString()
}

function AdminAssignedAccountsView({ onSetError, onSetNotice, token, embedded = false }) {
  const { t } = useTranslation()

  const statusOptions = [
    ['', t('admin.assignedAccounts.filter.allStatus')],
    ['DELIVERED', t('admin.assignedAccounts.status.DELIVERED')],
    ['REPLACED', t('admin.assignedAccounts.status.REPLACED')],
    ['REFUNDED', t('admin.assignedAccounts.status.REFUNDED')],
    ['EXPIRED', t('admin.assignedAccounts.status.EXPIRED')],
  ]

  const statusLabels = {
    DELIVERED: t('admin.assignedAccounts.status.DELIVERED'),
    REPLACED: t('admin.assignedAccounts.status.REPLACED'),
    REFUNDED: t('admin.assignedAccounts.status.REFUNDED'),
    EXPIRED: t('admin.assignedAccounts.status.EXPIRED'),
    DISABLED: t('admin.assignedAccounts.status.DISABLED'),
  }

  const [accounts, setAccounts] = useState([])
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [filters, setFilters] = useState({ deliveredFrom: '', deliveredTo: '', query: '', status: '' })
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [revealed, setRevealed] = useState({})
  const [revealingId, setRevealingId] = useState(null)

  const setViewError = useCallback((message) => {
    if (!message) return
    onSetError(resolveAdminError(message))
  }, [onSetError])

  const loadAccounts = useCallback(async (page) => {
    if (!token) return
    const targetPage = typeof page === 'number' ? page : currentPage
    setLoading(true)
    try {
      const data = await adminApi.getAssignedCredentials({
        deliveredFrom: toInstant(filters.deliveredFrom),
        deliveredTo: toInstant(filters.deliveredTo, true),
        page: targetPage,
        query: filters.query.trim() || undefined,
        status: filters.status || undefined,
      }, token)
      const { items, totalPages: pages } = normalizePaged(data, 50)
      setAccounts(items)
      setTotalPages(pages)
      setCurrentPage(targetPage)
    } catch (err) {
      const msg = resolveAdminError(err, t('admin.assignedAccounts.loadError'))
      onSetError(msg)
    } finally {
      setHasLoaded(true)
      setLoading(false)
    }
  }, [currentPage, filters, onSetError, t, token])

  useEffect(() => {
    setCurrentPage(0)
  }, [filters.query, filters.status, filters.deliveredFrom, filters.deliveredTo])

  useEffect(() => {
    const timer = window.setTimeout(() => loadAccounts(), 250)
    return () => window.clearTimeout(timer)
  }, [loadAccounts])

  const metrics = useMemo(() => ({
    active: accounts.filter((item) => item.status === 'DELIVERED').length,
    customers: new Set(accounts.map((item) => item.deliveredToUserId).filter(Boolean)).size,
    expired: accounts.filter((item) => item.status === 'EXPIRED' || (item.expiresAt && new Date(item.expiresAt) < new Date())).length,
    total: accounts.length,
  }), [accounts])

  const toggleReveal = async (account) => {
    if (revealed[account.id]) {
      setRevealed((current) => {
        const next = { ...current }
        delete next[account.id]
        return next
      })
      return
    }
    setRevealingId(account.id)
    setViewError('')
    try {
      const data = await adminApi.revealServiceCredential(account.id, token)
      setRevealed((current) => ({ ...current, [account.id]: data }))
      onSetNotice(t('admin.assignedAccounts.revealSuccess', { identifier: account.loginIdentifier }))
    } catch (err) {
      setViewError(err.message || t('admin.assignedAccounts.revealError'))
    } finally {
      setRevealingId(null)
    }
  }

  return (
    <div className={embedded ? 'assigned-accounts-embedded' : 'admin-view assigned-accounts-view'}>
      {!embedded && (
        <div className="admin-toolbar">
          <div>
            <span className="assigned-eyebrow">{t('admin.assignedAccounts.eyebrow')}</span>
            <h2>{t('admin.assignedAccounts.title')}</h2>
            <p>{t('admin.assignedAccounts.description')}</p>
          </div>
          <button type="button" className="admin-icon-button" onClick={loadAccounts} disabled={loading}>
            <RefreshCw size={17} className={loading ? 'spin' : ''} /> {t('admin.assignedAccounts.reload')}
          </button>
        </div>
      )}

      <div className="admin-metrics">
        <article className="admin-metric"><span>{t('admin.assignedAccounts.metrics.totalDelivered')}</span><strong>{metrics.total}</strong></article>
        <article className="admin-metric"><span>{t('admin.assignedAccounts.metrics.inUse')}</span><strong>{metrics.active}</strong></article>
        <article className="admin-metric"><span>{t('admin.assignedAccounts.metrics.customers')}</span><strong>{metrics.customers}</strong></article>
        <article className="admin-metric"><span>{t('admin.assignedAccounts.metrics.expired')}</span><strong>{metrics.expired}</strong></article>
      </div>

      <section className="admin-panel assigned-filters-panel">
        <div className="admin-filters assigned-filters">
          <SearchField
            className="assigned-search"
            value={filters.query}
            onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
            placeholder={t('admin.assignedAccounts.filter.searchPlaceholder')}
          />
          <BaseSelect
            value={filters.status}
            onChange={(value) => setFilters((current) => ({ ...current, status: value }))}
            options={statusOptions.map(([value, label]) => ({ value: value, label: label }))}
            placeholder={t('admin.assignedAccounts.filter.allStatus')}
          />
          <BaseInput
            type="date"
            title={t('admin.assignedAccounts.filter.fromDate')}
            value={filters.deliveredFrom}
            onChange={(event) => setFilters((current) => ({ ...current, deliveredFrom: event.target.value }))}
          />
          <BaseInput
            type="date"
            title={t('admin.assignedAccounts.filter.toDate')}
            value={filters.deliveredTo}
            onChange={(event) => setFilters((current) => ({ ...current, deliveredTo: event.target.value }))}
          />
        </div>
      </section>

      <section className="admin-panel assigned-list-panel">
        <div className="admin-panel-head">
          <div>
            <h3>{t('admin.assignedAccounts.table.listTitle')}</h3>
            <span>{t('admin.assignedAccounts.noResult', { count: accounts.length })}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {embedded && (
              <button
                type="button"
                className="admin-icon-button"
                onClick={loadAccounts}
                disabled={loading}
                title={t('admin.assignedAccounts.reload')}
                style={{ padding: '6px 10px' }}
              >
                <RefreshCw size={15} className={loading ? 'spin' : ''} />
              </button>
            )}
            <PackageOpen size={20} />
          </div>
        </div>

        {!hasLoaded && loading ? <Loading /> : accounts.length === 0 ? (
          <AdminEmptyState message={t('admin.assignedAccounts.empty.message')} hint={t('admin.assignedAccounts.empty.hint')} />
        ) : (
          <div className="assigned-table-wrap" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s ease' }}>
            <table className="assigned-table">
              <thead><tr><th>{t('admin.assignedAccounts.table.customer')}</th><th>{t('admin.assignedAccounts.table.serviceAccount')}</th><th>{t('admin.assignedAccounts.table.order')}</th><th>{t('admin.assignedAccounts.table.deliveredDate')}</th><th>{t('admin.assignedAccounts.table.expiresDate')}</th><th>{t('admin.assignedAccounts.table.status')}</th><th>{t('admin.assignedAccounts.table.info')}</th></tr></thead>
              <tbody>
                {accounts.map((account) => {
                  const secret = revealed[account.id]
                  return (
                    <tr key={account.id}>
                      <td data-label={t('admin.assignedAccounts.table.customer')}>
                        <strong>{account.deliveredToName || t('admin.assignedAccounts.noName')}</strong>
                        <small>{account.deliveredToEmail || '-'}</small>
                        {account.deliveredToPhone && <small>{account.deliveredToPhone}</small>}
                      </td>
                      <td data-label={t('admin.assignedAccounts.table.serviceAccount')}><strong>{account.serviceName}</strong><small>{account.loginIdentifier}</small></td>
                      <td data-label={t('admin.assignedAccounts.table.order')}><strong>{account.assignedOrderCode || '-'}</strong><small>#{account.assignedOrderId || '-'}</small></td>
                      <td data-label={t('admin.assignedAccounts.table.deliveredDate')}>{formatAdminDate(account.deliveredAt)}</td>
                      <td data-label={t('admin.assignedAccounts.table.expiresDate')}>{formatAdminDate(account.expiresAt)}</td>
                      <td data-label={t('admin.assignedAccounts.table.status')}><span className={`assigned-status ${String(account.status).toLowerCase()}`}>{statusLabels[account.status] || account.status}</span></td>
                      <td data-label={t('admin.assignedAccounts.table.info')}>
                        <button type="button" className="assigned-reveal" onClick={() => toggleReveal(account)} disabled={revealingId === account.id}>
                          {secret ? <EyeOff size={16} /> : <Eye size={16} />}
                          {secret ? t('admin.assignedAccounts.table.hide') : revealingId === account.id ? t('admin.assignedAccounts.table.loading') : t('admin.assignedAccounts.table.view')}
                        </button>
                        {secret && (
                          <div className="assigned-secret">
                            <KeyRound size={14} />
                            <span>{secret.passwordSecret || '-'}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              </table>
            </div>
          )}
          <Pagination
            currentPage={currentPage + 1}
            totalPages={totalPages}
            onPageChange={(page) => loadAccounts(page - 1)}
          />
        </section>
      </div>
    )
  }

  export default AdminAssignedAccountsView
