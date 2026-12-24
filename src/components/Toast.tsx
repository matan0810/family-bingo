import { useToast } from '../ui/toast';

export function Toast() {
  const { text, shown } = useToast();
  return (
    <div id="toast" role="status" className={shown ? 'show' : undefined}>
      {text}
    </div>
  );
}
