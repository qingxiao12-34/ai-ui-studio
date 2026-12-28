'use client';

import { useEffect, useState } from 'react';

export default function Home() {
  const [backendStatus, setBackendStatus] = useState('checking...');

  useEffect(() => {
    const base =
        process.env.NEXT_PUBLIC_JAVA_API_BASE || 'http://localhost:8082';

    fetch(`${base}/api/health`)
        .then(res => res.json())
        .then(data => {
          setBackendStatus(data?.ok ? 'connected' : 'error');
        })
        .catch(() => setBackendStatus('offline'));
  }, []);

  return (
      <div className="h-[100dvh] flex flex-col bg-gray-50">
        <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <div className="font-bold text-sm">AI UI Studio</div>
          <div className="text-xs text-gray-500">
            后端：{backendStatus}
          </div>
        </header>

        <main className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <section className="border-r border-gray-200 bg-white p-4 overflow-y-auto">
            <div className="text-sm font-medium mb-2">需求对话</div>
            <div className="text-xs text-gray-400">
              Day 3 开始接入 AI 生成
            </div>
          </section>

          <section className="bg-white p-4 overflow-y-auto">
            <div className="text-sm font-medium mb-2">预览 / 代码</div>
            <div className="text-xs text-gray-400">
              Day 4 开始接入 iframe 预览
            </div>
          </section>
        </main>
      </div>
  );
}