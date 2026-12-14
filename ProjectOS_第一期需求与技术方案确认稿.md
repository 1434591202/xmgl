# ProjectOS 项目管理系统 --- 第一期需求与技术方案确认稿

**文档版本：** V1.0（待确认）\
**文档状态：** 需求评审稿\
**用途：**
用于确认第一期业务范围、权限规则、数据库结构和技术架构；确认后再进入详细设计与开发。

------------------------------------------------------------------------

## 1. 项目目标与范围

建设一套项目管理平台，包含三个部分：

1.  **项目管理系统**：通过 Web 管理后台和 Electron 桌面客户端使用。
2.  **MCP 服务**：将项目管理能力封装为 AI 可调用的工具；所有用户共用 MCP
    服务，每个用户持有独立 Token。
3.  **Skill**：定义 AI 使用 MCP
    工具完成项目管理、项目统筹、项目跟进、到期通知和报告工作的流程规范。

### 1.1 已确认的总体选择

  项目       已确认选择
  ---------- ------------------------------------
  使用方式   Web 管理后台 + Electron 桌面客户端
  用户体系   多员工账号、角色和权限
  MCP 接入   共享 MCP 服务，每个用户独立 Token
  前端       Vue 3 + Element Plus + TypeScript
  桌面端     Electron
  后端       Node.js + Express + TypeScript
  数据库     MySQL 8
  ORM        Prisma（建议）

### 1.2 第一期原则

-   Web 和 Electron 共用前端业务代码及同一套后端 API。
-   MCP 不直接访问数据库，必须通过业务服务/API 执行业务操作。
-   Web、Electron、MCP 使用统一的用户、角色、权限和数据范围规则。
-   重要操作记录审计日志。
-   第一期开通禅道链接跳转，不做禅道任务、Bug 或工时同步。
-   第一期开通系统内部通知及 Electron
    桌面通知；企业微信、邮件等渠道可后续扩展。

------------------------------------------------------------------------

## 2. 系统总体架构

``` text
Web 管理后台（Vue 3 + Element Plus）
                 │
Electron 桌面客户端（Vue 3 + Electron）
                 │
                 ▼
       统一业务 API（Express）
                 │
       ┌─────────┼──────────┐
       ▼         ▼          ▼
   MySQL 8    定时任务    文件/附件存储
                 │
                 ▼
           通知发送服务

AI 客户端
   │
   ▼
共享 MCP Server（Streamable HTTP）
   │
Token 认证 / 用户权限 / Token 权限 / 数据范围
   │
   ▼
统一业务服务/API
   │
   ▼
MySQL 8
```

### 2.1 服务边界

  服务/应用    职责
  ------------ ----------------------------------------
  Web          浏览器管理后台
  Electron     桌面应用、系统托盘、桌面通知等
  API Server   登录认证、权限校验、项目业务和通知业务
  MCP Server   Token 认证、MCP Tools、调用审计
  Scheduler    到期扫描、通知任务调度
  MySQL        业务数据、用户权限、Token 和日志

### 2.2 关键架构约束

1.  业务规则集中在后端业务层，不在 Web、Electron、MCP 各自重复实现。
2.  MCP 调用业务服务时，必须携带经过验证的用户身份与授权上下文。
3.  不能仅凭 MCP Tool
    是否可见来判断权限；每次调用都必须在服务端重新校验。
4.  Electron 不保存数据库凭据，不绕过 API 直接访问数据库。
5.  前端菜单权限仅用于界面控制，后端接口权限才是安全边界。

------------------------------------------------------------------------

## 3. 第一期功能需求

### 3.1 工作台

登录后显示工作台，按当前用户的数据权限统计：

-   项目总数。
-   开发中项目数。
-   维护中项目数。
-   未签合同跟进项目数。
-   未来 30 天内到期资源数。
-   已过期资源数。
-   我的项目。
-   待处理跟进事项。
-   最近项目通知。

### 3.2 项目管理

#### 项目列表

支持：

-   新增、查看、编辑项目。
-   删除项目（建议软删除，并限制权限）。
-   按项目编号、名称、客户名称搜索。
-   按项目状态、负责人、项目分类筛选。
-   分页、排序。
-   导出 Excel（是否纳入第一期，待确认）。
-   进入项目详情。

