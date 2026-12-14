# 后端协作说明

## 项目范围

- 本目录包含 ProjectOS 后端 API，技术栈为 Node.js、Express 5、TypeScript、Prisma 和 MySQL 8。
- 修改业务行为前，先阅读仓库根目录中的《ProjectOS_第一期需求与技术方案确认稿.md》和《ProjectOS_第一期功能列表.md》。文档中标记为“待确认”或“建议”的内容尚未定案，不应当作已批准需求。
- 后端是 Web、Electron 及未来 MCP 客户端的安全边界和业务规则入口。不能依赖前端隐藏界面或客户端校验来实现授权。

## 实现约定

- 路由处理器保持精简。可复用的业务规则和数据库操作放在模块服务中，并使用 Zod 在 API 边界校验请求参数。
- 使用 `src/config/prisma.ts` 中的共享 Prisma Client，不要为每个请求单独创建实例。多个步骤必须共同成功或失败时使用事务，尤其是跟进项目转化及相关记录写入。
- 业务路由必须经过身份认证和权限校验。数据库查询也要落实数据范围和归属校验；不能信任请求体中传入的用户 ID、角色、权限或数据范围。
- 使用现有 bcrypt 依赖哈希密码。不得返回密码哈希、MCP 原始 Token（创建时的一次性展示除外）、密钥，也不得在日志中记录敏感请求数据。生成一次性 Token 时使用加密安全的随机数，并且只保存 Token 哈希。
- API 成功响应遵循现有 `{ code, message, data }` 格式；错误交给统一错误处理中间件。使用带 HTTP 状态码的错误类型，不要自行拼装不一致的错误响应。
- Prisma `BigInt` ID 在 JSON/API 边界上必须使用字符串表示，应用已配置 JSON replacer。安全解析并校验传入的 ID。
- 保留项目软删除语义，并为重要数据变更记录审计日志。使用 Prisma 参数化查询，不要将不可信输入拼接进 SQL。
- 资源备注中不得存放明文密码。环境密钥保存在 `.env`，不要提交；修改 `.env.example` 时只填写示例占位值。
- 数据库结构变更应通过 Prisma Schema 和迁移管理。不要悄悄复用已有字段或更改约定的 MySQL 数据库类型。
- 修改服务生命周期代码时，应确保优雅关闭 HTTP 服务并断开 Prisma 连接。

## 目录约定

- `src/modules/<功能>/router.ts`：HTTP 路由及中间件组合。
- 可在功能模块目录内增加服务和校验 Schema，以保持职责内聚；避免把所有功能塞进一个大型跨模块服务。
- `src/middleware`：认证、授权和错误处理。
- `src/config`：已校验的环境变量及共享基础设施。
- `prisma/schema.prisma`：数据库模型和关系。

## 常用命令

- `npm run dev`：以监听模式启动 API。
- `npm run typecheck`：检查 TypeScript，不生成文件。
- `npm run build`：编译到 `dist/`。
- `npm run prisma:generate`：修改 Schema 后重新生成 Prisma Client。
- `npm run prisma:migrate`：创建或应用开发环境迁移；仅在任务涉及数据库结构变更且已配置数据库时使用。

实现功能时，应完整覆盖请求校验、授权、业务逻辑、数据持久化和响应格式。遇到需求歧义时应明确指出，不要自行把待确认事项当作已确定需求。
