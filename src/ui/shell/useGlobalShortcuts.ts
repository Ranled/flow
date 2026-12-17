import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFlowStore } from '../../state/useFlowStore';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function useGlobalShortcuts(): void {
  const navigate = useNavigate();
  const location = useLocation();
  const togglePrivacy = useFlowStore((s) => s.togglePrivacy);
  const toggleWorkspace = useFlowStore((s) => s.toggleWorkspace);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      const key = event.key;

      if (key === 'n' || key === 'N') {
        event.preventDefault();
        navigate('/add');
        return;
      }

      if (key === 'p' || key === 'P') {
        event.preventDefault();
        togglePrivacy();
        return;
      }

      if (key === 'w' || key === 'W') {
        event.preventDefault();
        toggleWorkspace();
        return;
      }

      if (key === '/') {
        event.preventDefault();
        navigate('/activity?focus=search');
        return;
      }

      if (key === 'Escape') {
        const state = useFlowStore.getState();
        if (state.selectMode) {
          event.preventDefault();
          state.clearSelection();
          return;
        }
        if (location.pathname !== '/') {
          event.preventDefault();
          if (window.history.length > 1) {
            navigate(-1);
          } else {
            navigate('/');
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [location.pathname, navigate, togglePrivacy, toggleWorkspace]);
}
