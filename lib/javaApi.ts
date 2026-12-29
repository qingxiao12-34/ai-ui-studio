const BASE =
    process.env.NEXT_PUBLIC_JAVA_API_BASE || 'http://localhost:8082';

export type Project = {
    id: string;
    name: string;
    html: string;
    prompt: string;
    createdAt: string;
    updatedAt: string;
    versions?: ProjectVersion[];
};

export type ProjectVersion = {
    id: string;
    html: string;
    prompt: string;
    message: string;
    createdAt: string;
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`${BASE}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options?.headers || {}),
        },
    });

    const text = await res.text();
    let json: any = null;

    try {
        json = text ? JSON.parse(text) : null;
    } catch {
        // 非 JSON 响应
    }

    if (!res.ok) {
        throw new Error(json?.message || text || `HTTP ${res.status}`);
    }

    if (json && json.success === false) {
        throw new Error(json.message || '请求失败');
    }

    return (json?.data ?? json) as T;
}

export function createProject(payload: {
    name: string;
    html: string;
    prompt: string;
}) {
    return request<Project>('/api/projects', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export function updateProject(
    id: string,
    payload: { name?: string; html?: string }
) {
    return request<Project>(`/api/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
    });
}

export function addProjectVersion(
    id: string,
    payload: { html: string; prompt: string; message: string }
) {
    return request<ProjectVersion>(`/api/projects/${id}/versions`, {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export function listProjects() {
    return request<Project[]>('/api/projects');
}

export function getProject(id: string) {
    return request<Project>(`/api/projects/${id}`);
}

export function listProjectVersions(id: string) {
    return request<ProjectVersion[]>(`/api/projects/${id}/versions`);
}

export function rollbackProjectVersion(id: string, versionId: string) {
    return request<Project>(
        `/api/projects/${id}/versions/${versionId}/rollback`,
        { method: 'POST' }
    );
}

export function deleteProject(id: string) {
    return request<void>(`/api/projects/${id}`, { method: 'DELETE' });
}