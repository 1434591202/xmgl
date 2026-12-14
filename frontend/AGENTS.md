# 前端协作说明

## 项目范围

- 本目录包含 ProjectOS Web 客户端，技术栈为 Vue 3、TypeScript、Vite、Pinia、Vue Router 和 Element Plus。代码应便于与 Electron 共用业务界面。
- 修改产品行为前，先阅读仓库根目录中的《ProjectOS_第一期需求与技术方案确认稿.md》和《ProjectOS_第一期功能列表.md》。标记为“待确认”或“建议”的内容尚未定案，不应当作已确定范围。
- 后端 API 是权限和业务规则的最终依据。前端权限判断可以用于菜单和操作提示，但不能代替后端授权。

## 实现约定

- 使用 Vue 单文件组件、`<script setup lang="ts">` 和 Composition API，与现有页面保持一致。功能页面放在 `src/views/<功能>`，可复用界面放在 `src/components`。
- 通过 `src/api/request.ts` 发送 HTTP 请求，并在 `src/api` 下新增带类型的功能 API。明确声明请求和响应类型，并遵循现有 `{ code, message, data }` 响应格式。
- 使用 Pinia 管理共享会话或跨页面状态。不要重复实现 Token 存储；复用 `TOKEN_KEY` 和现有用户 Store。退出时清理会话数据，并按现有请求拦截器方式处理未授权响应。
- 在 `src/router/index.ts` 注册路由，功能页面使用懒加载，并统一维护页面标题和菜单高亮元数据。基于权限隐藏菜单或按钮只用于界面体验，API 仍必须执行授权。
- 优先使用 Element Plus 组件和现有全局样式。清晰处理加载中、空数据、校验失败、请求错误等状态。完成一个功能时，不要留下占位页面或硬编码的模拟数据。
- 表单应便于使用并在提交前校验输入；服务端校验仍是最终依据。破坏性操作应在界面上确认，成功完成变更后给出反馈。
- 不要在前端代码中保存密钥，也不要提交环境相关凭据。开发时通过 Vite 的 `/api` 代理访问后端，不要在代码中写死生产环境地址。
- 使用 Vue 默认插值展示用户输入内容；不要对不可信内容使用 `v-html`。

## 目录约定

- `src/views`：按功能组织的路由页面。
- `src/components`：可复用组件。
- `src/api`：带类型的 API 调用；原始 Axios 调用集中在请求层。
- `src/stores`：共享 Pinia 状态。
- `src/router`：路由定义和导航守卫。
- `src/styles`：全局样式和主题规则。

## 常用命令

- `npm run dev`：启动 Vite，默认端口为 5173；`/api` 代理到本地 3000 端口的后端。
- `npm run build`：运行 Vue/TypeScript 检查并生成生产构建产物。
- `npm run preview`：在本地预览构建产物。

实现功能时，应将页面接入带类型的 API，并覆盖加载、空数据、错误和成功状态。界面遵循现有 Element Plus 布局，并保持以桌面端为主的使用体验。
