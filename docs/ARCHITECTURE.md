# 架构与数据流

## 总体结构
- Next.js 前端 + `/api/generate`：负责 AI 生成、代码提取、iframe 预览、多轮修改
- Spring Boot 后端（8082）：负责项目 CRUD、版本快照、回滚
- 前端生成不依赖 Java 后端；保存失败只提示，不阻断预览

## 生成链路
左侧需求/修改指令
→ POST /api/generate { prompt, currentHtml? }
→ DeepSeek streamText（System Prompt 约束只输出 ```html 单文件）
→ 前端 ReadableStream 累积 output
→ extractHtmlBlock 提取 html（流式未闭合也可预览）
→ iframe srcDoc + sandbox="allow-scripts" 渲染
→ 生成完成后：
- 首次：POST /api/projects → 创建项目
- 保存版本：POST /api/projects/{id}/versions（message=初始版本）
- 后续修改：PUT /api/projects/{id} + POST /versions

## 项目/版本管理
- GET /api/projects：列表（顶部下拉）
- GET /api/projects/{id}：恢复项目 HTML
- GET /api/projects/{id}/versions：版本历史
- POST /api/projects/{id}/versions/{vid}/rollback：回滚并返回最新 Project
- DELETE /api/projects/{id}：删除项目
- 统一响应 ApiResponse<T> = { success, data, message }
- 全局异常：404/400/500 返回 JSON

## 模块职责
- app/page.tsx：工作台 UI、流式生成、预览/代码/原始输出/版本历史、导出/删除
- app/api/generate/route.ts：DeepSeek 流式生成
- components/CodeViewer.tsx：Prism 高亮 + 复制
- lib/extractHtml.ts：extractHtmlBlock / wrapHtmlOutput
- lib/javaApi.ts：Java API 封装与 ApiResponse 解包
- backend/.../ProjectController/Service/Repository：项目与版本管理（内存 ConcurrentHashMap）