#### 项目基础字段

  字段           说明                规则
  -------------- ------------------- ----------------------
  项目编号       系统生成            唯一
  项目名称       项目名称            必填
  客户名称       客户/委托方         建议必填
  项目分类       正式项目等          可扩展
  项目状态       当前业务状态        必填
  项目负责人     内部用户            必填
  项目成员       参与员工            多人
  开始时间       实际/计划开始日期   需明确口径
  预计交付时间   计划交付日期        可选或必填，待确认
  实际交付时间   实际完成日期        可选
  项目进度       0%--100%            第一阶段建议手动维护
  禅道地址       外部项目 URL        可选
  项目备注       补充说明            可选

#### 项目详情页

建议包含以下标签：

1.  基本信息。
2.  项目成员。
3.  项目进度及进度历史。
4.  项目资源。
5.  跟进记录（如项目来源于跟进项目）。
6.  操作日志。

项目详情页提供"打开禅道"入口。第一期仅保存并打开 URL，不同步禅道数据。

### 3.3 项目统筹

分为两个视图：

**开发中项目** - 项目编号、名称、客户。 - 项目负责人、开发人员。 -
开始时间、预计交付时间。 - 当前进度。 - 是否延期。 - 禅道跳转入口。

**维护中项目** - 项目名称、客户。 - 维护负责人。 -
维护开始时间、维护截止时间（可选）。 - 维护说明。 - 禅道跳转入口。

**延期判断建议：**

项目状态为开发中或测试中，且当前日期晚于预计交付日期、项目尚未交付时，标记为延期。若预计交付日期为空，则不自动判定延期。

### 3.4 跟进统筹

用于管理**尚未签订合同，但已经进入开发期**的项目。

#### 跟进项目字段

  字段           说明
  -------------- --------------------------------
  跟进编号       系统生成且唯一
  项目名称       必填
  客户名称       必填
  客户联系人     可选
  联系方式       电话或邮箱，按实际需要填写
  跟进负责人     内部用户
  开发开始时间   进入开发期的日期
  预计签约时间   可选
  合同状态       未签订、已签订、已取消
  跟进状态       跟进中、已转正式项目、已取消等
  开发进度       0%--100%
  禅道地址       可选
  备注           可选

#### 跟进记录

每条记录包括：

-   跟进时间。
-   跟进人员。
-   跟进内容。
-   客户反馈。
-   下一次跟进时间。
-   跟进结果。

建议普通用户不能直接删除历史跟进记录；更正时保留修改审计信息。

#### 转为正式项目

合同签订后，授权用户可执行转化：

1.  检查正式项目必填信息。
2.  在数据库事务中创建正式项目。
3.  记录正式项目的来源跟进项目 ID。
4.  保留原跟进项目及全部跟进记录。
5.  将跟进项目状态更新为"已转正式项目"。
6.  防止同一个跟进项目重复转化。

### 3.5 项目通知与资源到期管理

资源类型采用可扩展分类，第一期预置：

-   服务器。
-   域名。
-   数据库。
-   OSS 对象存储。
-   安防服务。
-   SSL 证书。
-   其他自定义资源。

#### 资源字段

  字段         说明
  ------------ ------------------------------------
  资源名称     必填
  资源类型     必填
  所属项目     关联项目；是否允许不关联项目待确认
  服务商       例如云服务商
  购买日期     可选
  到期日期     必填
  续费价格     可选
  资源负责人   内部用户
  续费状态     待续费、已续费、不再续费
  备注         可选，不得存放明文密码或 Secret

#### 默认提醒时间

  时间           提醒
  -------------- ----------
  到期前 30 天   普通提醒
  到期前 15 天   提醒
  到期前 7 天    重要提醒
  到期前 3 天    紧急提醒
  到期前 1 天    最后提醒
  到期当天       到期通知

提醒时间应可配置。通知记录需要去重，避免定时任务重复发送同一条提醒。

#### 第一期通知渠道

-   系统内部通知。
-   Electron 桌面通知。

企业微信、邮件、短信等列入后续扩展范围。

### 3.6 系统管理

-   用户管理：新增、编辑、禁用账号、重置密码。
-   角色管理：新增、编辑、分配权限。
-   权限管理：维护菜单权限、功能权限和数据范围。
-   MCP Token 管理：创建、查看创建时的完整
    Token、撤销、设置权限及有效期。
-   操作日志：查询关键业务操作。
-   MCP 调用日志：查询工具调用结果和调用时间。
-   系统配置：项目编号规则、通知规则等。

