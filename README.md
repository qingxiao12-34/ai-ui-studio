# AI UI Studio

基于 Next.js (App Router) + TypeScript + Vercel AI SDK v5 + DeepSeek + Spring Boot (Java) 的 AI 前端生成与实时预览工作台。

## 功能

- 自然语言生成单文件 HTML 页面，流式输出
- `extractHtmlBlock` 提取 ` ```html ` 代码块，支持流式未闭合实时预览
- iframe `srcDoc` + `sandbox="allow-scripts"` 安全预览
- 左侧需求/修改指令，右侧：实时预览 / 代码 / 原始输出 / 版本历史
- 代码高亮（Prism）与复制代码
- 设备尺寸切换：Desktop / Tablet 768 / Mobile 375
- 多轮自然语言修改：携带 `currentHtml` 作为上下文
- Java Spring Boot 后端：项目 CRUD、版本快照、回滚
- 项目下拉恢复、版本历史、回滚、导出 HTML、删除项目
- 前端生成不依赖 Java 后端；后端离线只提示保存失败，不阻断预览

## 架构

### Next.js

- `app/api/generate/route.ts`：调用 DeepSeek，流式返回原始文本
- `lib/extractHtml.ts`：`extractHtmlBlock` / `wrapHtmlOutput` 纯函数
- `lib/javaApi.ts`：封装 Java 后端 API 与 ApiResponse 解包
- `app/page.tsx`：工作台 UI、流式生成、预览、版本/项目操作
- `components/CodeViewer.tsx`：HTML 高亮 + 复制

### Java Spring Boot（`backend/`）

- 端口：8082
- `ProjectController`：`/api/projects` CRUD、`/versions`、`/rollback`
- 统一 `ApiResponse<T>`、`GlobalExceptionHandler`、CORS（允许 3000/3001/3002）
- 存储为内存 `ConcurrentHashMap`，重启 Java 后数据清空

## 启动

### 后端

```bash
cd backend
mvn spring-boot:runEOF
