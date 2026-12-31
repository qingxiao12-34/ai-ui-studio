# 项目二排障复盘

## 1. Spring Boot 8080 端口被占用
- 现象：APPLICATION FAILED TO START，Port 8080 already in use
- 原因：旧 Java 进程 12049 占用
- 解决：`lsof -i :8080` / `kill -9 <PID>`，或 `application.yml` 改 `server.port: 8082`，前后端统一 8082

## 2. POST /api/projects 返回 404
- 现象：/api/health 200，但 /api/projects 404
- 原因：`find backend/src/main/java` 只有主类和 HealthController，DTO/Model/Repository/Service/ProjectController 没建在正确目录
- 解决：补齐所有包文件，`mvn clean compile`，重启；确认启动日志有 Mapped /api/projects

## 3. Next.js 16 单实例锁
- 现象：Another next dev server is already running，-p 3002 也不行
- 原因：同一目录只能一个 next dev；`.next/dev/lock` 记录已有实例 PID
- 解决：`kill -9 <旧PID>` / `pkill -9 -f "next dev"`，`rm -rf .next`，再 `npm run dev -- -p 3002`

## 4. Git push origin 失败
- 现象：fatal: 'origin' does not appear to be a git repository
- 原因：本地未关联远程仓库
- 解决：GitHub 建空仓库，`git remote add origin <url>`，`git push -u origin main`

## 5. npm run test 报 Missing script
- 原因：package.json scripts 未加 test
- 解决：加 `"test": "vitest run"`；Vitest peer 冲突时升级 `@types/node@^22`

## 6. README.md 无法修改
- 原因：文件只读或 IDEA 未刷新
- 解决：`chmod u+w README.md`，终端覆盖写入；IDEA `File -> Reload All from Disk`

## 7. AI SDK v5 流式方法变化
- 原因：v5 改名/协议变化
- 解决：文本流用 `toTextStreamResponse()` 或 `new Response(result.textStream)`；聊天 UI 用 `toUIMessageStreamResponse()`