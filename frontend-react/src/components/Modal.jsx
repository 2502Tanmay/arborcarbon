import React from 'react';

export default function Modal({ title, isOpen, onClose, onSave, saveLabel = "Save", children }) {
  if (!isOpen) return null;
  return (
    <div className="modal-bg">
      <div className="modal" role="dialog">
        <h2>{title}</h2>
        {children}
        <div className="actions">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          {onSave && <button className="btn" onClick={onSave}>{saveLabel}</button>}
        </div>
      </div>
    </div>
  );
}
