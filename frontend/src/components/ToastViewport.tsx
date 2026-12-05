import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore } from '../store/useToastStore';

export function ToastViewport() {
  const items = useToastStore((state) => state.items);
  const dismiss = useToastStore((state) => state.dismiss);
  return <div className="toast-viewport" aria-live="polite" aria-relevant="additions text">
    {items.map((item) => <div className={`toast toast-${item.kind}`} key={item.id} role={item.kind === 'error' ? 'alert' : 'status'}>
      {item.kind === 'success' ? <CheckCircle2 size={16} /> : item.kind === 'error' ? <XCircle size={16} /> : <Info size={16} />}
      <span>{item.message}</span><button type="button" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}><X size={14} /></button>
    </div>)}
  </div>;
}
