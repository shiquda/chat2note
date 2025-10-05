# FOSSBilling 邮件配置详细步骤

## 📍 具体配置位置

### 第一步：登录管理后台

访问 FOSSBilling 管理员登录页面：

```
https://c2n.shiquda.link/admin
```

使用管理员账号登录。

---

### 第二步：导航到邮件设置页面

登录后，按以下路径点击：

```
顶部导航栏 → System (系统)
    → 左侧菜单 → Email (邮件模块)
        → 点击 "Settings" (设置)
```

**完整路径：**

```
Admin Panel → System → Email → Settings
```

或者直接访问 URL：

```
https://c2n.shiquda.link/admin/extension/settings/email
```

---

### 第三步：配置邮件传输方式

在 Email Settings 页面，你会看到以下配置项：

#### 1. **Mail Transport (邮件传输方式)**

下拉菜单中选择：

- **SMTP** ← 选择这个（推荐）
- SendMail
- SendGrid
- Custom

#### 2. **SMTP 配置字段**（选择 SMTP 后显示）

填写以下信息：

| 字段名            | 填写内容        | 示例                     |
| ----------------- | --------------- | ------------------------ |
| **SMTP Hostname** | SMTP 服务器地址 | `smtp.exmail.qq.com`     |
| **SMTP Port**     | 端口号          | `465` 或 `587`           |
| **SMTP Security** | 加密方式        | SSL 或 TLS               |
| **SMTP Username** | 发件邮箱        | `noreply@yourdomain.com` |
| **SMTP Password** | 邮箱密码/授权码 | `your-password`          |

#### 3. **发件人信息**

| 字段名         | 填写内容   | 示例                     |
| -------------- | ---------- | ------------------------ |
| **From Name**  | 发件人名称 | `Chat2Note`              |
| **From Email** | 发件邮箱   | `noreply@yourdomain.com` |

---

### 第四步：保存并测试

1. 点击页面底部的 **"Save"** (保存) 按钮

2. 测试邮件配置：
   - 在同一页面找到 **"Send Test Email"** 按钮
   - 输入测试收件邮箱
   - 点击发送
   - 检查邮箱是否收到测试邮件

---

## 🎯 快速配置示例

### 使用 QQ 企业邮箱

```yaml
Mail Transport: SMTP
SMTP Hostname: smtp.exmail.qq.com
SMTP Port: 465
SMTP Security: SSL
SMTP Username: noreply@yourdomain.com
SMTP Password: [你的邮箱密码]
From Name: Chat2Note
From Email: noreply@yourdomain.com
```

### 使用 Gmail

```yaml
Mail Transport: SMTP
SMTP Hostname: smtp.gmail.com
SMTP Port: 587
SMTP Security: TLS
SMTP Username: your-email@gmail.com
SMTP Password: [应用专用密码]
From Name: Chat2Note
From Email: your-email@gmail.com
```

### 使用 163 邮箱

```yaml
Mail Transport: SMTP
SMTP Hostname: smtp.163.com
SMTP Port: 465
SMTP Security: SSL
SMTP Username: your-email@163.com
SMTP Password: [SMTP授权码]
From Name: Chat2Note
From Email: your-email@163.com
```

---

## 🔍 如果找不到 Email 模块？

### 检查模块是否安装

1. 前往：**Admin Panel → System → Extensions**
2. 找到 **Email** 模块
3. 确保状态是 **"Active"** (已激活)
4. 如果未激活，点击 **"Activate"** 按钮

---

## 📧 邮件模板配置（可选）

如果需要自定义验证邮件内容：

### 位置：

```
Admin Panel → System → Email → Email Templates
```

### 可自定义的模板：

- `mod_client_signup_email` - 注册验证邮件
- `mod_client_password_reset` - 密码重置邮件
- `mod_client_order_created` - 订单创建通知

---

## ⚠️ 常见问题

### 1. "SMTP Authentication Failed"

**原因：** 用户名或密码错误

**解决：**

- 确认邮箱地址正确
- 使用 **SMTP 授权码**而不是邮箱登录密码
- QQ/163 邮箱需要在邮箱设置中生成授权码

### 2. "Connection timed out"

**原因：** 服务器防火墙阻止了端口

**解决：**

- 确保服务器允许出站连接到端口 465/587
- 联系服务器管理员开放相应端口

### 3. 配置保存后找不到设置页面

**解决：**

- 清除浏览器缓存
- 直接访问：`https://c2n.shiquda.link/admin/extension/settings/email`

---

## ✅ 配置完成检查清单

- [ ] SMTP 信息已填写
- [ ] 发件人信息已配置
- [ ] 点击保存按钮
- [ ] 发送测试邮件成功
- [ ] 收到测试邮件
- [ ] 邮件内容显示正常

配置完成后，FOSSBilling 就能自动发送注册验证、密码重置等邮件了！
