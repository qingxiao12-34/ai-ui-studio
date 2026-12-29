'use client';

import {
    useDeferredValue,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { extractHtmlBlock } from '@/lib/extractHtml';
import CodeViewer from '@/components/CodeViewer';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type RightTab = 'preview' | 'code' | 'raw';

const DEVICE_PRESETS: Record<
    DeviceMode,
    { label: string; width: string; height: string; frameClass: string }
> = {
    desktop: {
        label: 'Desktop',
        width: '100%',
        height: '100%',
        frameClass: 'w-full h-full',
    },
    tablet: {
        label: 'Tablet 768',
        width: '768px',
        height: '100%',
        frameClass: 'w-[768px] max-w-full h-full',
    },
    mobile: {
        label: 'Mobile 375',
        width: '375px',
        height: '100%',
        frameClass: 'w-[375px] max-w-full h-full',
    },
};

export default function Home() {
    const [prompt, setPrompt] = useState('');
    const [output, setOutput] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [backendStatus, setBackendStatus] = useState('checking...');

    const [activeTab, setActiveTab] = useState<RightTab>('preview');
    const [device, setDevice] = useState<DeviceMode>('desktop');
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
        setIframeKey(k => k + 1);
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
            <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between gap-3">
                <div className="font-bold text-sm shrink-0">AI UI Studio</div>
                <div className="flex items-center gap-3 text-xs text-gray-500 truncate">
                    <span>后端：{backendStatus}</span>
                    <span className="hidden sm:inline">预览：{previewStatus}</span>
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

            <main className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                {/* 左侧：需求输入，lg 占 5 列 */}
                <section className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-gray-200 bg-white p-4 flex flex-col gap-3 overflow-y-auto">
                    <div className="flex items-center justify-between">
                        <div className="text-sm font-medium">需求描述</div>
                        <div className="text-[11px] text-gray-400">
                            {prompt.length} 字
                        </div>
                    </div>

                    <textarea
                        className="flex-1 min-h-[160px] p-3 border border-gray-300 rounded-lg shadow-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                        value={prompt}
                        maxLength={2000}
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
                        模型会输出单文件 HTML，右侧通过 iframe sandbox 实时预览。移动端模式会把 iframe
                        宽度限制为 375px，触发页面响应式效果。
                    </div>
                </section>

                {/* 右侧：预览 / 代码 / 原始输出，lg 占 7 列 */}
                <section className="lg:col-span-7 bg-white p-4 flex flex-col overflow-hidden min-h-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        {/* Tabs */}
                        <div className="flex items-center gap-2">
                            {(
                                [
                                    ['preview', '实时预览'],
                                    ['code', '代码'],
                                    ['raw', '原始输出'],
                                ] as [RightTab, string][]
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    onClick={() => setActiveTab(key)}
                                    className={`text-xs px-3 py-1.5 rounded-lg border ${
                                        activeTab === key
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {/* 设备切换 + 刷新 */}
                        <div className="flex items-center gap-2">
                            {(Object.keys(DEVICE_PRESETS) as DeviceMode[]).map(mode => {
                                const preset = DEVICE_PRESETS[mode];
                                return (
                                    <button
                                        key={mode}
                                        onClick={() => {
                                            setDevice(mode);
                                            setActiveTab('preview');
                                            setIframeKey(k => k + 1);
                                        }}
                                        disabled={activeTab !== 'preview'}
                                        className={`text-xs px-2.5 py-1.5 rounded-lg border ${
                                            device === mode
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        } disabled:opacity-40`}
                                    >
                                        {preset.label}
                                    </button>
                                );
                            })}

                            <button
                                onClick={() => setIframeKey(k => k + 1)}
                                disabled={activeTab !== 'preview'}
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                            >
                                刷新预览
                            </button>
                        </div>
                    </div>

                    {/* 内容区 */}
                    <div className="flex-1 min-h-0 border border-gray-200 rounded-lg overflow-hidden bg-white">
                        {activeTab === 'preview' && (
                            <div className="h-full w-full bg-slate-100 overflow-auto flex justify-center items-start p-0 md:p-2">
                                {extracted.html ? (
                                    <div
                                        className={`bg-white shadow-sm overflow-hidden ${DEVICE_PRESETS[device].frameClass}`}
                                    >
                                        <iframe
                                            key={`${iframeKey}-${device}`}
                                            title="preview"
                                            srcDoc={extracted.html}
                                            sandbox="allow-scripts"
                                            className="w-full h-full border-0 bg-white"
                                        />
                                    </div>
                                ) : (
                                    <div className="h-full flex items-center justify-center text-xs text-gray-400 px-4 text-center">
                                        {output
                                            ? '未检测到 HTML 代码块，请切换到“原始输出”查看模型返回内容'
                                            : '输入需求并点击“生成页面”后，这里会显示实时预览'}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'code' && (
                            <CodeViewer language="html" code={extracted.html} />
                        )}

                        {activeTab === 'raw' && (
                            <pre className="h-full text-xs bg-slate-950 text-slate-100 p-3 overflow-auto whitespace-pre-wrap break-all">
                {output || '等待生成…'}
              </pre>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}