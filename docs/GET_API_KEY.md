# 如何获取 API Key

本指南说明如何从 FOSSBilling 客户端面板获取 API Key，以便在 Chat2Note 扩展中使用账户集成功能。

## 📝 什么是 API Key？

API Key 是用于验证您身份的安全凭证，Chat2Note 使用它来：

- 验证您的会员状态
- 获取订阅信息
- 访问您的账户数据

## 🔑 获取 API Key 的步骤

### 1. 登录客户端面板

访问客户端面板登录页面：

```
https://c2n.shiquda.link/login
```

使用您的账户邮箱和密码登录。

### 2. 进入个人资料页面

登录后：

1. 点击顶部导航栏的 **"Profile"**（个人资料）
2. 或者直接访问：`https://c2n.shiquda.link/client/profile`

### 3. 找到 API Key 部分

在个人资料页面中：

- 向下滚动找到 **"API Key"** 或 **"API 密钥"** 部分
- 您会看到一个显示 API Key 的区域

### 4. 复制 API Key

- 点击 **"Copy"**（复制）按钮或手动选择并复制 API Key
- API Key 通常是一串长字符，例如：`abc123def456ghi789jkl012`

### 5. 在 Chat2Note 中配置

1. 打开 Chat2Note 扩展的设置页面
2. 导航到 **"通用设置"** → **"Account"**（账户）
3. 勾选 **"启用账户集成"**
4. 将复制的 API Key 粘贴到 **"API Key"** 输入框
5. 点击 **"测试连接"** 验证 API Key 是否有效
6. 点击 **"保存设置"** 保存配置

## 🔒 安全提示

1. **保密您的 API Key**
   - 不要与他人分享
   - 不要在公开场合展示
   - 不要提交到代码仓库

2. **定期更换**
   - 如果怀疑 API Key 泄露，请立即重置
   - 可以在客户端面板的个人资料页面重置 API Key

3. **安全存储**
   - Chat2Note 会加密存储您的 API Key
   - API Key 仅用于验证您的账户身份

## ❓ 常见问题

### 找不到 API Key？

如果您在个人资料页面找不到 API Key：

1. 确认您的账户已激活
2. 联系管理员确认 API Key 功能是否已启用
3. 检查您的账户是否有访问 API 的权限

### API Key 无效？

如果测试连接失败：

1. 检查是否完整复制了 API Key（没有多余空格）
2. 确认 API Key 未过期
3. 尝试在客户端面板重置 API Key
4. 检查网络连接是否正常

### 需要重置 API Key？

在客户端面板的个人资料页面：

1. 找到 API Key 部分
2. 点击 **"Reset API Key"**（重置 API Key）按钮
3. 确认重置操作
4. 复制新的 API Key
5. 在 Chat2Note 中更新 API Key

## 🔗 相关文档

- [开发者配置文档](./DEVELOPER_CONFIG.md) - 开发者如何配置后端 API
- [邮件配置指南](./FOSSBILLING_EMAIL_CONFIG.md) - 邮件系统配置
- [使用自定义域名发送邮件](./EMAIL_DOMAIN_SETUP.md) - 域名邮件配置

## 📧 需要帮助？

如果遇到问题，请：

1. 检查本文档的常见问题部分
2. 联系客服支持
3. 访问帮助中心

---

**注意**：本文档基于 FOSSBilling 系统编写，不同版本的界面可能略有差异。
