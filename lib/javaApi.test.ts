import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    createProject,
    listProjects,
    updateProject,
    deleteProject,
} from './javaApi';

function mockFetchJson(body: any, status = 200) {
    return vi.fn().mockResolvedValue({
        ok: status >= 200 && status < 300,
        status,
        text: async () => JSON.stringify(body),
    });
}

describe('javaApi', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('createProject 解包 ApiResponse.data', async () => {
        const payload = {
            success: true,
            data: {
                id: 'p1',
                name: 'demo',
                html: '<h1>Hi</h1>',
                prompt: '生成标题',
                createdAt: '2026-01-01T00:00:00Z',
                updatedAt: '2026-01-01T00:00:00Z',
            },
            message: null,
        };

        vi.stubGlobal('fetch', mockFetchJson(payload));

        const project = await createProject({
            name: 'demo',
            html: '<h1>Hi</h1>',
            prompt: '生成标题',
        });

        expect(project.id).toBe('p1');
        expect(project.name).toBe('demo');
        expect(project.html).toBe('<h1>Hi</h1>');
    });

    it('listProjects 返回数组', async () => {
        vi.stubGlobal(
            'fetch',
            mockFetchJson({
                success: true,
                data: [
                    {
                        id: 'p1',
                        name: 'demo',
                        html: '',
                        prompt: '',
                        createdAt: '',
                        updatedAt: '',
                    },
                ],
                message: null,
            })
        );

        const list = await listProjects();
        expect(Array.isArray(list)).toBe(true);
        expect(list.length).toBe(1);
        expect(list[0].id).toBe('p1');
    });

    it('HTTP 非 2xx 时抛出 message', async () => {
        vi.stubGlobal(
            'fetch',
            mockFetchJson({ success: false, data: null, message: '项目不存在: x' }, 404)
        );

        await expect(updateProject('x', { html: '<h1/>' })).rejects.toThrow(
            '项目不存在: x'
        );
    });

    it('success=false 时也抛错', async () => {
        vi.stubGlobal(
            'fetch',
            mockFetchJson({ success: false, data: null, message: '业务错误' }, 200)
        );

        await expect(deleteProject('p1')).rejects.toThrow('业务错误');
    });
});