------------------------------------------------------------------------

## 4. 用户、角色和权限设计

### 4.1 建议预置角色

  角色         建议职责
  ------------ ----------------------------------
  超级管理员   全部系统配置、全部数据和全部权限
  项目管理员   项目资料、项目统筹
  项目经理     管理本人负责或授权参与的项目
  跟进人员     跟进项目和跟进记录
  普通员工     查看授权项目
  运维人员     项目资源、到期信息和通知管理

角色应可由管理员调整，不应将业务权限硬编码到角色名称中。

### 4.2 权限编码建议

  权限编码              说明
  --------------------- ----------------
  project:read          查看项目
  project:create        新增项目
  project:update        修改项目
  project:delete        删除项目
  project:coordinate    项目统筹
  followup:read         查看跟进项目
  followup:create       新增跟进项目
  followup:update       修改跟进项目
  followup:convert      转为正式项目
  resource:read         查看资源
  resource:create       新增资源
  resource:update       修改资源
  resource:delete       删除资源
  notification:read     查看通知
  notification:manage   管理通知规则
  user:manage           用户管理
  role:manage           角色管理
  mcp:manage            管理 MCP Token

### 4.3 数据权限范围

建议支持：

1.  全部数据。
2.  本部门数据。
3.  本人负责或参与的数据。
4.  指定项目数据。

数据范围必须在后端查询层执行，不能仅依靠前端隐藏数据。

------------------------------------------------------------------------

## 5. MCP 服务需求

### 5.1 接入方式

-   所有用户连接同一个 MCP 服务地址。
-   每个用户可创建一个或多个独立 Token。
-   Token 绑定所属用户、授权权限、数据范围和有效期。
-   用户账号禁用后，其所有 Token 应立即失效。
-   Token 可以单独撤销，不影响用户登录账号。

示例地址：

``` text
https://mcp.example.com/mcp
```

### 5.2 Token 安全要求

-   使用高强度随机 Token。
-   Token 仅在创建成功时完整展示一次。
-   数据库只保存 Token 哈希，不保存明文。
-   支持设置名称、有效期、权限和项目范围。
-   支持禁用、撤销和最后使用时间。
-   日志不得记录完整 Token。
-   支持调用频率限制。

### 5.3 第一期 MCP Tools

  Tool 名称                  功能               所需权限
  -------------------------- ------------------ --------------------
  get_project_list           查询项目列表       project:read
  get_project_detail         查询项目详情       project:read
  create_project             创建项目           project:create
  update_project             修改项目           project:update
  delete_project             删除项目           project:delete
  get_development_projects   查询开发中项目     project:coordinate
  get_maintenance_projects   查询维护中项目     project:coordinate
  get_project_statistics     项目统计           project:read
  get_followup_list          查询跟进项目       followup:read
  get_followup_detail        查询跟进详情       followup:read
  create_followup_record     新增跟进记录       followup:update
  update_followup            修改跟进信息       followup:update
  convert_followup_project   转为正式项目       followup:convert
  get_resource_list          查询项目资源       resource:read
  get_expiring_resources     查询即将到期资源   resource:read
  get_notification_list      查询通知           notification:read

后续可增加资源管理、通知规则管理和报告生成等工具。

### 5.4 每次 MCP 调用的授权流程

``` text
收到 MCP 请求
    ↓
验证 Token
    ↓
检查 Token 是否过期或撤销
    ↓
检查用户账号状态
    ↓
读取用户当前权限
    ↓
检查 Token 授权权限
    ↓
检查用户数据范围和 Token 数据范围
    ↓
执行对应业务操作
    ↓
记录调用日志和必要的操作日志
    ↓
返回结构化结果
```

**最终有效权限：**

``` text
用户当前有效权限
∩ Token 授权权限
∩ 用户数据范围
∩ Token 数据范围
```

任何一层不允许，都必须拒绝操作。

------------------------------------------------------------------------

## 6. Skill 规划

第一期规划五个 Skill：

  Skill 目录                    名称           用途
  ----------------------------- -------------- ----------------------------
  skills/project-management     项目管理助手   查询、新增、修改项目
  skills/project-coordination   项目统筹助手   汇总开发中、维护中项目
  skills/project-followup       项目跟进助手   检查未签合同项目、整理跟进
  skills/project-notification   项目通知助手   查询资源到期情况
  skills/project-report         项目报告助手   生成项目日报和统计报告

