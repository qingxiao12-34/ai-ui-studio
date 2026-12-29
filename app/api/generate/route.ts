import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';

const deepseek = createOpenAI({
    baseURL: process.env.OPENAI_BASE_URL,
    apiKey: process.env.OPENAI_API_KEY,
});

export const maxDuration = 60;

export async function POST(req: Request) {
    const start = Date.now();

    try {
        const body = await req.json().catch(() => null);
        const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
        const currentHtml =
            typeof body?.currentHtml === 'string' ? body.currentHtml : undefined;

        if (!prompt) {
            return Response.json({ error: '请输入页面需求' }, { status: 400 });
        }

        console.log(
            `[generate] start mode=${currentHtml ? 'modify' : 'create'} promptLength=${prompt.length}`
        );

        const userContent = currentHtml
            ? `当前 HTML：\n\`\`\`html\n${currentHtml}\n\`\`\`\n\n修改需求：${prompt}`
            : `需求：${prompt}`;

        const result = await streamText({
            model: deepseek.chat('deepseek-chat'),
            system: `你是一个资深前端开发工程师，负责根据需求生成可直接运行的单文件 HTML 页面。

必须遵守以下规则：
1. 只输出一个完整的 HTML 代码块，格式为 \`\`\`html ... \`\`\`，不要输出额外解释。
2. HTML 必须包含完整结构：<!DOCTYPE html>、<html>、<head>、<body>。
3. 优先使用 Tailwind CSS CDN（<script src="https://cdn.tailwindcss.com"></script>）或内联 <style>，不要依赖本地构建工具。
4. 如有交互需求，使用原生 JavaScript 写在 <script> 中。
5. 页面要尽量美观、响应式，适合直接放进 iframe 预览。
6. 如果提供了“当前 HTML”，请在它的基础上修改，不要无故完全重写。
7. 只输出代码，不要 Markdown 说明文字。`,
            messages: [
                {
                    role: 'user',
                    content: userContent,
                },
            ],
        });

        console.log(`[generate] stream ready latency=${Date.now() - start}ms`);

        // return result.toTextStreamResponse();
        return  new Response(result.textStream, {
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
    } catch (error: any) {
        console.error('[generate] error', error);
        return Response.json(
            { error: error?.message || '生成服务暂时不可用' },
            { status: 500 }
        );
    }
}