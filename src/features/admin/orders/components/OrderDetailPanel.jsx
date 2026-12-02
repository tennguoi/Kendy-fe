import { Ban, CircleCheck, CircleX, Download, MoreHorizontal, RefreshCw, RotateCcw, Save, UserCheck, ListTodo } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AdminEmptyState, AdminStatusBadge } from '../../AdminShared'
import { formatAdminDate, formatAdminMoney } from '../../adminFormat'
import { safeOrderBlock } from '../orders.utils'
import { printOrderInvoice } from '../../../../utils/invoicePrint'
import { manualWorkflowStatuses, getManualWorkflowStatusLabel } from '../orders.constants'
import BaseInput from '../../../../components/ui/BaseInput'
import BaseSelect from '../../../../components/ui/BaseSelect'
import BaseTextarea from '../../../../components/ui/BaseTextarea'

function OrderDetailPanel({
  activeOrder,
  admins = [],
  bulkRefundCodes,
  onBulkRefundCodesChange,
  onRunBulkRefund,
  onRunOrderAction,
  onSaveAdminNote,
  onSaveUserNote,
  onUpdateDraft,
  onUpdateManualTask,
  onUpdateManualWorkflow,
  orderForm,
  refundableOrder,
  selectedOrder,
  submitting,
}) {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState('info') // 'info' | 'process' | 'notes' | 'bulk' | 'manual'
  const [showActions, setShowActions] = useState(false)
  const isManualOrder = selectedOrder?.serviceType === 'MANUAL'
  const manualTasks = Array.isArray(orderForm.manualTasks) ? orderForm.manualTasks : []

  const updateManualTaskDraft = (index, patch) => {
    onUpdateDraft('manualTasks', manualTasks.map((task, taskIndex) => (
      taskIndex === index ? { ...task, ...patch } : task
    )))
  }

  const addManualTaskDraft = () => {
    onUpdateDraft('manualTasks', [
      ...manualTasks,
      { id: null, title: '', completed: false, sortOrder: manualTasks.length + 1 },
    ])
  }

  const removeManualTaskDraft = (index) => {
    onUpdateDraft('manualTasks', manualTasks.filter((_, taskIndex) => taskIndex !== index))
  }

  if (!selectedOrder) {
    return (
      <aside className="admin-panel admin-detail-panel">
        <AdminEmptyState message={t('admin.orders.detail.empty')} />
      </aside>
    )
  }

  return (
    <aside className="admin-panel admin-detail-panel">
      <div className="admin-panel-head" style={{ marginBottom: '10px' }}>
        <div>
          <h3>{selectedOrder.orderCode}</h3>
          <span style={{ fontSize: '13px', display: 'block', color: 'var(--kd-muted)' }}>{selectedOrder.serviceName}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button type="button" className="admin-icon-button" style={{ height: '34px', minHeight: '34px', fontSize: '13px' }} onClick={() => printOrderInvoice(selectedOrder)}>
            <Download size={16} />
            <span>{t('admin.orders.invoice')}</span>
          </button>
          <AdminStatusBadge status={selectedOrder.status} />
        </div>
      </div>

      {/* Internal Tabs for Mobile Optimization */}
      <div className="admin-tabs" style={{ marginBottom: '16px', display: 'flex', flexWrap: 'wrap', gap: '6px', borderBottom: '1px solid var(--kd-border)', paddingBottom: '12px' }}>
        <button
          type="button"
          className={activeTab === 'info' ? 'active' : ''}
          onClick={() => setActiveTab('info')}
          style={{ height: '30px', minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
        >
          Thông tin
        </button>
        <button
          type="button"
          className={activeTab === 'process' ? 'active' : ''}
          onClick={() => setActiveTab('process')}
          style={{ height: '30px', minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
        >
          Xử lý đơn
        </button>
        <button
          type="button"
          className={activeTab === 'notes' ? 'active' : ''}
          onClick={() => setActiveTab('notes')}
          style={{ height: '30px', minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
        >
          Ghi chú
        </button>
        <button
          type="button"
          className={activeTab === 'bulk' ? 'active' : ''}
          onClick={() => setActiveTab('bulk')}
          style={{ height: '30px', minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
        >
          Bulk refund
        </button>
        {isManualOrder && (
          <button
            type="button"
            className={activeTab === 'manual' ? 'active' : ''}
            onClick={() => setActiveTab('manual')}
            style={{ height: '30px', minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
          >
            Thủ công
          </button>
        )}
      </div>

      <div className="service-editor-sections">
        {activeTab === 'info' && (
          <section className="service-editor-section" style={{ border: 'none', background: 'transparent', padding: 0 }}>
            <dl className="admin-detail-list">
              <div><dt>Dịch vụ</dt><dd>{selectedOrder.serviceName}</dd></div>
              <div><dt>User ID</dt><dd>#{selectedOrder.userId}</dd></div>
              <div><dt>Số tiền</dt><dd>{formatAdminMoney(selectedOrder.amount)}</dd></div>
              {isManualOrder && <div><dt>Workflow</dt><dd>{getManualWorkflowStatusLabel(selectedOrder.manualWorkflowStatus)}</dd></div>}
              {isManualOrder && <div><dt>Admin phụ trách</dt><dd>{selectedOrder.assignedAdminName || (selectedOrder.assignedAdminId ? `#${selectedOrder.assignedAdminId}` : 'Chưa gán')}</dd></div>}
              <div><dt>Tạo lúc</dt><dd>{formatAdminDate(selectedOrder.createdAt)}</dd></div>
              <div><dt>Hạn xử lý</dt><dd>{formatAdminDate(selectedOrder.processingDeadlineAt)}</dd></div>
              <div><dt>Hoàn thành</dt><dd>{formatAdminDate(selectedOrder.completedAt)}</dd></div>
            </dl>

            {selectedOrder.delivery && (
              <div className="admin-code-block" style={{ marginTop: '12px' }}>
                <strong>Tài khoản đã giao</strong>
                <dl className="admin-detail-list" style={{ marginTop: '10px' }}>
                  <div><dt>Tài khoản</dt><dd>{selectedOrder.delivery.loginIdentifier || '-'}</dd></div>
                  <div><dt>Mật khẩu</dt><dd>{selectedOrder.delivery.passwordSecret || '-'}</dd></div>
                  <div><dt>Recovery</dt><dd>{selectedOrder.delivery.recoveryInfo || '-'}</dd></div>
                  <div><dt>2FA</dt><dd>{selectedOrder.delivery.twoFactorSecret || '-'}</dd></div>
                  <div><dt>Đã giao</dt><dd>{formatAdminDate(selectedOrder.delivery.deliveredAt)}</dd></div>
                  <div><dt>Hết hạn</dt><dd>{formatAdminDate(selectedOrder.delivery.expiresAt)}</dd></div>
                  <div><dt>Bảo hành</dt><dd>{formatAdminDate(selectedOrder.delivery.warrantyUntil)}</dd></div>
                </dl>
                {selectedOrder.delivery.usageNote && <pre>{selectedOrder.delivery.usageNote}</pre>}
              </div>
            )}

            <div className="admin-code-block" style={{ marginTop: '12px' }}>
              <strong>Input khách gửi</strong>
              <pre>{safeOrderBlock(selectedOrder.inputData)}</pre>
            </div>
            <div className="admin-code-block">
              <strong>Kết quả xử lý</strong>
              <pre>{safeOrderBlock(selectedOrder.resultData)}</pre>
            </div>
            <div className="admin-code-block">
              <strong>Ghi chú admin</strong>
              <pre>{selectedOrder.adminNote || 'Chưa có ghi chú'}</pre>
            </div>
            <div className="admin-code-block">
              <strong>Ghi chú user</strong>
              <pre>{selectedOrder.userNote || 'Chưa có ghi chú'}</pre>
            </div>
          </section>
        )}

        {activeTab === 'process' && (
          <form className="admin-form compact order-action-form" onSubmit={(event) => event.preventDefault()}>
            <div className="admin-panel-head compact-head" style={{ marginTop: 0 }}>
              <h3>Xử lý đơn hàng</h3>
              <span>{activeOrder ? 'Đơn còn thao tác' : 'Trạng thái đã khóa'}</span>
            </div>
            <label>
              <span>Kết quả hoặc lý do lỗi</span>
              <BaseTextarea
                value={orderForm.resultData}
                onChange={(value) => onUpdateDraft('resultData', value)}
                placeholder="Nhập kết quả trả khách hoặc mô tả lỗi xử lý"
                rows="4"
              />
            </label>
            <label>
              <span>Lý do hủy/refund</span>
              <BaseTextarea
                value={orderForm.reason}
                onChange={(value) => onUpdateDraft('reason', value)}
                placeholder="Bắt buộc khi hủy đơn hoặc refund"
                rows="3"
              />
            </label>
            <label>
              <span>Số phút gia hạn</span>
              <BaseInput
                value={orderForm.minutes}
                onChange={(value) => onUpdateDraft('minutes', value)}
                inputMode="numeric"
                placeholder="60"
              />
            </label>
            <div className="admin-action-row" style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="admin-row-menu-button"
                aria-expanded={showActions}
                aria-label="Order actions"
                onClick={(e) => { e.stopPropagation(); setShowActions((v) => !v) }}
              >
                <MoreHorizontal size={18} />
              </button>
              {showActions && (
                <span className="admin-row-toolbar" style={{ position: 'absolute', top: '100%', right: 0, transform: 'none', zIndex: 10 }}>
                  <button type="button" disabled={submitting || !activeOrder} onClick={() => { onRunOrderAction('complete'); setShowActions(false) }}>
                    <CircleCheck size={15} /> {t('admin.orders.detail.actionComplete')}
                  </button>
                  <button type="button" disabled={submitting || !activeOrder} onClick={() => { onRunOrderAction('fail'); setShowActions(false) }}>
                    <CircleX size={15} /> {t('admin.orders.detail.actionFail')}
                  </button>
                  <button type="button" className="danger" disabled={submitting || !activeOrder} onClick={() => { onRunOrderAction('cancel'); setShowActions(false) }}>
                    <Ban size={15} /> {t('admin.orders.detail.actionCancel')}
                  </button>
                  <button type="button" className="danger" disabled={submitting || !refundableOrder} onClick={() => { onRunOrderAction('refund'); setShowActions(false) }}>
                    <RotateCcw size={15} /> {t('admin.orders.detail.actionRefund')}
                  </button>
                  <button type="button" disabled={submitting || !activeOrder} onClick={() => { onRunOrderAction('extend'); setShowActions(false) }}>
                    <RefreshCw size={15} /> {t('admin.orders.detail.actionExtend')}
                  </button>
                  <button type="button" disabled={submitting || selectedOrder.status === 'REFUNDED'} onClick={() => { onRunOrderAction('reprocess'); setShowActions(false) }}>
                    <RotateCcw size={15} /> {t('admin.orders.detail.actionReprocess')}
                  </button>
                </span>
              )}
            </div>
          </form>
        )}

        {activeTab === 'notes' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <form className="admin-form compact" onSubmit={onSaveAdminNote}>
              <div className="admin-panel-head compact-head" style={{ marginTop: 0 }}>
                <h3>Ghi chú nội bộ</h3>
                <Save size={18} strokeWidth={2} aria-hidden="true" />
              </div>
              <label>
                <span>Note admin (chỉ admin thấy)</span>
                <BaseTextarea
                  value={orderForm.adminNote}
                  onChange={(value) => onUpdateDraft('adminNote', value)}
                  placeholder="Ghi chú chỉ dành cho quản trị"
                  rows="3"
                  required
                />
              </label>
              <button type="submit" disabled={submitting} className="admin-primary-button" style={{ height: '34px', minHeight: '34px', fontSize: '13px' }}>
                <Save size={16} />
                <span>Lưu note admin</span>
              </button>
            </form>

            <form className="admin-form compact" onSubmit={onSaveUserNote}>
              <div className="admin-panel-head compact-head" style={{ marginTop: 0 }}>
                <h3>Ghi chú cho user</h3>
                <Save size={18} strokeWidth={2} aria-hidden="true" />
              </div>
              <label>
                <span>User note (khách sẽ thấy)</span>
                <BaseTextarea
                  value={orderForm.userNote}
                  onChange={(value) => onUpdateDraft('userNote', value)}
                  placeholder="Ghi chú hiển thị cho khách"
                  rows="3"
                  required
                />
              </label>
              <button type="submit" disabled={submitting} className="admin-primary-button" style={{ height: '34px', minHeight: '34px', fontSize: '13px' }}>
                <Save size={16} />
                <span>Lưu note user</span>
              </button>
            </form>
          </div>
        )}

        {activeTab === 'bulk' && (
          <form className="admin-form compact" onSubmit={onRunBulkRefund}>
            <div className="admin-panel-head compact-head" style={{ marginTop: 0 }}>
              <h3>Bulk refund hàng loạt</h3>
              <RotateCcw size={18} strokeWidth={2} aria-hidden="true" />
            </div>
            <label>
              <span>Danh sách mã đơn</span>
              <BaseTextarea
                value={bulkRefundCodes}
                onChange={(value) => onBulkRefundCodesChange(value)}
                placeholder="Nhập nhiều mã đơn, cách nhau bằng dấu phẩy hoặc xuống dòng"
                rows="4"
                required
              />
            </label>
            <div className="admin-action-row" style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="admin-icon-button" style={{ height: '34px', minHeight: '34px', fontSize: '13px' }} onClick={() => onBulkRefundCodesChange(selectedOrder.orderCode)}>
                Sử dụng mã đơn này
              </button>
              <button type="submit" className="admin-danger-button slim" style={{ height: '34px', minHeight: '34px', fontSize: '13px' }} disabled={submitting}>
                Bắt đầu Bulk Refund
              </button>
            </div>
          </form>
        )}

        {activeTab === 'manual' && isManualOrder && (
          <form className="admin-form compact" onSubmit={(event) => { event.preventDefault(); onUpdateManualWorkflow(selectedOrder.orderCode) }}>
            <div className="admin-panel-head compact-head" style={{ marginTop: 0 }}>
              <h3>Xử lý thủ công</h3>
              <ListTodo size={18} strokeWidth={2} aria-hidden="true" />
            </div>
            <label>
              <span>Admin phụ trách</span>
              <BaseSelect
                value={orderForm.assignedAdminId || ''}
                onChange={(value) => onUpdateDraft('assignedAdminId', value)}
                options={[
                  { value: '', label: 'Chưa gán' },
                  ...admins.map((admin) => ({
                    value: admin.id,
                    label: `${admin.name || admin.email} #${admin.id}`,
                  })),
                ]}
              />
            </label>
            <label>
              <span>Trạng thái workflow</span>
              <BaseSelect
                value={orderForm.manualWorkflowStatus || 'NEW_REQUEST'}
                onChange={(value) => onUpdateDraft('manualWorkflowStatus', value)}
                options={manualWorkflowStatuses.map((status) => ({
                  value: status,
                  label: getManualWorkflowStatusLabel(status),
                }))}
              />
            </label>
            <label>
              <span>Hạn xử lý</span>
              <BaseInput
                type="datetime-local"
                value={orderForm.processingDeadlineAt || ''}
                onChange={(value) => onUpdateDraft('processingDeadlineAt', value)}
              />
            </label>
            <div className="admin-form-field">
              <span>Checklist thao tác</span>
              <div style={{ display: 'grid', gap: '8px' }}>
                {manualTasks.map((task, index) => (
                  <div key={task.id || index} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', gap: '8px', alignItems: 'center' }}>
                    <BaseInput
                      type="checkbox"
                      checked={Boolean(task.completed)}
                      disabled={submitting}
                      onChange={(value) => {
                        updateManualTaskDraft(index, { completed: value })
                        if (task.id) {
                          onUpdateManualTask(selectedOrder.orderCode, task, value)
                        }
                      }}
                      aria-label={`Hoàn thành ${task.title || `bước ${index + 1}`}`}
                    />
                    <BaseInput
                      value={task.title || ''}
                      onChange={(value) => updateManualTaskDraft(index, { title: value })}
                      placeholder={`Bước ${index + 1}`}
                    />
                    <button type="button" className="admin-icon-button" onClick={() => removeManualTaskDraft(index)}>
                      Xóa
                    </button>
                  </div>
                ))}
                {manualTasks.length === 0 && <small>Chưa có checklist. Bấm thêm bước để tạo quy trình.</small>}
                <button type="button" className="admin-icon-button" onClick={addManualTaskDraft}>
                  Thêm bước
                </button>
              </div>
            </div>
            <label>
              <span>Ghi chú admin</span>
              <BaseTextarea
                value={orderForm.adminNote || ''}
                onChange={(value) => onUpdateDraft('adminNote', value)}
                placeholder="Ghi chú nội bộ về tiến trình xử lý"
                rows="3"
              />
            </label>
            <div className="admin-action-row">
              <button type="submit" className="admin-primary-button" style={{ height: '34px', minHeight: '34px', fontSize: '13px' }} disabled={submitting}>
                <Save size={16} />
                <span>Cập nhật workflow</span>
              </button>
            </div>

            {selectedOrder.assignedAdminId && (
              <div className="admin-code-block" style={{ marginTop: '12px' }}>
                <strong><UserCheck size={15} /> Admin đã phân công: #{selectedOrder.assignedAdminId}</strong>
                {selectedOrder.processingDeadlineAt && <p>Hạn: {formatAdminDate(selectedOrder.processingDeadlineAt)}</p>}
                {Array.isArray(selectedOrder.manualTasks) && selectedOrder.manualTasks.length > 0 && (
                  <>
                    <p>Checklist:</p>
                    <ul style={{ display: 'grid', gap: '6px', paddingLeft: '18px' }}>
                      {selectedOrder.manualTasks.map((task) => (
                        <li key={task.id}>
                          {task.completed ? '[x]' : '[ ]'} {task.title}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </form>
        )}
      </div>
    </aside>
  )
}

export default OrderDetailPanel
