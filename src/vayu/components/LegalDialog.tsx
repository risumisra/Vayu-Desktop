import type { FC } from 'react';
import { VAYU_FOOTER_TEXT, VAYU_LINKS } from '../constants';
import { openExternalUrl } from '../core/tauriBridge';

interface LegalDialogProps {
  onClose: () => void;
}

export const LegalDialog: FC<LegalDialogProps> = ({ onClose }) => (
  <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label="Legal & Open Source Licenses">
    <div className="vayu-modal compact">
      <div className="vayu-modal-header">
        <h2 className="vayu-modal-title">Legal &amp; Open Source Licenses</h2>
      </div>
      <div className="vayu-modal-body">
        <div className="vayu-card">
          <div className="vayu-row">
            <div className="vayu-row-meta">
              <div className="vayu-row-title">Vayu</div>
              <div className="vayu-row-subtitle">Licensed under GNU GPL v3.0 or later.</div>
            </div>
          </div>
          <div className="vayu-row">
            <div className="vayu-row-subtitle">{VAYU_FOOTER_TEXT}</div>
          </div>
        </div>
      </div>
      <div className="vayu-modal-footer">
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="vayu-btn"
            onClick={() => void openExternalUrl(VAYU_LINKS.license)}
          >
            GPLv3 License
          </button>
          <button
            type="button"
            className="vayu-btn"
            onClick={() => void openExternalUrl(VAYU_LINKS.website)}
          >
            Website
          </button>
        </div>
        <button type="button" className="vayu-btn primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  </div>
);
