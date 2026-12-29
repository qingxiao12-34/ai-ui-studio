'use client';

import {
    useDeferredValue,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { extractHtmlBlock } from '@/lib/extractHtml';

export default function Home() {
    const [prompt, setPrompt] = useState('');
    const [output, setOutput] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [backendStatus, setBackendStatus] = useState('checking...');
    const [activeTab, setActiveTab] = useState<'preview' | 'raw'>('preview');
    const [iframeKey, setIframeKey] = useState(0);

    const abortRef = useRef<AbortController | null>(null);

    const deferredOutput = useDeferredValue(output);
    const extracted = useMemo(
        () => extractHtmlBlock(deferredOutput),
        [deferredOutput]
    );

    useEffect(() => {
        const base =
            process.env.NEXT_PUBLIC_JAVA_API_BASE || 'http://localhost:8082';

        fetch(`${base}/api/health`)
            .then(res => res.json())
            .then(data => setBackendStatus(data?.ok ? 'connected' : 'error'))
            .catch(() => setBackendStatus('offline'));
    }, []);

    const handleGenerate = async () => {
        const clean = prompt.trim();
        if (!clean || isGenerating) return;

        setErrorMsg('');
        setOutput('');
        setActiveTab('preview');
        setIsGenerating(true);

        const controller = new AbortController();
        abortRef.current = controller;

        try {
            const res = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: clean }),
                signal: controller.signal,
            });

            if (!res.ok) {
                const text = await res.text();
                throw new Error(text || `请求失败 (HTTP ${res.status})`);
            }

            if (!res.body) {
                throw new Error('响应没有数据流');
            }

            const reader = res.body.getReader();
            const decoder = new TextDecoder('utf-8');

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                setOutput(prev => prev + chunk);
            }
        } catch (e: any) {
            if (e?.name === 'AbortError') {
                setErrorMsg('已停止生成');
            } else {
                setErrorMsg('生成失败：' + (e?.message || '未知错误'));
            }
        } finally {
            setIsGenerating(false);
            abortRef.current = null;
        }
    };

    const handleStop = () => {
        abortRef.current?.abort();
    };

    const previewStatus = (() => {
        if (isGenerating) {
            return extracted.html ? '生成中，实时预览…' : '生成中，等待 HTML…';
        }
        if (!output) return '尚未生成';
        if (extracted.html && extracted.isComplete) return '代码完整';
        if (extracted.html && !extracted.isComplete) return '生成已停止，代码未闭合';
        return '未检测到 HTML 代码块';
    })();

    return (
        <div className="h-[100dvh] flex flex-col bg-gray-50">
            <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
                <div className="font-bold text-sm">AI UI Studio</div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span>后端：{backendStatus}</span>
                    <span>预览：{previewStatus}</span>
                </div>
            </header>

            {errorMsg && (
                <div className="mx-4 mt-2 text-xs bg-red-50 border border-red-200 text-red-600 rounded-lg px-3 py-2 flex items-center justify-between">
                    <span className="break-all">{errorMsg}</span>
                    <button
                        onClick={() => setErrorMsg('')}
                        className="ml-2 underline shrink-0"
                    >
                        关闭
                    </button>
                </div>
            )}

            <main className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-2">
                {/* 左侧：需求输入 */}
                <section className="border-r border-gray-200 bg-white p-4 flex flex-col gap-3 overflow-y-auto">
                    <div className="text-sm font-medium">需求描述</div>

                    <textarea
                        className="flex-1 min-h-[160px] p-3 border border-gray-300 rounded-lg shadow-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                        value={prompt}
                        placeholder="例如：做一个蓝色渐变背景的登录卡片，包含邮箱、密码输入框和登录按钮，移动端自适应"
                        onChange={e => setPrompt(e.target.value)}
                        disabled={isGenerating}
                    />

                    <div className="flex gap-2">
                        <button
                            onClick={handleGenerate}
                            disabled={!prompt.trim() || isGenerating}
                            className="bg-black hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
                        >
                            {isGenerating ? '生成中…' : '生成页面'}
                        </button>

                        {isGenerating && (
                            <button
                                onClick={handleStop}
                                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm transition-colors"
                            >
                                停止生成
                            </button>
                        )}
                    </div>

                    <div className="text-xs text-gray-400 leading-relaxed">
                        模型会输出单文件 HTML，右侧通过 iframe sandbox 实时预览。
                    </div>
                </section>

                {/* 右侧：预览 / 原始输出 */}
                <section className="bg-white p-4 flex flex-col overflow-hidden">
                    <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setActiveTab('preview')}
                                className={`text-xs px-3 py-1.5 rounded-lg border ${
                                    activeTab === 'preview'
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                实时预览
                            </button>
                            <button
                                onClick={() => setActiveTab('raw')}
                                className={`text-xs px-3 py-1.5 rounded-lg border ${
                                    activeTab === 'raw'
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                原始输出
                            </button>
                        </div>

                        <button
                            onClick={() => setIframeKey(k => k + 1)}
                            className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                            刷新预览
                        </button>
                    </div>

                    {activeTab === 'preview' ? (
                        <div className="flex-1 min-h-[300px] border border-gray-200 rounded-lg overflow-hidden bg-white">
                            {extracted.html ? (
                                <iframe
                                    key={iframeKey}
                                    title="preview"
                                    srcDoc={extracted.html}
                                    sandbox="allow-scripts"
                                    className="w-full h-full border-0 bg-white"
                                />
                            ) : (
                                <div className="h-full flex items-center justify-center text-xs text-gray-400 px-4 text-center">
                                    {output
                                        ? '未检测到 HTML 代码块，请切换到“原始输出”查看模型返回内容'
                                        : '输入需求并点击“生成页面”后，这里会显示实时预览'}
                                </div>
                            )}
                        </div>
                    ) : (
                        <pre className="flex-1 min-h-[300px] text-xs bg-slate-950 text-slate-100 rounded-lg p-3 overflow-auto whitespace-pre-wrap break-all">
              {output || '等待生成…'}
            </pre>
                    )}
                </section>
            </main>
        </div>
    );
}