每个 Skill 至少应定义：

-   适用场景。
-   需要收集的输入。
-   调用哪些 MCP Tools。
-   执行步骤。
-   异常处理方式。
-   输出格式。
-   哪些操作需要用户确认。

Skill 负责工作流程和操作规范；真正的权限判断必须由 MCP 服务端执行。

------------------------------------------------------------------------

## 7. 数据库设计

### 7.1 数据库规范

-   MySQL 8。
-   InnoDB。
-   utf8mb4。
-   主键建议使用 BIGINT。
-   时间统一按明确的时区策略存储，展示时转换为用户时区。
-   金额使用 DECIMAL，不使用浮点数。
-   重要业务表包含 created_at、updated_at。
-   重要业务数据采用软删除或状态归档。
-   关键关联字段建立索引和外键（结合迁移策略实施）。

### 7.2 第一期核心表清单

#### 用户与权限

  表名                   用途
  ---------------------- --------------------------
  sys_users              用户账号
  sys_departments        部门（若第一期启用部门）
  sys_roles              角色
  sys_permissions        权限
  sys_user_roles         用户与角色关联
  sys_role_permissions   角色与权限关联

#### 项目业务

  表名                       用途
  -------------------------- ------------------
  projects                   正式项目主表
  project_members            项目成员
  project_progress_logs      项目进度历史
  project_followups          未签合同跟进项目
  project_followup_records   跟进记录

#### 资源与通知

  表名                 用途
  -------------------- --------------
  resource_types       资源类型
  project_resources    项目资源
  notification_rules   通知规则
  notification_logs    通知发送记录
  user_notifications   用户站内通知

#### MCP 与审计

  表名                       用途
  -------------------------- ----------------
  mcp_tokens                 MCP Token
  mcp_token_permissions      Token 权限关联
  mcp_token_project_scopes   Token 项目范围
  operation_logs             业务操作日志
  mcp_call_logs              MCP 调用日志

### 7.3 关键字段和关系

**projects** - id - project_no（唯一） - name - customer_name -
project_type - status - owner_id - start_at - expected_delivery_at -
actual_delivery_at - progress - zentao_url -
source_followup_id（可空，来源跟进项目） - description - deleted_at -
created_at - updated_at

**project_followups** - id - followup_no（唯一） - project_name -
customer_name - contact_name - contact_info - owner_id -
development_started_at - expected_contract_at - contract_status -
status - progress - zentao_url - converted_project_id（可空） -
description - created_at - updated_at

**project_resources** - id - project_id（是否允许为空待确认） -
resource_type_id - resource_name - provider - purchased_at - expire_at -
renewal_price - owner_id - renewal_status - description - created_at -
updated_at

**mcp_tokens** - id - user_id - token_name - token_hash（唯一） -
expires_at - last_used_at - status - created_at - revoked_at

### 7.4 主要关系

``` text
sys_users ──< sys_user_roles >── sys_roles
sys_roles ──< sys_role_permissions >── sys_permissions

sys_users ──< projects（负责人）
projects ──< project_members >── sys_users
projects ──< project_progress_logs

project_followups ──< project_followup_records
project_followups ── projects（转化来源关联）

projects ──< project_resources
resource_types ──< project_resources
project_resources ──< notification_logs
sys_users ──< user_notifications

sys_users ──< mcp_tokens
mcp_tokens ──< mcp_token_permissions >── sys_permissions
mcp_tokens ──< mcp_token_project_scopes
```

------------------------------------------------------------------------

## 8. API 接口规划

统一前缀：`/api/v1`。

  模块       方法     路径                        用途
  ---------- -------- --------------------------- ---------------------
  认证       POST     /auth/login                 登录
  认证       POST     /auth/logout                退出
  认证       GET      /auth/me                    当前用户
  用户       GET      /users                      用户列表
  角色       GET      /roles                      角色列表
  权限       GET      /permissions                权限列表
  项目       GET      /projects                   项目列表
  项目       POST     /projects                   新增项目
  项目       GET      /projects/:id               项目详情
  项目       PUT      /projects/:id               修改项目
  项目       DELETE   /projects/:id               软删除项目
  成员       POST     /projects/:id/members       添加项目成员
  统筹       GET      /coordination/development   开发中项目
  统筹       GET      /coordination/maintenance   维护中项目
  跟进       GET      /followups                  跟进项目列表
  跟进       POST     /followups                  新增跟进项目
  跟进       POST     /followups/:id/records      新增跟进记录
  跟进       POST     /followups/:id/convert      转正式项目
  资源       GET      /projects/:id/resources     项目资源列表
  资源       POST     /projects/:id/resources     新增资源
  通知       GET      /notifications              当前用户通知
  通知规则   GET      /notification-rules         通知规则列表
  Token      GET      /mcp-tokens                 当前用户 Token 列表
  Token      POST     /mcp-tokens                 创建 Token
  Token      DELETE   /mcp-tokens/:id             撤销 Token
  日志       GET      /operation-logs             操作日志

