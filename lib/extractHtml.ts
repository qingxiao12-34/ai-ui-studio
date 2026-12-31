export type ExtractHtmlResult = {
    html: string;
    isComplete: boolean;
    source: 'fence' | 'doctype' | 'none';
};

export function extractHtmlBlock(raw: string): ExtractHtmlResult {
    if (!raw || !raw.trim()) {
        return { html: '', isComplete: false, source: 'none' };
    }

    // 1. 优先匹配完整的 ```html ... ``` 代码块
    const closedHtml = raw.match(/```html\b\s*([\s\S]*?)```/i);
    if (closedHtml) {
        const code = closedHtml[1].trim();
        if (code) {
            return { html: code, isComplete: true, source: 'fence' };
        }
    }

    // 2. 兼容普通 ``` ... ``` 代码块
    const closedAny = raw.match(/```\s*([\s\S]*?)```/i);
    if (closedAny) {
        const code = closedAny[1].trim();
        if (code) {
            return { html: code, isComplete: true, source: 'fence' };
        }
    }

    // 3. 流式生成中：代码块还没闭合，匹配到结尾
    const openHtml = raw.match(/```html\b\s*([\s\S]*)$/i);
    if (openHtml) {
        const code = openHtml[1].trim();
        if (code) {
            return { html: code, isComplete: false, source: 'fence' };
        }
    }

    const openAny = raw.match(/```\s*([\s\S]*)$/i);
    if (openAny) {
        const code = openAny[1].trim();
        if (code) {
            return { html: code, isComplete: false, source: 'fence' };
        }
    }

    // 4. 没有代码块，尝试从 <!DOCTYPE html> 或 <html> 提取
    const doctypeIdx = raw.search(/<!DOCTYPE html/i);
    const htmlTagIdx = raw.search(/<html\b/i);
    const startIdx = doctypeIdx !== -1 ? doctypeIdx : htmlTagIdx;

    if (startIdx !== -1) {
        const rest = raw.slice(startIdx).trim();
        const endMatch = rest.match(/<\/html>/i);

        if (endMatch && endMatch.index !== undefined) {
            const endIdx = endMatch.index + endMatch[0].length;
            return {
                html: rest.slice(0, endIdx).trim(),
                isComplete: true,
                source: 'doctype',
            };
        }

        return { html: rest, isComplete: false, source: 'doctype' };
    }

    return { html: '', isComplete: false, source: 'none' };
}

// 🆕 Day8：从 page.tsx 抽到纯函数模块，便于单测
export function wrapHtmlOutput(html: string): string {
    return html ? ['```html', html, '```'].join('\n') : '';
}