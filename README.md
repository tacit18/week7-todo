# Todo V5
Node 22+。npm ci 后运行 npm run dev。npm run lint、npm run typecheck、npm run build、npm test 分别检查代码、类型、构建和 jsdom 行为。
导入页读取 JSONPlaceholder 示例，手动添加到本浏览器。增删改保存到 localStorage，不向公共 API 上传个人任务。
开发代理可在 .env.local 设置 VITE_API_URL=/api/todos?_limit=5。生产环境默认直连公开 API。
GitHub Pages 用 PUBLIC_BASE=/week7-todo/ 构建，再运行 node pages.mjs，发布 dist。固定路由有独立入口，动态详情通过 404.html 加载。
