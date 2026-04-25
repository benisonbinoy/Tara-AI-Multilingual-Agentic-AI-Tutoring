import * as React from 'react';
import { toast as sonnerToast, Toaster } from 'sonner';

type Toast = Parameters<typeof sonnerToast>[0];

const ToastProvider = () => {
  return (
    <Toaster
      position='top-right'
      toastOptions={{
        style: {
          background: 'hsl(var(--background))',
          color: 'hsl(var(--foreground))',
          border: '1px solid hsl(var(--border))'
        }
      }}
    />
  );
};

const toast = sonnerToast;

export { ToastProvider, toast, type Toast };

// Hook for using toast in components
export function useToast() {
  return {
    toast,
    dismiss: sonnerToast.dismiss
  };
}
