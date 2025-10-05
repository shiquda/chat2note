# FOSSBilling 邮件配置指南

## 概述

FOSSBilling 的邮件验证功能由后端系统处理，扩展只负责调用 API。

## 在 FOSSBilling 后端配置邮件

### 1. 登录 FOSSBilling 管理后台

访问你的 FOSSBilling 管理面板：

```
https://c2n.shiquda.link/admin
```

### 2. 进入邮件设置

导航到：**System → Email → Settings**

### 3. 选择邮件传输方式

FOSSBilling 支持以下邮件传输方式：

#### 选项 A: SMTP（推荐）

**配置项：**

- **SMTP Hostname**: 你的 SMTP 服务器地址
  - 例如：`smtp.gmail.com`、`smtp.qq.com`、`smtp.163.com`
- **SMTP Port**: SMTP 端口
  - TLS: `587`
  - SSL: `465`
- **SMTP Username**: 发送邮箱账号
  - 例如：`noreply@yourdomain.com`
- **SMTP Password**: SMTP 密码或授权码

**常见 SMTP 服务商配置：**

| 服务商     | SMTP地址           | 端口    | 说明                       |
| ---------- | ------------------ | ------- | -------------------------- |
| Gmail      | smtp.gmail.com     | 587/465 | 需要应用专用密码           |
| QQ邮箱     | smtp.qq.com        | 587/465 | 需要开启 SMTP 并获取授权码 |
| 163邮箱    | smtp.163.com       | 465     | 需要开启 SMTP 服务         |
| Outlook    | smtp.office365.com | 587     | 需要启用 SMTP 认证         |
| 腾讯企业邮 | smtp.exmail.qq.com | 465     | 企业邮箱                   |

#### 选项 B: SendGrid

使用 SendGrid API Key 配置

#### 选项 C: SendMail

使用系统的 sendmail（需要服务器已安装 sendmail）

#### 选项 D: 自定义 DSN

提供自定义的邮件服务 DSN

### 4. 配置发件人信息

设置发件人名称和邮箱：

- **From Name**: `Chat2Note`
- **From Email**: `noreply@yourdomain.com`

### 5. 测试邮件配置

在 FOSSBilling 后台发送测试邮件，确保配置正确。

## 邮件验证流程

### 用户注册流程

1. 用户在你的网站注册账号
2. FOSSBilling 自动发送验证邮件
3. 用户点击邮件中的验证链接
4. 账号激活完成
5. 用户可以在 Chat2Note 扩展中登录

### 扩展端行为

扩展不需要处理邮件发送，只需要：

- 提供登录界面
- 调用 FOSSBilling API 验证用户身份
- 检查用户会员状态

## 常见问题

### 1. 如何获取 QQ 邮箱授权码？

1. 登录 QQ 邮箱网页版
2. 设置 → 账户 → POP3/IMAP/SMTP 服务
3. 开启 SMTP 服务
4. 生成授权码（不是邮箱密码！）

### 2. Gmail 如何配置？

1. 开启两步验证
2. 生成应用专用密码
3. 使用应用专用密码作为 SMTP 密码

### 3. 邮件发送失败怎么办？

检查：

- SMTP 服务器地址和端口是否正确
- 用户名和密码是否正确
- 服务器防火墙是否允许对应端口
- PHP `proc_open` 函数是否启用（SendMail 模式）

## 推荐配置示例

### 使用腾讯企业邮（推荐）

```
传输方式: SMTP
SMTP 主机: smtp.exmail.qq.com
SMTP 端口: 465
SMTP 用户名: noreply@yourdomain.com
SMTP 密码: [你的邮箱密码]
发件人名称: Chat2Note
发件人邮箱: noreply@yourdomain.com
```

### 使用 Gmail

```
传输方式: SMTP
SMTP 主机: smtp.gmail.com
SMTP 端口: 587
SMTP 用户名: your-email@gmail.com
SMTP 密码: [应用专用密码]
发件人名称: Chat2Note
发件人邮箱: your-email@gmail.com
```

## 验证邮件模板自定义

在 FOSSBilling 后台：**System → Email → Email Templates**

可以自定义各种邮件模板，包括：

- 注册验证邮件
- 密码重置邮件
- 订单确认邮件
- 会员到期提醒

## 总结

✅ **扩展端**：只负责调用登录 API，不处理邮件
✅ **后端（FOSSBilling）**：负责发送所有邮件
✅ **配置位置**：FOSSBilling 管理后台 → System → Email → Settings

配置完成后，用户注册、验证、登录流程都会自动运行！
