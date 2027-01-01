import { createRoot } from 'react-dom/client';
import { VayuApp } from './App';
import './styles/vayu.css';

function mountVayu(): void {
  if (document.getElementById('vayu-root')) {
    return;
  }
  const container = document.createElement('div');
  container.id = 'vayu-root';
  document.body.appendChild(container);
  createRoot(container).render(<VayuApp />);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountVayu, { once: true });
} else {
  mountVayu();
}