所有接口必须执行身份认证、功能权限和数据范围校验。

------------------------------------------------------------------------

## 9. Monorepo 项目目录

``` text
project-os/
├── apps/
│   ├── web/                     # Vue 3 Web 管理后台
│   │   └── src/
│   │       ├── api/
│   │       ├── assets/
│   │       ├── components/
│   │       ├── layouts/
│   │       ├── router/
│   │       ├── stores/
│   │       ├── views/
│   │       │   ├── dashboard/
│   │       │   ├── projects/
│   │       │   ├── coordination/
│   │       │   ├── followups/
│   │       │   ├── notifications/
│   │       │   └── system/
│   │       └── utils/
│   │
│   ├── desktop/                 # Electron 桌面客户端
│   │   ├── electron/
│   │   │   ├── main.ts
│   │   │   ├── preload.ts
│   │   │   └── ipc/
│   │   └── src/
│   │
│   ├── server/                  # Express 业务 API
│   │   └── src/
│   │       ├── modules/
│   │       │   ├── auth/
│   │       │   ├── users/
│   │       │   ├── roles/
│   │       │   ├── permissions/
│   │       │   ├── projects/
│   │       │   ├── coordination/
│   │       │   ├── followups/
│   │       │   ├── resources/
│   │       │   ├── notifications/
│   │       │   └── mcp-tokens/
│   │       ├── middleware/
│   │       ├── services/
│   │       ├── jobs/
│   │       ├── config/
│   │       └── app.ts
│   │
│   └── mcp-server/              # 独立 MCP 服务
│       └── src/
│           ├── auth/
│           ├── tools/
│           ├── services/
│           ├── schemas/
│           ├── middleware/
│           └── index.ts
│
├── packages/
│   ├── shared-types/
│   ├── shared-schemas/
│   ├── shared-constants/
│   └── database/
│       └── prisma/
│           ├── schema.prisma
│           └── migrations/
│
├── skills/
│   ├── project-management/SKILL.md
│   ├── project-coordination/SKILL.md
│   ├── project-followup/SKILL.md
│   ├── project-notification/SKILL.md
│   └── project-report/SKILL.md
│
├── docs/
│   ├── requirements.md
│   ├── architecture.md
│   ├── database.md
│   ├── api.md
│   ├── permissions.md
│   ├── mcp-tools.md
│   └── deployment.md
│
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.base.json
└── README.md
```

### 9.1 建议开发工具

  工具                 用途
  -------------------- ------------------
  pnpm                 Monorepo 包管理
  Turborepo            多应用构建
  Vite                 Vue 项目构建
  Vue Router           前端路由
  Pinia                前端状态管理
  Axios                HTTP 请求
  Express              后端 API
  Prisma               ORM 和数据库迁移
  Zod                  参数校验
  MCP TypeScript SDK   MCP 服务
  node-cron            定时任务
  Vitest               单元测试
  Playwright           端到端测试

------------------------------------------------------------------------

## 10. 非功能性要求

### 10.1 安全

-   密码使用成熟密码哈希算法保存，不保存明文。
-   Web 登录使用安全的会话或短期访问令牌机制。
-   Token、密码、密钥不得写入普通日志。
-   MCP Token 支持撤销、过期和权限限制。
-   后端对每次请求执行权限检查。
-   防止越权访问其他员工无权查看的项目。
-   对删除、合同转化、权限变更等关键操作记录审计日志。
-   Electron 使用安全的 preload/IPC 边界，禁用不必要的 Node.js
    页面访问能力。

### 10.2 稳定性

-   数据库定期备份。
-   通知任务失败后支持重试。
-   通知任务具备去重机制。
-   重要业务写入使用数据库事务。
-   API 返回统一错误格式。
-   记录服务运行日志和异常日志。

