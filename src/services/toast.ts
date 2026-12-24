type ToastListener = (message: string) => void;

let listener: ToastListener | null = null;

export function subscribeToast(next: ToastListener): () => void {
  listener = next;
  return () => {
    if (listener === next) {
      listener = null;
    }
  };
}

export function publishToast(message: string): boolean {
  if (!listener) {
    return false;
  }
  listener(message);
  return true;
}
