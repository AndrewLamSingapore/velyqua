[![VELYQUA —— 洞察微澜。提出更好的问题。](docs/repository-banner.svg)](https://velyqua.vercel.app/)

<p align="center">
  <img src="assets/icon.svg" width="180" alt="VELYQUA 维澜 标志">
</p>

<h1 align="center">VELYQUA</h1>

<h3 align="center">维澜</h3>

> English: [README.md](README.md)

## 初次访问

VELYQUA（维澜）帮助水族饲养者记录水质测试与观察、追踪照护历史并查看可解释的照护建议。例如，记录测量值后可以了解缺失或过期证据如何影响置信度。

[打开水族应用](https://velyqua.vercel.app/) · [产品介绍](https://velyqua-website.vercel.app/) · [本地决策实验室](README.md#local-synthetic-decision-laboratory)

**当前边界：** 当前范围为手动记录与照护逻辑；物理传感、疾病诊断及商业验证尚未确立。请参阅下方重建来源声明。

[浏览完整作品集](https://github.com/AndrewLamSingapore/AndrewLamSingapore/blob/main/README.zh-CN.md#精选项目)。


> **洞察微澜，守护水境。**
> *Detect subtle change. Safeguard the water environment.*

> **重建来源声明：** `main` 包含从 `main@8ed08da` 创建的干净室（clean-room）0.6 能力重建。它不是对不可用历史检查点 `9c224ec` 的恢复，也不关闭任何外部发布门槛。见 [`RECONSTRUCTION_NOTICE.md`](RECONSTRUCTION_NOTICE.md)。

## 公开验证路径

[作品集公开信任中心](https://authority-engine-app.vercel.app/about#trust) · [带日期的公开浏览器审计历史](https://github.com/AndrewLamSingapore/authority-engine/actions/workflows/live-public-browser-evidence.yml) · [生态证据档案](https://github.com/AndrewLamSingapore)。

Authority Engine 的在线浏览器证据流水线使用 Chromium 与 WebKit 捕获其公开生产界面。其固定导航与定期检查记录在 [PR #181](https://github.com/AndrewLamSingapore/authority-engine/pull/181)。这些链接是共享的发现路径，并非声称本仓库的最新部署修订已通过该流水线测试。请分别检查所属项目的源码、当前 CI 与部署。不转移任何私有数据、运行时权限或产品所有权。

## 工作原理 —— 公开引擎与证据

**手动优先的水族智能 —— 本地记录、可解释的照护规则、同步与换水估算；传感与 AI 研究。**

**决策/数据流：** 手动观察 → 验证与新鲜度检查 → 照护状态规则与估算 → 本地记录与发件箱 → 可选认证同步 → 饲养者复核。

**查看实现：** [领域逻辑](src/domain)、[存储](src/storage)、[同步](src/sync)、[能力登记册](src/os)、[架构决策](docs/ARCHITECTURE_DECISIONS.md)、[设置](SETUP_SIMPLE.md)。

**复现并理解其边界：** 使用一次性记录遵循所属设置与测试命令。缺失或过期的测量会降低置信度。仅限淡水；不提供疾病诊断或经验证的物理传感。访客网络记录默认仅存储在设备本地。

[公开 CI 历史](https://github.com/AndrewLamSingapore/velyqua/actions)。源码、自动化检查、在线部署与独立验证结果是不同的事物。公开逻辑可供审查；私有记录、凭证与运行时内容保持受保护。AI 辅助开发并不等同于无人辅助的原创声明。

## 活水智能

以软件为先、与硬件无关的水环境智能，从水族箱开始。手动测试、传感器、API 与人类观察汇入统一的观察模型。ESP32 是研发参考节点，而非必需的专有设备。

[**浏览产品网站**](https://velyqua-website.vercel.app/) · [**打开水族应用**](https://velyqua.vercel.app/) · [**架构决策**](docs/ARCHITECTURE_DECISIONS.md) · [**讨论本项目**](https://authority-engine-app.vercel.app/contact?source=velyqua) · [**认识 Andrew Lam**](https://authority-engine-app.vercel.app/about)

[产品网站源码](https://github.com/AndrewLamSingapore/velyqua-website) 拥有电影级介绍与共享视觉令牌。本仓库拥有水族记录、账户、同步与产品逻辑。两者同属一个 VELYQUA 体验。

## 探索公开体验

**[启动 VELYQUA 网络应用 →](https://velyqua.vercel.app/)**

响应式公开网络体验包含一个面向访客的**四阶段交互式水族照护演示**：

**观察 → 比较 → 响应 → 学习**

访客可经历一个虚构的饲养者情景，查看示例性的溶解氧与鱼群分区观察，测试当无法获得溶氧测量时解释会如何变化，并思考人类主导的照护决策应如何记录与跟进。该演示可在移动浏览器上运行，并有意识地与访客的真实水族记录隔离。

**重要证据边界：** 示例数值（包括 7.2 mg/L 溶解氧与 9% 水面占用）是**合成教学数值**，并非实时读数、物种特定安全阈值、诊断或动物福利改善的证明。该演示**不会**操作传感器、启动摄像头、推断个体动物健康或控制水族设备。

**当前可用：** 水族记录、手动水质测试、观察与照护历史。**研究方向，而非已交付：** 摄像头衍生行为、个体动物智能与干预结果推断。见[动物—环境研究协议](docs/ANIMAL_ENVIRONMENT_INTELLIGENCE.md)。

**公开访问：** 默认网络构建直接以设备本地访客模式打开，不初始化登录或云同步。私有账户与同步工作流存在于原生构建中，以及显式配置了 `EXPO_PUBLIC_PUBLIC_ACCESS_MODE=false` 与有效云配置的网络构建中。不要把访客设备存储与云端账户混为一谈；访客记录不会自动迁移进私有账户。在声称认证网络可用之前，请分别验证部署配置与账户流程。

[尝试交互式演示](https://velyqua.vercel.app/) · [阅读源码实现](src/product/PublicProofExperience.tsx) · [反馈](https://github.com/AndrewLamSingapore/velyqua/issues)

---

## 本地合成决策实验室

公开演示包含一个独立的合成淡水决策实验室。可选择完整、缺失、过期或偏高的虚构读数，并改变假设的换水硝酸盐与换水百分比。实验室直接调用所属的 `evaluateTank` 与 `previewWaterChange` 函数，不涉及模型、外部 API 或所有者记录。该计算不是安全评估，也不是换水建议。不存储任何虚构数值。用 `npx vitest run src/product/syntheticAquarium.test.ts` 复现；常规测试套件包含该回归。源码与生产浏览器验收仍是分开的。

## 动物—环境智能 · 研究方向

**洞察微澜。理解环境。支持更好的照护决策。**

VELYQUA 的长期研究命题是：把动物变化的环境、观测到的生物/行为信号、饲养者干预与后续结果连接起来——而不仅仅是展示传感器读数。现有的手动优先应用记录水族情境、观察与照护历史；同步的摄像头行为分析、个体识别与福利结果推断是**拟议实验，而非已交付或已验证功能**。

候选试点将把带时间戳的群组级鱼群分区观察与水质测量及饲养者记录进行对比，并显式标记视频受阻、传感器过期与混淆性照护事件。模拟课堂图表是示例性的，并非真实鱼缸证据或福利改善证明。人类饲养者始终承担调查与照护责任；自动设备控制与疾病诊断仍在当前范围之外。

[阅读受证据门槛约束的研究方向](docs/ANIMAL_ENVIRONMENT_INTELLIGENCE.md) · [原型 V0 策略](docs/PROTOTYPE_V0_EXPERIMENTAL_STRATEGY.md) · [架构决策](docs/ARCHITECTURE_DECISIONS.md)

---

## 从这里开始

| 你想…… | 前往 |
| --- | --- |
| 探索原型 | [交互式公开演示](#explore-the-public-experience)、[公开网络应用](https://velyqua.vercel.app/) 与[当前可用功能](#what-works-now) |
| 运行源码 | [简易设置](SETUP_SIMPLE.md) 与[能力地图](VELYQUA_OS.md) |
| 检查边界 | [重建来源](RECONSTRUCTION_NOTICE.md)、[隐私](PRIVACY.md) 与[贡献](CONTRIBUTING.md) |

[报告缺陷](https://github.com/AndrewLamSingapore/velyqua/issues) · [提问](https://github.com/AndrewLamSingapore/velyqua/discussions) · [Wiki](https://github.com/AndrewLamSingapore/velyqua/wiki)

[浏览项目与源码目录](https://github.com/AndrewLamSingapore/AndrewLamSingapore#selected-work) · [关于 Andrew](https://authority-engine-app.vercel.app/about)

## 关联工作

[**探索 ORQEVIA**](https://authority-engine-app.vercel.app/orqevia) · [**认识 Andrew**](https://authority-engine-app.vercel.app/about) · [**发起对话**](https://authority-engine-app.vercel.app/contact?source=velyqua&intent=collaboration)

ORQEVIA 的公开演示将本项目连接到 Andrew 更广泛的工作。公开导航与咨询不会合并账户、数据或运行时权限。每个产品都拥有其源码与领域记录。当前运营需要其自身的部署与运行时证据；本 README 描述的是源码能力。

### 现有原型

**源码包：0.4.0 · 响应式网络与移动源码 · 淡水 · 手动优先**

VELYQUA 围绕一个问题构建：

> **廉价的连续信号能否比单独的定期测试更早或更有意义地发现正在发展的水族风险？**
**状态：** 观察契约 v1 保持设计冻结。Gate 1 采集完整性基础已有参考向量测试；完整的验证器验收与水生传感器适用性仍未验证。响应式网络原型已公开。Expo 移动源码与 iOS 导出检查存在；不声称 App Store 或 TestFlight 发布。见[实现证据](docs/observation-implementation-status.md) 与[委托记录](docs/ESP32_S3_COMMISSIONING_20260915.md)。

---

## 北极星

> **构建最便宜的实验仪器，用于检验“传感器融合是否比单独定期测试更能预测水族风险”。**

原型 V0 从廉价的连续信号开始：

- 温度
- pH
- 电导率 / TDS

这些信号将与定期/参考化学、照护事件与时间感知关系一起研究。

连续氨氮硬件被有意推迟，除非证据表明它是检验该假设所必需的。

**证据成熟度：** 产品 = **E2 工作原型** · 物理假设 = **E0/E1 实验设计，直至真实观察积累**。

---

## 当前可用功能

### 身份、隐私与所有权
- 带邮箱确认与密码重置请求的邮箱/密码账户
- 原生 iOS/Android 会话使用加密分块的 Expo SecureStore；网络会话通过未加密的 AsyncStorage 后端浏览器存储持久化（见[隐私政策](PRIVACY.md)）
- 私有云端鱼缸记录受 Supabase 行级安全（RLS）保护
- 通过服务端 Edge Function 永久删除应用内账户
- 所有者控制的 JSON 导出

### 本地优先可靠性
- 水质测试在任何网络请求开始前，先提交到账户级 Expo SQLite 记录与确定性同步发件箱
- 被打断的记录/发件箱写入会一起回滚，而不是确认一次部分保存
- 导入已知的旧 AsyncStorage 记录而不删除源；格式错误的源会失败关闭（fail closed）
- 连接恢复或应用激活时自动重试
- 两台设备独立离线日志的确定性合并
- 已登录设备间的实时变更通知

### 水族智能界面
- **Aqua Now**，透明展示 `All clear`、`Needs attention` 与 `More information needed` 状态
- **Quick Update**，用于手动测试、观察与照护操作
- **Tank Memory**，用于水质与照护历史
- 采集 GH、KH、TDS、电导率、溶解氧与种植缸营养盐
- 家畜、植物、设备、照片与照护任务的一等记录
- **Try a Change**，透明换水估算与不操作基线
- 新加坡淡水资料库种子记录
- 私有鱼缸情境构建器，用于未来的情境感知 Aqua Guide

### 工程与发布基础
- 自动化决策引擎与同步合并测试
- GitHub Actions 质量检查
- 面向 TestFlight 的 EAS 生产配置
- 原创应用图标与启动画面
- 受控的 VELYQUA OS 能力登记册

---

## 安全边界

VELYQUA 被设计为：当证据变弱时，其置信度也随之降低。

- 它**不**诊断疾病。
- 照片不被当作实验室测量。
- 模拟被标注为估算，且永远不会变成真实鱼缸记录。
- 关键数据缺失或过期会降低置信度，而不是制造虚假的安心。
- 应用内不打包任何 Supabase 服务角色凭证。
- 在此阶段，产品仍仅限淡水且手动优先。
- 鱼类护照与所有权转移功能不在当前产品范围内。

---

## VELYQUA OS

产品使用受控的操作系统模型。每个已登记能力都有稳定的标识符、所有者收益、交付状态与依赖。工作能力还需要实现证据与客户路径。

交付状态有严格含义：

| 状态 | 含义 |
|---|---|
| **Working** | 已在当前应用中实现、路由且可测试 |
| **Foundation** | 数据契约或安全边界存在；完整客户工作流尚不存在 |
| **Planned** | 已纳入序列；不作为完成页面暴露 |
| **Deferred** | 有意保留以等待验证或后续阶段 |

应用不会把未完成的路线图页面暴露为已完成的客户能力。

事实来源：`src/os/capabilities.ts`  
可读矩阵：[`VELYQUA_OS.md`](VELYQUA_OS.md)

---

## 架构

```text
所有者操作
    ↓
账户级本地记录 —— 先保存
    ↓
事务性确定性同步发件箱
    ↓
连接感知的同步工作器
    ↓
Supabase Auth + tank_documents
    ↓
RLS: auth.uid() = user_id
```

云端冲突处理保留多设备独立添加的水质与照护日志。当同一日志 ID 被编辑两次时，显式更新时间较新的版本胜出，合并后的记录成为下一个修订。

### 源码地图

- `App.tsx` —— 会话门与数字孪生体验
- `src/auth` —— 登录、账户控制与平台特定会话存储（原生 SecureStore；网络 AsyncStorage）
- `src/cloud` —— Supabase 客户端配置
- `src/storage` —— 账户级 SQLite 记录、确定性发件箱与非破坏性旧数据导入
- `src/sync` —— 上传、下载、重试与确定性合并逻辑
- `src/domain` —— 鱼缸类型、规则与透明估算
- `src/os` —— 能力登记册与鱼缸情境契约
- `supabase/migrations` —— 数据库、索引与仅所有者 RLS 策略
- `supabase/functions/delete-account` —— 安全账户删除
- `eas.json` —— iOS 构建配置

---

## 产品治理

公开产品基线是可审查的 Markdown：

- [文档地图](docs/README.md)
- [产品章程](docs/PRODUCT_CONSTITUTION.md)
- [MVP 需求](docs/MVP_REQUIREMENTS.md)
- [架构决策](docs/ARCHITECTURE_DECISIONS.md)
- [路线图与发布门槛](docs/ROADMAP_AND_RELEASE_GATES.md)
- [决策日志](docs/DECISION_LOG.md)
- [干净室与来源策略](docs/CLEAN_ROOM_AND_SOURCES.md)
- [生态现实地图](docs/ECOSYSTEM_REALITY_MAP.md)
- [研究智能](research/README.md) —— Fishes/MDPI 雷达、OceanStar 雷达、机会矩阵与市场空白

意图不等于实现。当前交付状态由 `src/os/capabilities.ts`、实现证据与自动化测试共同决定。

---

## 本地运行

```bash
cp .env.example .env
# 添加 Supabase Project URL 与 Publishable key
npm install
npm run verify
npx expo start
```

完整的 Supabase 与 TestFlight 路径见 [`SETUP_SIMPLE.md`](SETUP_SIMPLE.md)。

发布前，运行 `npm run release:check`，使用 [App Store 清单](APP_STORE_RELEASE.md)，并审查[隐私](PRIVACY.md) 与[安全](SECURITY.md)。

---

## 源码能力与发布证据

`package.json` 是源码包版本的事实来源。当前应用包含**可工作的软件与受控的产品基础**；版本号并不确立物理验证或商业发布。

它不声称每个已登记能力或 P0 需求都已构建。它不声称物理早期预警假设已被证明。而且仅凭代码无法把构建放到 TestFlight 上：Supabase、Apple Developer、App Store Connect 与 Expo/EAS 的账户绑定步骤必须由所有者完成。

这一区分正是项目的一部分：

> **公开构建。如实标注现实。让证据升级声明。**

---

VELYQUA 是 [Andrew Lam 运营智能作品集](https://github.com/AndrewLamSingapore) 中的旗舰 BUILD 项目。

<!-- Vercel Git integration verification: 2026-08-27 -->


## 状态与证据

> 当前 ORQEVIA 源码：[ORQEVIA-CURRENT-STATE.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/ORQEVIA-CURRENT-STATE.md)，经作品集指针 [STATUS.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/STATUS.md) 到达。每个产品都拥有其源码、配置、契约与领域记录。[运营清单](https://github.com/AndrewLamSingapore/orqevia/blob/main/governance/operational-manifest.json) 是带日期的历史参考。源码、CI、部署与运行时验收是分开的证据。

## 宣传视觉

仓库宣传创意，通过有界的 Higgsfield 活动生成（批次 2026-10-22，零重试，低于 US$0.03 上限）：

![VELYQUA 宣传视觉](https://github.com/AndrewLamSingapore/velyqua/blob/aa337b644878d489cca5a1fea99a403a1c8088b3/docs/ads/ad-1600x900.png?raw=true)

## 电影级体验标准

[共享 Authority 电影级设计标准](https://github.com/AndrewLamSingapore/authority-engine/blob/main/docs/CINEMATIC-STANDARD.md) · [电影级展示源码](https://github.com/AndrewLamSingapore/authority-engine/blob/main/src/pages/CinematicShowcase.jsx)。

水族应用始终以任务为先：水质测试、观察、照护历史与标注明确的教学演示。[营销网站](https://velyqua-website.vercel.app/) 拥有电影级叙事。使用带清晰标注的既有教学插画，绝不将其作为观测到的水质或动物数据的替代。保持移动控件、可读测量与记录持久化优先于视觉效果。

<!-- portfolio-cinematic-alignment-20261202 -->
## 更广阔的旅程 —— 从经验到可能

活水观察与照护记录；试点研究不同于已验证结果。这是 Andrew Lam 更广泛工作中的一章，连接运营经验、应用 AI、科学好奇心与持续的云工程学习。

[关注电影级旅程](https://authority-engine-app.vercel.app/cinematic) · [查看运营证据](https://authority-engine-app.vercel.app/evidence) · [浏览完整 GitHub 作品集](https://github.com/AndrewLamSingapore) · [在领英上联系](https://www.linkedin.com/in/lam-teck-sing-andrew-79886719/)

Sky Tablet 的 Project Genesis 与 Authority Engine 更新后的电影级旅程已在源码中合并；部署与独立验收仍是分开的。每个产品都保留其源码、数据、运行时与发布关卡的所有权。这一叙事对齐并不暗示任何新的私有集成、商业可用性或已验证成果。
<!-- /portfolio-cinematic-alignment-20261202 -->

## 维澜中文决策实验 · Chinese synthetic aquarium lab

现有的本地教学实验室提供中英文控件、读数、决策解释与限制说明。经审查的翻译与实际规则输出绑定；被更改的理由在审查前保留原文。不更改任何阈值、真实鱼缸数据、设备控制、AI 调用或照护策略。完整产品本地化与手动设备验收仍是分开的。

## 可移植合成决策实验室 / 独立 Python 水族教学实验

```sh
python -I -S scripts/portable-aquarium.py --scenario baseline --percentage 25 --source-nitrate 5
npm test
```

仅需 Python 3.10+ 标准库。可移植工具接受与浏览器实验室相同的五种虚构情景：baseline、missing nitrite、stale nitrite、positive nitrite 与 elevated nitrate。回归会在全部五种情景与七组参数对上，将完整建议对象与硝酸盐混合预览同所属 TypeScript 实现进行比较。仅复现合成规则投影，而非真实鱼缸记录的完整决策引擎。应用会拒绝未知情景与无界数值。它不接受任何真实动物记录、传感器测量、硬件命令或凭证，也不存储输入。算术预览不是生物预测，也不是在真实鱼缸中换水的指令。Node 仅用于对等（parity）测试，Python 执行不需要 Node。实际运行时与设备验收仍是分开的。

中文：仅支持五种虚构教学情景，独立计算硝酸盐混合估计并复现原实验规则输出。不联网、不调用模型、不控制设备、不适用于真实鱼缸。完整照护规则仍由原应用负责。