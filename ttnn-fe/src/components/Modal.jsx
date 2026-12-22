import React from "react";
import { X } from "lucide-react";
export function Modal({ title, close, children }) {
  return (
    <dialog
      ref={(e) => {
        if (e && !e.open) e.showModal();
      }}
      onCancel={close}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Đóng" className="plain" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