### 10.3 可扩展性

-   资源类型可扩展。
-   通知渠道可扩展。
-   MCP Tools 可按模块扩展。
-   Skill 与 MCP 工具解耦。
-   后续可以对接禅道 API、企业微信、邮件等。

------------------------------------------------------------------------

## 11. 开发排期估算

按需求相对稳定、AI 辅助开发、少量程序员参与估算：

  阶段       内容                                     预计工作日
  ---------- ------------------------------ --------------------
  1          工程初始化、数据库和基础架构                      2
  2          登录、用户、角色、权限                            4
  3          项目管理和项目详情                                5
  4          项目统筹和进度                                    3
  5          跟进统筹和合同转化                                3
  6          项目资源和到期通知                                4
  7          MCP Server、Token 和 Tools                        4
  8          Electron、Skill、联调和测试                       5
  **合计**                                    **约 30 个工作日**

此为初步估算，不是交付承诺；不包括复杂第三方平台审批、禅道深度集成和企业微信等额外渠道接入。

------------------------------------------------------------------------

## 12. 第一期验收标准

  模块        验收标准
  ----------- ------------------------------------------
  Web         员工可登录并使用授权功能
  Electron    可使用同一账号访问同一业务系统
  用户权限    不同角色拥有不同功能权限和数据范围
  项目管理    项目增删改查、筛选、详情正常
  禅道        项目可保存并跳转对应禅道地址
  项目统筹    能分别查看开发中、维护中项目
  跟进统筹    能管理未签合同且已进入开发期的项目
  合同转化    跟进项目可安全转为正式项目，保留关联关系
  资源通知    到期资源可自动生成通知，且不会重复发送
  MCP Token   用户可创建、撤销自己的 Token
  MCP 权限    Token 不能超出用户本身权限和数据范围
  MCP Tools   第一期开通的工具可正常调用
  Skill       AI 可按 Skill 规范调用 MCP 完成指定任务
  审计        关键操作和 MCP 调用有记录

------------------------------------------------------------------------

# 13. 需求待确认清单

以下内容目前仍有设计空间。请在正式开发前逐项确认。

  -----------------------------------------------------------------------------------------------------------------
  编号                    待确认事项                               当前建议
  ----------------------- ---------------------------------------- ------------------------------------------------
  C01                     是否需要部门管理？                       第一期开通基础部门表，部门数据权限可选启用

  C02                     项目是否必须关联客户资料？               第一期先保存客户名称，后续再独立建设客户库

  C03                     项目开始时间代表计划时间还是实际时间？   分为计划开始和实际开始两个字段

  C04                     项目预计交付时间是否必填？               开发中项目建议必填

  C05                     项目进度由谁维护？                       项目负责人或有权限的成员手动更新

  C06                     是否需要项目任务管理？                   第一期不重复开发任务系统，使用禅道链接

  C07                     资源是否必须关联项目？                   建议允许关联项目，也允许登记公司级公共资源

  C08                     资源到期通知发给谁？                     资源负责人为默认接收人，可配置额外接收人

  C09                     第一阶段通知渠道？                       站内通知 + Electron 桌面通知

  C10                     是否需要 Excel 导入/导出？               建议第一期支持项目和资源导出，导入可选

  C11                     MCP Token 是否允许自定义权限？           允许，但不得超过用户本身权限

  C12                     是否允许 AI 修改和删除数据？             允许授权修改；删除默认限制管理员并要求明确确认

  C13                     是否需要附件上传？                       建议项目详情支持附件，存储方式待确定

  C14                     是否需要手机端适配？                     第一期 Web 优先适配桌面浏览器

  C15                     是否需要禅道 API 同步？                  第一期只做 URL 跳转
  -----------------------------------------------------------------------------------------------------------------

## 14. 本次评审需要确认的结论

请重点确认：

1.  第一期开哪些功能，哪些明确放到第二期。
2.  项目、跟进项目、资源的字段是否符合实际工作流程。
3.  员工角色和数据权限是否符合公司管理方式。
4.  MCP 是否允许 AI 执行新增、修改、删除等写操作。
5.  到期通知对象、通知时间和通知渠道是否符合实际需求。
6.  是否需要附件、Excel 导入和导出。

**确认规则：** 本文档是第一期需求评审稿。待确认事项确定后，再冻结数据库
Schema、API
契约和开发任务；未经确认的可选功能不应默认纳入第一期交付范围。
