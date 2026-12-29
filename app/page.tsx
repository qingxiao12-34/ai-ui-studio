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
import {
    addProjectVersion,
    createProject,
    updateProject,
} from '@/lib/javaApi';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type RightTab = 'preview' | 'code' | 'raw';
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const DEVICE_PRESETS: Record<
    DeviceMode,
    { label: string; frameClass: string }
> = {
    desktop: {
        label: 'Desktop',
        frameClass: 'w-full h-full',
    },
    tablet: {
        label: 'Tablet 768',
        frameClass: 'w-[768px] max-w-full h-full',
    },
    mobile: {
        label: 'Mobile 375',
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

    // 当前已保存/已生成的完整 HTML，用于多轮修改
    const [currentHtml, setCurrentHtml] = useState('');
    const [projectId, setProjectId] = useState('');
    const [projectName, setProjectName] = useState('');
    const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
    const [saveMessage, setSaveMessage] = useState('');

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

    const handleSaveToBackend = async (html: string, promptText: string) => {
        setSaveStatus('saving');
        setSaveMessage('保存中…');

        try {
            if (!projectId) {
                const name = promptText.slice(0, 20).trim() || '未命名项目';
                const project = await createProject({
                    name,
                    html,
                    prompt: promptText,
                });

                setProjectId(project.id);
                setProjectName(project.name);

                await addProjectVersion(project.id, {
                    html,
                    prompt: promptText,
                    message: '初始版本',
                });

                setSaveStatus('saved');
                setSaveMessage('已创建项目并保存初始版本');
            } else {
                await updateProject(projectId, { html });
                await addProjectVersion(projectId, {
                    html,
                    prompt: promptText,
                    message: `修改：${promptText.slice(0, 30)}`,
                });

                setSaveStatus('saved');
                setSaveMessage('已更新项目并保存版本');
            }
        } catch (e: any) {
            setSaveStatus('error');
            setSaveMessage('后端保存失败：' + (e?.message || '未知错误'));
        }
    };

    const handleGenerate = async () => {
        const clean = prompt.trim();
        if (!clean || isGenerating) return;

        setErrorMsg('');
        setOutput('');
        setSaveStatus('idle');
        setSaveMessage('');
        setActiveTab('preview');
        setIframeKey(k => k + 1);
        setIsGenerating(true);

        const baseHtml = currentHtml || undefined;
        const controller = new AbortController();
        abortRef.current = controller;

        try {
            const res = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    prompt: clean,
                    currentHtml: baseHtml,
                }),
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

            let fullOutput = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                fullOutput += chunk;
                setOutput(prev => prev + chunk);
            }

            const tail = decoder.decode();
            if (tail) {
                fullOutput += tail;
                setOutput(prev => prev + tail);
            }

            const finalExtracted = extractHtmlBlock(fullOutput);
            if (finalExtracted.html) {
                setCurrentHtml(finalExtracted.html);
                await handleSaveToBackend(finalExtracted.html, clean);
            } else {
                setErrorMsg('模型未返回可识别的 HTML，未保存到后端');
            }
        } catch (e: any) {
            if (e?.name === 'AbortError') {
                setErrorMsg('已停止生成，本次修改未保存');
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

    const handleNewProject = () => {
        if (isGenerating) return;

        setPrompt('');
        setOutput('');
        setCurrentHtml('');
        setProjectId('');
        setProjectName('');
        setSaveStatus('idle');
        setSaveMessage('');
        setErrorMsg('');
        setActiveTab('preview');
        setIframeKey(k => k + 1);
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

    const isModifyMode = Boolean(currentHtml);

    return (
        <div className="h-[100dvh] flex flex-col bg-gray-50">
            <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="font-bold text-sm shrink-0">AI UI Studio</div>
                    <div className="text-xs text-gray-500 truncate">
                        项目：{projectName || '未保存项目'}
                    </div>
                </div>

                <div className="flex items-center gap-3 text-xs truncate">
          <span className="text-gray-500 hidden md:inline">
            后端：{backendStatus}
          </span>
                    <span className="text-gray-500 hidden lg:inline">
            预览：{previewStatus}
          </span>
                    {saveMessage && (
                        <span
                            className={
                                saveStatus === 'error'
                                    ? 'text-red-600'
                                    : saveStatus === 'saved'
                                        ? 'text-green-600'
                                        : 'text-gray-500'
                            }
                        >
              {saveMessage}
            </span>
                    )}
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
                {/* 左侧：需求 / 修改指令 */}
                <section className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-gray-200 bg-white p-4 flex flex-col gap-3 overflow-y-auto">
                    <div className="flex items-center justify-between">
                        <div className="text-sm font-medium">
                            {isModifyMode ? '修改指令' : '需求描述'}
                        </div>
                        <div className="text-[11px] text-gray-400">
                            {prompt.length}/2000
                        </div>
                    </div>

                    <textarea
                        className="flex-1 min-h-[160px] p-3 border border-gray-300 rounded-lg shadow-sm text-black focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                        value={prompt}
                        maxLength={2000}
                        placeholder={
                            isModifyMode
                                ? '例如：把登录按钮改成绿色，增加“记住我”复选框，并优化移动端间距'
                                : '例如：做一个蓝色渐变背景的登录卡片，包含邮箱、密码输入框和登录按钮，移动端自适应'
                        }
                        onChange={e => setPrompt(e.target.value)}
                        disabled={isGenerating}
                    />

                    <div className="flex flex-wrap gap-2">
                        <button
                            onClick={handleGenerate}
                            disabled={!prompt.trim() || isGenerating}
                            className="bg-black hover:bg-gray-800 text-white px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
                        >
                            {isGenerating
                                ? '生成中…'
                                : isModifyMode
                                    ? '修改页面'
                                    : '生成页面'}
                        </button>

                        {isGenerating && (
                            <button
                                onClick={handleStop}
                                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm transition-colors"
                            >
                                停止生成
                            </button>
                        )}

                        <button
                            onClick={handleNewProject}
                            disabled={isGenerating}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
                        >
                            新建项目
                        </button>
                    </div>

                    <div className="text-xs text-gray-400 leading-relaxed">
                        {isModifyMode
                            ? '当前已有完整 HTML，本次生成会把当前 HTML 作为上下文，让模型在原页面上修改。'
                            : '模型会输出单文件 HTML，右侧通过 iframe sandbox 实时预览。'}
                    </div>
                </section>

                {/* 右侧：预览 / 代码 / 原始输出 */}
                <section className="lg:col-span-7 bg-white p-4 flex flex-col overflow-hidden min-h-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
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