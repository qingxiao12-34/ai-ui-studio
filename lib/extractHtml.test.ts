import { describe, it, expect } from 'vitest';
import { extractHtmlBlock, wrapHtmlOutput } from './extractHtml';

describe('extractHtmlBlock', () => {
    it('空字符串返回空结果', () => {
        const r = extractHtmlBlock('');
        expect(r.html).toBe('');
        expect(r.isComplete).toBe(false);
        expect(r.source).toBe('none');
    });

    it('提取完整 ```html 代码块', () => {
        const raw = '说明文字\n```html\n<!DOCTYPE html><html><body>Hi</body></html>\n```\n结束';
        const r = extractHtmlBlock(raw);
        expect(r.source).toBe('fence');
        expect(r.isComplete).toBe(true);
        expect(r.html).toContain('<!DOCTYPE html>');
        expect(r.html).toContain('Hi');
    });

    it('兼容普通 ``` 代码块', () => {
        const raw = '```\n<html><body>NoLang</body></html>\n```';
        const r = extractHtmlBlock(raw);
        expect(r.source).toBe('fence');
        expect(r.isComplete).toBe(true);
        expect(r.html).toContain('NoLang');
    });

    it('流式未闭合 ```html 时提取已生成部分并标记未完成', () => {
        const raw = '```html\n<!DOCTYPE html><html><body>Streaming...';
        const r = extractHtmlBlock(raw);
        expect(r.source).toBe('fence');
        expect(r.isComplete).toBe(false);
        expect(r.html).toContain('Streaming...');
    });

    it('无代码块时兜底从 <!DOCTYPE html> 提取到 </html>', () => {
        const raw = '前面有解释 <!DOCTYPE html><html><body>Raw</body></html> 后面还有字';
        const r = extractHtmlBlock(raw);
        expect(r.source).toBe('doctype');
        expect(r.isComplete).toBe(true);
        expect(r.html.startsWith('<!DOCTYPE html>')).toBe(true);
        expect(r.html.endsWith('</html>')).toBe(true);
    });

    it('无 HTML 时返回 none', () => {
        const r = extractHtmlBlock('这里只有普通文本，没有代码');
        expect(r.html).toBe('');
        expect(r.source).toBe('none');
        expect(r.isComplete).toBe(false);
    });

    it('多个代码块时优先取第一个 html 代码块', () => {
        const raw =
            '```html\n<div>first</div>\n```\n```html\n<div>second</div>\n```';
        const r = extractHtmlBlock(raw);
        expect(r.html).toContain('first');
        expect(r.html).not.toContain('second');
    });
});

describe('wrapHtmlOutput', () => {
    it('空字符串返回空字符串', () => {
        expect(wrapHtmlOutput('')).toBe('');
    });

    it('将 HTML 包装成 ```html 代码块，可被 extractHtmlBlock 还原', () => {
        const html = '<!DOCTYPE html><html><body>Wrap</body></html>';
        const wrapped = wrapHtmlOutput(html);
        expect(wrapped.startsWith('```html')).toBe(true);
        expect(wrapped.endsWith('```')).toBe(true);

        const r = extractHtmlBlock(wrapped);
        expect(r.html).toBe(html);
        expect(r.isComplete).toBe(true);
    });
});