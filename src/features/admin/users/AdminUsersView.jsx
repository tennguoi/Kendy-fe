import { RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminApi } from '../../../api/admin.api'
import { normalizeList, normalizePaged } from '../../../utils/pagination'
import AdminDrawer from '../AdminDrawer'
import UserDetailPanel from './components/UserDetailPanel'
import UserListPanel from './components/UserListPanel'
import UsersFilterBar from './components/UsersFilterBar'
import Pagination from '../../../components/Pagination/Pagination'
import Loading from '../../../components/Loading/Loading'
import { resolveAdminError } from '../adminErrorResolver'

function AdminUsersView({
  onSetError,
  onSetNotice,
  token,
}) {
  const [activeDetailTab, setActiveDetailTab] = useState('orders')
  const [adjustForm, setAdjustForm] = useState({ amount: '', confirmationPassword: '', direction: 'CREDIT', reason: '' })
  const [bulkStatusForm, setBulkStatusForm] = useState({ ids: '', reason: '' })
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [detail, setDetail] = useState(null)
  const [detailData, setDetailData] = useState({ apiKeys: [], audit: [], orders: [], sessions: [], tickets: [], wallet: [] })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [hasLoadedUsers, setHasLoadedUsers] = useState(false)
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [roleForm, setRoleForm] = useState({ reason: '', role: 'USER' })
  const [selectedId, setSelectedId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [users, setUsers] = useState([])
  const { t } = useTranslation()

  const selectedUser = users.find((user) => user.id === selectedId) || users[0]

  const setViewError = useCallback((message) => {
    if (!message) return
    onSetError(resolveAdminError(message))
  }, [onSetError])

  const loadUsers = useCallback(async (page) => {
    if (!token) {
      setLoading(true)
      setHasLoadedUsers(false)
      return
    }

    const targetPage = typeof page === 'number' ? page : currentPage
    setLoading(true)
    try {
      const data = await adminApi.searchUsers({ query: query.trim(), status: statusFilter, page: targetPage }, token)
      const { items, totalPages: pages } = normalizePaged(data, 50)
      setUsers(items)
      setTotalPages(pages)
      setCurrentPage(targetPage)
      setSelectedId((current) => (
        current && items.some((user) => user.id === current)
          ? current
          : items[0]?.id || null
      ))
    } catch (err) {
      const msg = resolveAdminError(err, t('admin.users.loadError'))
      onSetError(msg)
    } finally {
      setHasLoadedUsers(true)
      setLoading(false)
    }
  }, [currentPage, onSetError, query, statusFilter, t, token])

  const loadUserDetail = useCallback(async (userId) => {
    if (!token || !userId) {
      setDetail(null)
      setDetailData({ audit: [], orders: [], sessions: [], tickets: [], wallet: [] })
      return
    }

    setViewError('')
    try {
      const [profile, orders, wallet, tickets, sessions, audit, apiKeys] = await Promise.all([
        adminApi.getUserDetail(userId, token),
        adminApi.getUserOrders(userId, token),
        adminApi.getUserWalletTransactions(userId, token),
        adminApi.getUserTickets(userId, token),
        adminApi.getUserSessions(userId, token),
        adminApi.getAuditLogs({ actorUserId: userId, targetId: userId }, token),
        adminApi.getUserApiKeys(userId, token),
      ])
      setDetail(profile)
      setDetailData({
        apiKeys: normalizeList(apiKeys),
        audit: normalizeList(audit),
        orders: normalizeList(orders),
        sessions: normalizeList(sessions),
        tickets: normalizeList(tickets),
        wallet: normalizeList(wallet),
      })
      setRoleForm((current) => ({ ...current, role: profile.user.role || 'USER' }))
    } catch (err) {
      setViewError(err.message || t('admin.users.loadDetailError'))
    }
  }, [setViewError, token])

  useEffect(() => {
    setCurrentPage(0)
  }, [query, statusFilter])

  useEffect(() => {
    const timer = window.setTimeout(() => loadUsers(), 250)
    return () => window.clearTimeout(timer)
  }, [loadUsers])

  useEffect(() => {
    const timer = window.setTimeout(() => loadUserDetail(selectedUser?.id), 0)
    return () => window.clearTimeout(timer)
  }, [loadUserDetail, selectedUser?.id])

  const patchUser = (saved) => {
    setUsers((items) => normalizeList(items).map((item) => (item.id === saved.id ? saved : item)))
  }

  const updateStatus = async (status, targetUser = selectedUser) => {
    if (!targetUser) {
      return
    }

    setSubmitting(true)
    setViewError('')
    try {
      const saved = await adminApi.updateUserStatus(targetUser.id, {
        reason: status === 'LOCKED' ? t('admin.users.detail.lockReason') : t('admin.users.detail.unlockReason'),
        status,
        version: targetUser.version,
      }, token)
      patchUser(saved)
      setSelectedId(saved.id)
      onSetNotice(t('admin.users.statusUpdateSuccess', { email: saved.email }))
    } catch (err) {
      onSetError(resolveAdminError(err, t('admin.users.statusUpdateError')))
    } finally {
      setSubmitting(false)
    }
  }

  const updateRole = async (event) => {
    event.preventDefault()
    if (!selectedUser) {
      return
    }

    setSubmitting(true)
    setViewError('')
    try {
      const saved = await adminApi.updateUserRole(selectedUser.id, {
        reason: roleForm.reason.trim(),
        role: roleForm.role,
        version: selectedUser.version,
      }, token)
      patchUser(saved)
      setRoleForm({ reason: '', role: saved.role })
      await loadUserDetail(saved.id)
      onSetNotice(t('admin.users.roleUpdateSuccess', { email: saved.email }))
    } catch (err) {
      onSetError(resolveAdminError(err, t('admin.users.roleUpdateError')))
    } finally {
      setSubmitting(false)
    }
  }

  const adjustWallet = async (event) => {
    event.preventDefault()
    if (!selectedUser) {
      return
    }

    setSubmitting(true)
    setViewError('')
    try {
      await adminApi.adjustWallet(selectedUser.id, {
        amount: Number(adjustForm.amount),
        confirmationPassword: adjustForm.confirmationPassword.trim(),
        direction: adjustForm.direction,
        reason: adjustForm.reason.trim(),
      }, token)
      setAdjustForm({ amount: '', confirmationPassword: '', direction: 'CREDIT', reason: '' })
      await loadUsers()
      await loadUserDetail(selectedUser.id)
      onSetNotice(t('admin.users.walletAdjustSuccess', { email: selectedUser.email }))
    } catch (err) {
      onSetError(resolveAdminError(err, t('admin.users.walletAdjustError')))
    } finally {
      setSubmitting(false)
    }
  }

  const revokeApiKey = async (keyId) => {
    if (!selectedUser) {
      return
    }

    setSubmitting(true)
    setViewError('')
    try {
      await adminApi.revokeUserApiKey(selectedUser.id, keyId, token)
      await loadUserDetail(selectedUser.id)
      onSetNotice(t('admin.users.apiKeyRevokeSuccess', { id: keyId }))
    } catch (err) {
      onSetError(resolveAdminError(err, t('admin.users.apiKeyRevokeError')))
    } finally {
      setSubmitting(false)
    }
  }

  const revokeSession = async (sessionId) => {
    if (!selectedUser) {
      return
    }

    setSubmitting(true)
    setViewError('')
    try {
      await adminApi.revokeUserSession(selectedUser.id, sessionId, token)
      await loadUserDetail(selectedUser.id)
      onSetNotice(t('admin.users.sessionRevokeSuccess', { id: sessionId }))
    } catch (err) {
      onSetError(resolveAdminError(err, t('admin.users.sessionRevokeError')))
    } finally {
      setSubmitting(false)
    }
  }

  const runBulkUserStatus = async (status) => {
    const ids = bulkStatusForm.ids
      .split(/[\s,]+/)
      .map((id) => id.trim())
      .filter(Boolean)

    if (ids.length === 0) {
      onSetError(t('admin.users.bulkIdsRequired'))
      return
    }

    setSubmitting(true)
    setViewError('')
    try {
      const payload = { ids, reason: bulkStatusForm.reason.trim() || t('admin.users.detail.bulkReason') }
      const saved = status === 'LOCKED'
        ? await adminApi.bulkLockUsers(payload, token)
        : await adminApi.bulkUnlockUsers(payload, token)
      saved.forEach(patchUser)
      setBulkStatusForm({ ids: '', reason: '' })
      await loadUsers()
      onSetNotice(t('admin.users.bulkUpdateSuccess', { count: saved.length }))
    } catch (err) {
      onSetError(resolveAdminError(err, t('admin.users.bulkUpdateError')))
    } finally {
      setSubmitting(false)
    }
  }

  const selectUser = (userId, options = {}) => {
    setSelectedId(userId)
    if (options.openDrawer !== false) {
      setDrawerOpen(true)
    }
  }

  return (
    <section className="admin-view">
      <div className="admin-toolbar">
        <div className="admin-toolbar-info">
          <div>
            <h2>{t('admin.users.title')}</h2>
          </div>
          {users.length > 0 && (
            <div className="admin-quick-stats">
              <span className="admin-quick-stat"><strong>{users.length}</strong> {t('admin.users.accounts')}</span>
            </div>
          )}
        </div>
        <button type="button" className={`admin-icon-button ${loading ? 'loading' : ''}`} onClick={loadUsers} disabled={loading}>
          <RefreshCw size={18} strokeWidth={2} aria-hidden="true" />
          <span>{t('admin.users.reload')}</span>
        </button>
      </div>

      {!hasLoadedUsers && loading && <Loading fullScreen={false} message={t('admin.users.loading')} subMessage="" />}


      <UsersFilterBar
        onQueryChange={setQuery}
        onStatusFilterChange={setStatusFilter}
        query={query}
        statusFilter={statusFilter}
      />

      <UserListPanel
        adjustForm={adjustForm}
        bulkStatusForm={bulkStatusForm}
        hasLoadedUsers={hasLoadedUsers}
        onAdjustFormChange={setAdjustForm}
        onAdjustWallet={adjustWallet}
        onBulkStatusFormChange={setBulkStatusForm}
        onRoleFormChange={setRoleForm}
        onRunBulkUserStatus={runBulkUserStatus}
        onSelectUser={selectUser}
        onUpdateRole={updateRole}
        onUpdateStatus={updateStatus}
        roleForm={roleForm}
        selectedUser={selectedUser}
        submitting={submitting}
        users={users}
      />

      <Pagination
        currentPage={currentPage + 1}
        totalPages={totalPages}
        onPageChange={(page) => loadUsers(page - 1)}
      />

      <AdminDrawer
        isOpen={drawerOpen && Boolean(selectedUser)}
        onClose={() => setDrawerOpen(false)}
        title={selectedUser?.name || selectedUser?.email || t('admin.users.drawerTitle')}
        width="600px"
      >
        <UserDetailPanel
          activeDetailTab={activeDetailTab}
          detail={detail}
          detailData={detailData}
          hasLoadedUsers={hasLoadedUsers}
          onActiveDetailTabChange={setActiveDetailTab}
          onRevokeApiKey={revokeApiKey}
          onRevokeSession={revokeSession}
          selectedUser={selectedUser}
          submitting={submitting}
        />
      </AdminDrawer>
    </section>
  )
}

export default AdminUsersView
