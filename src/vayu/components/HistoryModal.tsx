import { useEffect, useState, type FC } from 'react';
import type { DeletedMessageRecord, EditHistoryRecord } from '../types';
import { tauriBridge } from '../core/tauriBridge';
import { CloseIcon } from '../icons';

interface HistoryModalProps {
  activeChatId: string | null;
  onClose: () => void;
  onToast: (message: string) => void;
}

export const HistoryModal: FC<HistoryModalProps> = ({ activeChatId, onClose, onToast }) => {
  const [tab, setTab] = useState<'deleted' | 'edited'>('deleted');
  const [deleted, setDeleted] = useState<DeletedMessageRecord[]>([]);
  const [edits, setEdits] = useState<EditHistoryRecord[]>([]);

  useEffect(() => {
    void tauriBridge.listDeletedMessages(undefined, 150).then(setDeleted);
    if (activeChatId) {
      void tauriBridge.listEditHistory(activeChatId).then(setEdits);
    }
  }, [activeChatId]);

  const handleClear = async () => {
    await tauriBridge.clearHistory();
    setDeleted([]);
    setEdits([]);
    onToast('Local history cleared');
  };

  return (
    <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label="Anti-Delete & Edit History">
      <div className="vayu-modal">
        <div className="vayu-modal-header">
          <h2 className="vayu-modal-title">Anti-Delete &amp; Edit History</h2>
          <button type="button" className="vayu-btn-icon" aria-label="Close" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>
        <div className="vayu-tabs">
          <button
            type="button"
            className={`vayu-tab${tab === 'deleted' ? ' active' : ''}`}
            onClick={() => setTab('deleted')}
          >
            Deleted Messages ({deleted.length})
          </button>
          <button
            type="button"
            className={`vayu-tab${tab === 'edited' ? ' active' : ''}`}
            onClick={() => setTab('edited')}
          >
            Edited History ({edits.length})
          </button>
        </div>
        <div className="vayu-modal-body">
          <div className="vayu-card">
            {tab === 'deleted' ? (
              deleted.length === 0 ? (
                <div className="vayu-row">
                  <div className="vayu-row-subtitle">No deleted messages captured yet.</div>
                </div>
              ) : (
                deleted.map((item) => (
                  <div key={item.id} className="vayu-row">
                    <div className="vayu-row-meta">
                      <div className="vayu-row-title">
                        {item.senderName || `Chat ${item.chatId}`} #{item.messageId}
                        <span className="vayu-badge-deleted">deleted</span>
                      </div>
                      <div className="vayu-row-subtitle">
                        {item.text || `[${item.mediaType || 'media'}]`}
                      </div>
                    </div>
                    <div className="vayu-row-subtitle">
                      {new Date(item.deletedAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )
            ) : edits.length === 0 ? (
              <div className="vayu-row">
                <div className="vayu-row-subtitle">
                  {activeChatId ? 'No edit revisions captured for this chat.' : 'Open a chat to view edit revisions.'}
                </div>
              </div>
            ) : (
              edits.map((item) => (
                <div key={item.id} className="vayu-row">
                  <div className="vayu-row-meta">
                    <div className="vayu-row-title">
                      Message #{item.messageId}
                      <span className="vayu-badge-edited">edited</span>
                    </div>
                    <div className="vayu-row-subtitle">Before: {item.previousText}</div>
                    <div className="vayu-row-subtitle">After: {item.newText}</div>
                  </div>
                  <div className="vayu-row-subtitle">
                    {new Date(item.editedAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="vayu-modal-footer">
          <button type="button" className="vayu-btn danger" onClick={() => void handleClear()}>
            Clear History
          </button>
          <button type="button" className="vayu-btn primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
