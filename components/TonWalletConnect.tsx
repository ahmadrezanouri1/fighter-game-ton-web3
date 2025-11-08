'use client';

import React, { useState, useEffect } from 'react';
import { THEME, TonConnectUI } from '@tonconnect/ui';

// نگهداری نمونه TonConnect UI به صورت سراسری
let tonConnectUIInstance: TonConnectUI | null = null;

export const TonWalletConnect: React.FC<{ className?: string }> = ({ className }) => {
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsubscribeStatusChange: (() => void) | undefined;
    
    const initWallet = async () => {
      if (typeof window === 'undefined' || tonConnectUIInstance) {
        return;
      }

      try {
        // ایجاد نمونه جدید TonConnectUI
        tonConnectUIInstance = new TonConnectUI({
          manifestUrl: '/tonconnect-manifest.json', // این به صورت خودکار به آدرس لوکال اضافه میشه
          buttonRootId: 'ton-wallet-connect',
          uiPreferences: {
            theme: THEME.DARK,
          }
        });

        // گوش دادن به تغییرات وضعیت کیف پول
        unsubscribeStatusChange = tonConnectUIInstance.onStatusChange((wallet) => {
          setIsConnected(!!wallet);
          if (wallet) {
            console.log('Wallet connected:', wallet);
          }
        });

        setIsLoading(false);
      } catch (err) {
        console.error('TonConnect initialization error:', err);
        setError(err instanceof Error ? err.message : 'خطا در اتصال به کیف پول');
        setIsLoading(false);
      }
    };

    initWallet();

    // پاکسازی هنگام خروج از کامپوننت
    return () => {
      // پاکسازی listener های وضعیت
      if (unsubscribeStatusChange) {
        try {
          unsubscribeStatusChange();
        } catch (err) {
          console.warn('Status change cleanup warning:', err);
        }
      }
      
      // پاکسازی نمونه TonConnectUI
      if (tonConnectUIInstance) {
        try {
          tonConnectUIInstance.disconnect();
        } catch (err) {
          console.warn('Disconnect warning:', err);
        }
        tonConnectUIInstance = null;
      }
    };
  }, []);

  return (
    <div className="relative inline-block">
      <div
        id="ton-wallet-connect"
        className={`${className} ${isConnected ? 'connected' : ''}`}
        style={{ 
          opacity: isLoading ? 0.5 : 1,
          transform: isLoading ? 'scale(0.98)' : 'scale(1)',
          transition: 'all 0.2s ease'
        }}
      />
      {error && (
        <div className="absolute top-full left-0 mt-2 p-2 bg-red-100 text-red-600 text-xs rounded-md whitespace-nowrap z-50">
          {error}
        </div>
      )}
    </div>
  );
};