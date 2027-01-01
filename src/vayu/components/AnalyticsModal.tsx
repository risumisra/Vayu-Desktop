import { useEffect, useState, type FC } from 'react';
import type { ChatAnalyticsRow } from '../types';
import { tauriBridge } from '../core/tauriBridge';
import { CloseIcon } from '../icons';

interface AnalyticsModalProps {
  onClose: () => void;
}

export const AnalyticsModal: FC<AnalyticsModalProps> = ({ onClose }) => {
  const [rows, setRows] = useState<ChatAnalyticsRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void tauriBridge.getOfflineAnalytics().then((data) => {
      setRows(data);
      setLoading(false);
    });
  }, []);

  const totalMessages = rows.reduce((sum, r) => sum + r.messageCount, 0);
  const totalDeleted = rows.reduce((sum, r) => sum + r.deletedCount, 0);
  const totalEdited = rows.reduce((sum, r) => sum + r.editedCount, 0);

  return (
    <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label="Offline Chat Analytics">
      <div className="vayu-modal">
        <div className="vayu-modal-header">
          <h2 className="vayu-modal-title">Offline Chat Analytics</h2>
          <button type="button" className="vayu-btn-icon" aria-label="Close" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="vayu-modal-body">
          <div className="vayu-card">
            <div className="vayu-row">
              <div className="vayu-row-meta">
                <div className="vayu-row-title">Local SQLite Summary</div>
                <div className="vayu-row-subtitle">
                  Stored strictly on this PC in %APPDATA%\Vayu\vayu_history.db
                </div>
              </div>
              <div className="vayu-row-title" style={{ fontSize: 13 }}>
                {totalMessages} msgs / {totalDeleted} deleted / {totalEdited} edited
              </div>
            </div>
          </div>

          <div className="vayu-section-label">Per-Chat Counts</div>
          <div className="vayu-card">
            {loading ? (
              <div className="vayu-row">
                <div className="vayu-row-subtitle">Loading local analytics...</div>
              </div>
            ) : rows.length === 0 ? (
              <div className="vayu-row">
                <div className="vayu-row-subtitle">No local activity recorded yet.</div>
              </div>
            ) : (
              rows.map((row) => (
                <div key={row.chatId} className="vayu-row">
                  <div className="vayu-row-meta">
                    <div className="vayu-row-title">Chat {row.chatId}</div>
                    <div className="vayu-row-subtitle">
                      Last updated {row.lastActivity ? new Date(row.lastActivity).toLocaleString() : 'N/A'}
                    </div>
                  </div>
                  <div className="vayu-row-subtitle" style={{ textAlign: 'right' }}>
                    {row.messageCount} msgs | {row.deletedCount} del | {row.editedCount} edit
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="vayu-modal-footer">
          <span className="vayu-footer-text">Offline only</span>
          <button type="button" className="vayu-btn primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
