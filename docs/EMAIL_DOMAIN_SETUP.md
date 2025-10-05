# 使用 chat2note.com 域名发送邮件配置指南

## 📧 推荐方案对比

| 方案                         | 优点                       | 缺点                 | 月费用        | 推荐度     |
| ---------------------------- | -------------------------- | -------------------- | ------------- | ---------- |
| **Resend**                   | 免费额度高、易配置、现代化 | 需要验证域名         | 免费 (3k/月)  | ⭐⭐⭐⭐⭐ |
| **Cloudflare Email Workers** | 完全在CF生态、无限额       | 需要写代码、配置复杂 | $5/月         | ⭐⭐⭐⭐   |
| **SendGrid**                 | 稳定、老牌                 | 免费额度少、界面复杂 | 免费 (100/天) | ⭐⭐⭐     |
| **Mailgun**                  | 专业、可靠                 | 验证流程繁琐         | 免费 (1k/月)  | ⭐⭐⭐     |

## 🎯 方案一：Resend（最推荐）

### 为什么选择 Resend？

- ✅ 每月免费 3,000 封邮件
- ✅ 配置简单，10分钟搞定
- ✅ 现代化 API，邮件到达率高
- ✅ 无需信用卡即可使用免费额度

### 配置步骤

#### 1. 注册 Resend

访问：https://resend.com

- 使用 GitHub/Google 账号注册
- 或使用邮箱注册

#### 2. 添加域名

登录后：

1. 点击左侧 **"Domains"**
2. 点击 **"Add Domain"**
3. 输入：`chat2note.com`
4. 点击 **"Add"**

#### 3. 配置 DNS 记录

Resend 会显示需要添加的 DNS 记录，去 Cloudflare 添加：

##### 在 Cloudflare Dashboard：

1. 登录 https://dash.cloudflare.com
2. 选择域名 `chat2note.com`
3. 点击 **DNS** → **Records**
4. 添加以下记录：

**SPF 记录（TXT）：**

```
Type: TXT
Name: @
Content: v=spf1 include:spf.resend.com ~all
TTL: Auto
Proxy: DNS only (灰色云)
```

**DKIM 记录（TXT）：**

```
Type: TXT
Name: resend._domainkey
Content: [Resend提供的DKIM值]
TTL: Auto
Proxy: DNS only (灰色云)
```

**DMARC 记录（TXT）：**

```
Type: TXT
Name: _dmarc
Content: v=DMARC1; p=none; rua=mailto:dmarc@chat2note.com
TTL: Auto
Proxy: DNS only (灰色云)
```

**MX 记录（可选，如果要接收邮件）：**

```
Type: MX
Name: @
Mail server: feedback-smtp.resend.com
Priority: 10
TTL: Auto
Proxy: DNS only (灰色云)
```

#### 4. 验证域名

返回 Resend Dashboard：

1. 等待 DNS 传播（通常5-10分钟）
2. 点击 **"Verify DNS Records"**
3. 看到绿色勾号表示验证成功

#### 5. 获取 API Key

1. 点击左侧 **"API Keys"**
2. 点击 **"Create API Key"**
3. 命名：`FOSSBilling Production`
4. 权限选择：**Sending access**
5. 复制生成的 API Key（以 `re_` 开头）

#### 6. 配置 FOSSBilling

登录 FOSSBilling 后台：

**方法A：使用 SMTP（推荐）**

```
路径：Admin → System → Email → Settings

Mail Transport: SMTP
SMTP Hostname: smtp.resend.com
SMTP Port: 587
SMTP Security: TLS
SMTP Username: resend
SMTP Password: [粘贴你的API Key]
From Name: Chat2Note
From Email: noreply@chat2note.com
```

**方法B：使用 API**

```
路径：Admin → System → Email → Settings

Mail Transport: Custom
DSN: resend+api://[your-api-key]@default
From Name: Chat2Note
From Email: noreply@chat2note.com
```

#### 7. 测试发送

在 FOSSBilling Email Settings 页面：

