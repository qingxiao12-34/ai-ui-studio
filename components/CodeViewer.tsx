'use client';

import { useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

type Props = {
    code: string;
    language?: string;
};

export default function CodeViewer({ code, language = 'html' }: Props) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            // 可选：父组件提示复制失败，这里先忽略
        }
    };

    if (!code) {
        return (
            <div className="h-full flex items-center justify-center text-xs text-gray-400">
                暂无代码可展示
            </div>
        );
    }

    return (
        <div className="relative h-full flex flex-col">
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700 bg-slate-900 text-slate-200 text-xs">
                <span className="font-mono uppercase">{language}</span>
                <button
                    type="button"
                    onClick={handleCopy}
                    className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-[11px]"
                >
                    {copied ? '已复制' : '复制代码'}
                </button>
            </div>

            <div className="flex-1 overflow-auto bg-slate-950">
                <SyntaxHighlighter
                    language={language}
                    style={vscDarkPlus}
                    customStyle={{
                        margin: 0,
                        padding: '16px',
                        fontSize: '13px',
                        background: 'transparent',
                    }}
                    wrapLongLines={false}
                >
                    {code}
                </SyntaxHighlighter>
            </div>
        </div>
    );
}