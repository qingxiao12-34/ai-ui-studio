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
    // 🆕 Day7：项目/版本列表、回滚、删除
    listProjects,
    getProject,
    listProjectVersions,
    rollbackProjectVersion,
    deleteProject,
    type Project,
    type ProjectVersion,
} from '@/lib/javaApi';
import {ExtractHtmlResult, wrapHtmlOutput} from "@/lib/extractHtml";

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
// 🆕 Day7：增加 versions Tab
type RightTab = 'preview' | 'code' | 'raw' | 'versions';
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

// 🆕 Day7：把已有 HTML 包装成 ```html 输出，保证 extractHtmlBlock / 预览 / 代码 Tab 一致
// const wrapHtmlOutput = (html: string) =>
//     html ? ['```html', html, '```'].join('\n') : '';

export default function Home() {
    const [prompt, setPrompt] = useState('');
    const [output, setOutput] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [backendStatus, setBackendStatus] = useState('checking...');

    const [activeTab, setActiveTab] = useState<RightTab>('preview');
    const [device, setDevice] = useState<DeviceMode>('desktop');
    const [iframeKey, setIframeKey] = useState(0);

    const [currentHtml, setCurrentHtml] = useState('');
    const [projectId, setProjectId] = useState('');
    const [projectName, setProjectName] = useState('');
    const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
    const [saveMessage, setSaveMessage] = useState('');

    // 🆕 Day7：项目列表与版本列表
    const [projects, setProjects] = useState<Project[]>([]);
    const [versions, setVersions] = useState<ProjectVersion[]>([]);
    const [isLoadingVersions, setIsLoadingVersions] = useState(false);

    const abortRef = useRef<AbortController | null>(null);

    const deferredOutput = useDeferredValue(output);
    const extracted = useMemo(
        () => extractHtmlBlock(deferredOutput),
        [deferredOutput]
    );

    // 🆕 Day7：加载项目列表
    const loadProjects = async () => {
        try {
            const list = await listProjects();
            setProjects(list || []);
        } catch (e) {
            console.error('加载项目列表失败', e);
        }
    };

    // 🆕 Day7：加载指定项目的版本列表
    const loadVersions = async (id: string) => {
        if (!id) {
            setVersions([]);
            return;
        }
        setIsLoadingVersions(true);
        try {
            const list = await listProjectVersions(id);
            setVersions(list || []);
        } catch (e) {
            console.error('加载版本列表失败', e);
            setVersions([]);
        } finally {
            setIsLoadingVersions(false);
        }
    };

    useEffect(() => {
        const base =
            process.env.NEXT_PUBLIC_JAVA_API_BASE || 'http://localhost:8082';

        fetch(`${base}/api/health`)
            .then(res => res.json())
            .then(data => setBackendStatus(data?.ok ? 'connected' : 'error'))
            .catch(() => setBackendStatus('offline'));
    }, []);

    useEffect(() => {
        // 🆕 Day7：首次加载项目下拉
        loadProjects();
        // eslint-disable-next-line react-hooks/exhaustive-deps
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

                // ✏️ Day7：保存后刷新项目列表和版本历史
                await loadProjects();
                await loadVersions(project.id);
            } else {
                await updateProject(projectId, { html });
                await addProjectVersion(projectId, {
                    html,
                    prompt: promptText,
                    message: `修改：${promptText.slice(0, 30)}`,
                });

                setSaveStatus('saved');
                setSaveMessage('已更新项目并保存版本');

                // ✏️ Day7：保存后刷新项目列表和版本历史
                await loadProjects();
                await loadVersions(projectId);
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
        // ✏️ Day7：清空版本历史
        setVersions([]);
    };

    // 🆕 Day7：切换/加载已有项目
    const handleSelectProject = async (id: string) => {
        if (isGenerating) return;

        if (!id) {
            handleNewProject();
            return;
        }

        try {
            const p = await getProject(id);
            setProjectId(p.id);
            setProjectName(p.name);
            setCurrentHtml(p.html || '');
            // ✏️ Day7：把已保存 HTML 包装成输出，恢复预览/代码 Tab
            setOutput(wrapHtmlOutput(p.html || ''));
            setPrompt('');
            setErrorMsg('');
            setSaveStatus('idle');
            setSaveMessage('已加载项目');
            setActiveTab('preview');
            setIframeKey(k => k + 1);
            await loadVersions(p.id);
        } catch (e: any) {
            setErrorMsg('加载项目失败：' + (e?.message || '未知错误'));
        }
    };

    // 🆕 Day7：回滚到指定版本
    const handleRollback = async (versionId: string) => {
        if (!projectId || isGenerating) return;
        if (!confirm('确认回滚到该版本？当前未保存的修改会丢失。')) return;

        try {
            const p = await rollbackProjectVersion(projectId, versionId);
            setCurrentHtml(p.html || '');
            setOutput(wrapHtmlOutput(p.html || ''));
            setErrorMsg('');
            setSaveStatus('saved');
            setSaveMessage('已回滚到所选版本');
            setActiveTab('preview');
            setIframeKey(k => k + 1);
            await loadVersions(projectId);
            await loadProjects();
        } catch (e: any) {
            setErrorMsg('回滚失败：' + (e?.message || '未知错误'));
        }
    };

    // 🆕 Day7：导出当前 HTML
    const handleExportHtml = () => {
        const html = extracted.html || currentHtml;
        if (!html) {
            setErrorMsg('当前没有可导出的 HTML');
            return;
        }

        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(projectName || 'ai-ui-page').replace(/[\\/:*?"<>|]/g, '_')}.html`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // 🆕 Day7：删除当前项目
    const handleDeleteProject = async () => {
        if (isGenerating) return;
        if (!projectId) {
            setErrorMsg('当前没有已保存的项目');
            return;
        }
        if (!confirm('确认删除当前项目？此操作不可恢复。')) return;

        try {
            await deleteProject(projectId);
            await loadProjects();
            handleNewProject();
            setSaveStatus('saved');
            setSaveMessage('项目已删除');
        } catch (e: any) {
            setErrorMsg('删除失败：' + (e?.message || '未知错误'));
        }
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
                <div className="flex items-center gap-2 min-w-0">
                    <div className="font-bold text-sm shrink-0">AI UI Studio</div>

                    {/* 🆕 Day7：项目下拉，选择已有项目恢复，或“未保存项目/新建” */}
                    <select
                        value={projectId}
                        onChange={e => handleSelectProject(e.target.value)}
                        disabled={isGenerating}
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white max-w-[200px] truncate"
                        title="切换项目"
                    >
                        <option value="">未保存项目 / 新建</option>
                        {projects.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </select>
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

                        {/* 🆕 Day7：导出 / 删除 */}
                        <button
                            onClick={handleExportHtml}
                            disabled={!extracted.html && !currentHtml}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
                        >
                            导出 HTML
                        </button>

                        <button
                            onClick={handleDeleteProject}
                            disabled={!projectId || isGenerating}
                            className="bg-red-50 hover:bg-red-100 text-red-600 px-4 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
                        >
                            删除项目
                        </button>
                    </div>

                    <div className="text-xs text-gray-400 leading-relaxed">
                        {isModifyMode
                            ? '当前已有完整 HTML，本次生成会把当前 HTML 作为上下文，让模型在原页面上修改。'
                            : '模型会输出单文件 HTML，右侧通过 iframe sandbox 实时预览。'}
                    </div>
                </section>

                <section className="lg:col-span-7 bg-white p-4 flex flex-col overflow-hidden min-h-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                            {(
                                [
                                    ['preview', '实时预览'],
                                    ['code', '代码'],
                                    ['raw', '原始输出'],
                                    // 🆕 Day7：版本历史 Tab
                                    ['versions', '版本历史'],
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

                        {/* 🆕 Day7：版本历史 */}
                        {activeTab === 'versions' && (
                            <div className="h-full overflow-auto p-3 space-y-2 bg-slate-50">
                                {isLoadingVersions ? (
                                    <div className="text-xs text-gray-400">加载版本中…</div>
                                ) : !projectId ? (
                                    <div className="text-xs text-gray-400">
                                        当前项目尚未保存，生成一次后会出现版本历史
                                    </div>
                                ) : versions.length === 0 ? (
                                    <div className="text-xs text-gray-400">暂无版本记录</div>
                                ) : (
                                    versions.map(v => (
                                        <div
                                            key={v.id}
                                            className="text-xs bg-white border border-slate-200 rounded-lg p-2"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {v.message || '未命名版本'}
                        </span>
                                                <span className="text-gray-400 shrink-0">
                          {new Date(v.createdAt).toLocaleString('zh-CN')}
                        </span>
                                            </div>
                                            <div className="mt-1 text-gray-500 break-all">
                                                指令：{v.prompt || '-'}
                                            </div>
                                            <div className="mt-2 flex justify-end">
                                                <button
                                                    onClick={() => handleRollback(v.id)}
                                                    disabled={isGenerating}
                                                    className="px-2 py-1 rounded border border-blue-200 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                                                >
                                                    回滚到此版本
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}