- 点击 **"Send Test Email"**
- 输入你的邮箱
- 检查是否收到邮件
- 查看邮件是否进入垃圾箱（正常配置不应该）

---

## 🌐 方案二：Cloudflare Email Workers

### 适合场景

- 想完全在 Cloudflare 生态内
- 需要更多自定义控制
- 预算充足（$5/月）

### 配置步骤

#### 1. 启用 Email Workers

1. 登录 Cloudflare Dashboard
2. 选择 `chat2note.com`
3. 点击 **Email** → **Email Routing**
4. 启用 Email Routing

#### 2. 配置 Email Workers

需要编写 Cloudflare Worker 代码：

```javascript
// worker.js
export default {
  async email(message, env, ctx) {
    const mailChannels = new Headers({
      'content-type': 'application/json',
    })

    const payload = {
      personalizations: [
        {
          to: [{ email: message.to }],
        },
      ],
      from: {
        email: 'noreply@chat2note.com',
        name: 'Chat2Note',
      },
      subject: message.headers.get('subject'),
      content: [
        {
          type: 'text/plain',
          value: await message.text(),
        },
      ],
    }

    await fetch('https://api.mailchannels.net/tx/v1/send', {
      method: 'POST',
      headers: mailChannels,
      body: JSON.stringify(payload),
    })
  },
}
```

#### 3. 配置 DNS

添加 SPF 记录：

```
Type: TXT
Name: @
Content: v=spf1 include:relay.mailchannels.net ~all
```

---

## 🔧 方案三：SendGrid

### 免费额度

- 每天 100 封邮件

### 配置步骤

#### 1. 注册 SendGrid

访问：https://sendgrid.com

- 注册账号
- 验证邮箱

#### 2. 创建 API Key

1. Settings → API Keys
2. Create API Key
3. 权限：Full Access
4. 复制 API Key

#### 3. 验证域名

1. Settings → Sender Authentication
2. Authenticate Your Domain
3. 选择 Cloudflare 作为 DNS 提供商
4. 添加显示的 DNS 记录到 Cloudflare

#### 4. 配置 FOSSBilling

```
Mail Transport: SMTP
SMTP Hostname: smtp.sendgrid.net
SMTP Port: 587
SMTP Security: TLS
SMTP Username: apikey
SMTP Password: [你的SendGrid API Key]
From Name: Chat2Note
From Email: noreply@chat2note.com
```

---

## ✅ 推荐配置总结

### 对于 chat2note.com

**最佳配置（使用 Resend）：**

1. **Cloudflare DNS 记录**：

   ```
   TXT @ "v=spf1 include:spf.resend.com ~all"
   TXT resend._domainkey "[DKIM值]"
   TXT _dmarc "v=DMARC1; p=none"
   ```

2. **FOSSBilling SMTP 配置**：

   ```
   服务器: smtp.resend.com
   端口: 587
   用户名: resend
   密码: [API Key]
   发件邮箱: noreply@chat2note.com
   ```

3. **测试邮件**：
   - 发送到 Gmail 测试
   - 检查是否进垃圾箱
   - 查看邮件头信息

---

## 🔍 DNS 配置检查工具

配置完成后，使用以下工具检查：

- **MXToolbox**: https://mxtoolbox.com/spf.aspx
  - 检查 SPF 记录
  - 输入：`chat2note.com`

- **DKIM Inspector**: https://dmarcian.com/dkim-inspector/
  - 检查 DKIM 配置

- **Mail Tester**: https://www.mail-tester.com/
  - 发送测试邮件到显示的地址
  - 查看评分和问题

---

## ⚠️ 注意事项

1. **DNS 传播时间**
   - DNS 记录更改后需要等待 5-30 分钟
   - 使用 `nslookup` 或在线工具检查

2. **避免进入垃圾箱**
   - 必须配置 SPF、DKIM、DMARC
   - 使用专业邮件服务
   - 不要发送垃圾内容

3. **发送限制**
   - Resend 免费版：3,000/月
   - SendGrid 免费版：100/天
   - 超出需要升级套餐

