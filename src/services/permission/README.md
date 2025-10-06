# 权限验证系统

这是一个完整的会员功能权限验证系统，用于控制Chat2Note的免费和付费功能访问。

## 核心组件

### 1. 权限配置 (`permission-config.ts`)

- 定义了所有功能的权限级别（免费/Pro）
- 配置每日使用限制
- 提供权限检查的工具函数

### 2. 使用次数追踪器 (`usage-tracker.ts`)

- 追踪每日功能使用次数
- 支持使用次数的增加和查询
- 自动管理日期重置

### 3. 权限管理器 (`permission-manager.ts`)

- 核心权限验证逻辑
- 会员状态管理（带缓存）
- 批量权限检查和统计信息

### 4. 类型定义 (`types.ts`)

- 完整的TypeScript类型定义
- 确保类型安全

## 使用方法

### 基本权限检查

```typescript
import { getPermissionManager, FeatureType } from './permission'

// 初始化权限管理器
const config = await configStorage.getConfig()
const membershipService = await MembershipService.createFromConfig(config.membership)
const permissionManager = new PermissionManager(membershipService)

// 检查基础导出权限
const result = await permissionManager.checkPermission(FeatureType.EXPORT)

if (result.allowed) {
  console.log('可以导出')
  if (result.remainingUsage) {
    console.log(`剩余次数: ${result.remainingUsage}`)
  }
} else {
  console.log('权限被拒绝:', result.reason)
  if (result.upgradeRequired) {
    // 显示升级提示
  }
}
```

### 预检查权限（不增加使用次数）

```typescript
// 预检查功能权限，不实际消耗使用次数
const preview = await permissionManager.previewPermissionCheck(FeatureType.EXPORT)
console.log('是否允许:', preview.allowed)
console.log('剩余次数:', preview.remainingUsage)
```

### 批量权限检查

```typescript
const features = [FeatureType.EXPORT, FeatureType.EXPORT_SCOPE, FeatureType.METADATA_EXPORT]
const results = await permissionManager.checkMultiplePermissions(features)

Object.entries(results).forEach(([feature, result]) => {
  console.log(`${feature}: ${result.allowed ? '允许' : '拒绝'}`)
})
```

### 获取使用统计

```typescript
const stats = await permissionManager.getPermissionStats()
console.log('会员状态:', stats.membershipStatus)
console.log('今日使用:', stats.dailyUsage)
console.log('下次重置时间:', stats.nextResetDate)
```

## 集成到导出服务

导出服务已经完全集成了权限验证：

```typescript
// 自动进行权限检查
const exportResult = await exportService.exportConversation(conversation, options)

// 权限被拒绝时会返回错误信息
if (!exportResult.success) {
  console.log('导出失败:', exportResult.error)
  // 可能需要升级到Pro版本
} else {
  console.log('导出成功')
  // 结果中包含剩余使用次数信息
  console.log('剩余次数:', exportResult.data?.remainingUsage)
}
```

## 功能权限说明

| 功能类型          | 免费版限制     | Pro版本权限                         |
| ----------------- | -------------- | ----------------------------------- |
| `EXPORT`          | 每天5次导出    | 无限制                              |
| `EXPORT_SCOPE`    | 仅导出完整对话 | 可导出选定消息/按角色过滤           |
| `METADATA_EXPORT` | 不支持         | 支持元数据导出（平台、URL、时间戳） |
| `CUSTOM_TEMPLATE` | 不支持         | 支持自定义导出模板                  |

## UI组件

### 会员状态卡片

```typescript
import { MembershipStatusCard } from '../components/ui/membership-status-card'

<MembershipStatusCard
  membershipConfig={config.membership}
  onRefresh={() => console.log('刷新')}
/>
```

### Pro功能徽章

```typescript
import { ProBadge, FeatureLimitBadge } from '../components/ui/membership-status-card'

// Pro徽章
<ProBadge size="sm" />

// 功能限制徽章
<FeatureLimitBadge
  feature="export_scope"
  isPro={isProMember}
  remaining={remainingExports}
/>
```

### 升级提示弹窗

```typescript
import { UpgradePrompt, useUpgradePrompt } from '../components/ui/upgrade-prompt'

const { showUpgradePrompt } = useUpgradePrompt()

// 显示升级提示
showUpgradePrompt('需要升级到Pro才能使用此功能', {
  title: '功能受限',
  featureType: 'export_scope',
})
```

## 注意事项

1. **缓存机制**: 会员状态会缓存5分钟，减少API调用
2. **错误处理**: 权限验证失败时，会优先保证基础功能的可用性
3. **本地存储**: 使用次数存储在本地，可被用户修改（需后端配合验证）
4. **性能优化**: 支持批量权限检查，减少重复的API调用

## 测试建议

1. 测试免费用户的每日限制功能
2. 测试Pro会员的无限制访问
3. 测试权限过期后的降级处理
4. 测试网络错误时的优雅降级
5. 测试UI组件的响应和交互

## 扩展指南

### 添加新功能权限

1. 在 `types.ts` 中添加新的 `FeatureType`
2. 在 `permission-config.ts` 中定义权限配置
3. 在相应服务中集成权限检查
4. 在UI中添加相应的限制提示

### 修改权限限制

```typescript
// 修改每日导出限制
export const FEATURE_PERMISSIONS: Record<FeatureType, FeaturePermission> = {
  [FeatureType.EXPORT]: {
    type: FeatureType.EXPORT,
    level: FeatureLevel.FREE,
    dailyLimit: 10, // 从5次改为10次
    description: 'Basic export functionality',
  },
  // ...
}
```

### 添加新的限制类型

可以扩展 `FeaturePermission` 接口来支持新的限制类型，如：

- 每周使用限制
- 功能冷却时间
- 并发使用限制等