4. **域名预热**
   - 新域名发送邮件建议逐步增加发送量
   - 前几天发送少量邮件建立信誉

---

## 🎯 快速开始

**我推荐你使用 Resend，步骤如下：**

1. ✅ 注册 Resend 账号
2. ✅ 添加域名 `chat2note.com`
3. ✅ 在 Cloudflare 添加 3 条 DNS 记录
4. ✅ 等待 10 分钟让 DNS 生效
5. ✅ 在 Resend 验证域名
6. ✅ 创建 API Key
7. ✅ 在 FOSSBilling 配置 SMTP
8. ✅ 发送测试邮件

整个过程大约 15-20 分钟！

---

## 📧 使用 Gmail 可以吗？

### 可以！但有两种方式：

#### ✅ 方案一：Google Workspace（推荐）

**费用：** $6/用户/月
**发件地址：** `noreply@chat2note.com` ← 使用你的域名！

**优点：**

- ✅ 专业企业邮箱
- ✅ 发件人显示为 `chat2note.com`
- ✅ 高到达率，不易进垃圾箱
- ✅ 可以接收和发送邮件
- ✅ 每天可发 2,000 封邮件

**配置步骤：**

1. **注册 Google Workspace**
   - 访问：https://workspace.google.com
   - 选择 Business Starter 套餐
   - 添加域名 `chat2note.com`

2. **在 Cloudflare 添加 MX 记录**

   ```
   类型: MX, 邮件服务器: ASPMX.L.GOOGLE.COM, 优先级: 1
   类型: MX, 邮件服务器: ALT1.ASPMX.L.GOOGLE.COM, 优先级: 5
   类型: MX, 邮件服务器: ALT2.ASPMX.L.GOOGLE.COM, 优先级: 5
   ```

3. **创建邮箱账号**
   - 用户名：`noreply@chat2note.com`
   - 设置密码

4. **生成应用专用密码**
   - 启用两步验证
   - 生成应用专用密码（16位）

5. **配置 FOSSBilling**
   ```
   SMTP 服务器: smtp.gmail.com
   端口: 587
   用户名: noreply@chat2note.com
   密码: [应用专用密码]
   发件邮箱: noreply@chat2note.com
   ```

---

#### ❌ 方案二：个人 Gmail（不推荐）

**费用：** 免费
**发件地址：** `yourname@gmail.com` ← 仍然是 Gmail 地址！

**缺点：**

- ❌ **无法使用你的域名** `chat2note.com`
- ❌ 发件人显示为个人 Gmail 地址
- ❌ 不专业
- ❌ 容易被标记为垃圾邮件
- ❌ 每天只能发 500 封

**结论：** 不推荐用于正式项目！

---

## 💰 费用对比总结

| 方案                 | 月费用 | 发件地址                | 免费额度   | 推荐度     |
| -------------------- | ------ | ----------------------- | ---------- | ---------- |
| **Resend**           | $0     | `noreply@chat2note.com` | 3,000封/月 | ⭐⭐⭐⭐⭐ |
| **Google Workspace** | $6     | `noreply@chat2note.com` | 2,000封/天 | ⭐⭐⭐⭐   |
| **SendGrid**         | $0     | `noreply@chat2note.com` | 100封/天   | ⭐⭐⭐     |
| **个人 Gmail**       | $0     | ❌ `yourname@gmail.com` | 500封/天   | ❌         |

---

## 🎯 我的建议

### 如果你想免费且专业 → 用 **Resend**

- ✅ 完全免费（3,000封/月）
- ✅ 使用 `chat2note.com` 域名
- ✅ 配置简单（15分钟）
- ✅ 不需要接收邮件

### 如果需要完整邮箱服务 → 用 **Google Workspace**

- ✅ 可以接收和发送
- ✅ 专业企业邮箱
- ✅ Google 品牌信誉
- ❌ 需要 $6/月

### ❌ 不要用个人 Gmail

- 发件人不是你的域名
- 看起来不专业
- 用户可能不信任
