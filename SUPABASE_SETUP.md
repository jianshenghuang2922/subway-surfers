# 接后端：5 分钟把存档搬到云端

游戏本身不依赖服务器，双击 `index.html` 就能玩。
但**只靠浏览器 localStorage，换设备/清缓存进度就没了**，所以留了一层云同步接口 —— 用 [Supabase](https://supabase.com)（免费额度足够个人玩）。

没配置的时候游戏照常跑，只是数据只存本机。

---

## 一、建项目

1. 打开 https://supabase.com ，用 GitHub 或邮箱注册
2. **New project** → 填名字、选个离你近的区域（Northeast Asia 新加坡最快）、设个数据库密码
3. 等 1~2 分钟初始化完成

## 二、建表和函数（复制粘贴一次就行）

左侧 **SQL Editor** → **New query** → 粘贴下面整段 → **Run**：

```sql
-- 玩家表：账号名做主键，只存密码哈希，不存明文
create table if not exists public.players (
  name       text primary key,
  pass_hash  text not null,
  save       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 表对匿名用户完全关闭：谁也读不到别人的存档和哈希
alter table public.players enable row level security;
revoke all on public.players from anon, authenticated;

-- 注册
create or replace function public.p_register(p_name text, p_hash text, p_save jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare v_name text := lower(trim(p_name));
begin
  if length(v_name) < 2 or length(v_name) > 16 then
    return json_build_object('ok', false, 'err', 'bad_input');
  end if;
  if exists (select 1 from players where name = v_name) then
    return json_build_object('ok', false, 'err', 'name_taken');
  end if;
  insert into players(name, pass_hash, save)
  values (v_name, p_hash, coalesce(p_save, '{}'::jsonb));
  return json_build_object('ok', true);
end $$;

-- 登录：校验哈希，成功带回存档
create or replace function public.p_login(p_name text, p_hash text)
returns json language plpgsql security definer set search_path = public as $$
declare r players;
begin
  select * into r from players where name = lower(trim(p_name));
  if not found then
    return json_build_object('ok', false, 'err', 'no_user');
  end if;
  if r.pass_hash <> p_hash then
    return json_build_object('ok', false, 'err', 'bad_pass');
  end if;
  return json_build_object('ok', true, 'save', r.save);
end $$;

-- 上传存档
create or replace function public.p_save(p_name text, p_hash text, p_save jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare r players;
begin
  select * into r from players where name = lower(trim(p_name));
  if not found then
    return json_build_object('ok', false, 'err', 'no_user');
  end if;
  if r.pass_hash <> p_hash then
    return json_build_object('ok', false, 'err', 'bad_pass');
  end if;
  update players set save = coalesce(p_save, '{}'::jsonb), updated_at = now()
  where name = r.name;
  return json_build_object('ok', true);
end $$;

grant execute on function
  public.p_register(text, text, jsonb),
  public.p_login(text, text),
  public.p_save(text, text, jsonb)
to anon;
```

跑完在 **Table Editor** 里能看到 `players` 表，空表就对了。

## 三、把地址和 key 填进 `cloud.js`

**Project Settings → API**（新版叫 **Project Settings → API Keys**）：

- `Project URL` → 填 `SUPA_URL`
- `anon` / `public` key → 填 `SUPA_KEY`

```js
// cloud.js 开头
var SUPA_URL = 'https://abcdefghijklm.supabase.co';
var SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....';
```

保存，刷新页面。主菜单点开账户面板，底部状态条会从
「云同步未开启」变成「云同步已就绪」。

## 四、验证

1. 注册一个账号 → 玩一局赚点金币 → 状态条显示「已同步到云端」
2. 开一个**无痕窗口**（干净的 localStorage）→ 用同一个账号登录 → 金币和角色都在
3. 在 Supabase **Table Editor → players** 里能看到那一行，`save` 字段是 jsonb

---

## 这套方案的安全边界（别拿它当银行用）

| 项 | 现状 |
|---|---|
| 密码明文 | 不上传。上传的是客户端加盐 500 轮混合后的哈希 |
| 别人能否读到玩家数据 | 不能。`players` 表对 anon 撤销了全部权限，只能走三个函数 |
| 能否伪造别人身份 | **能**。拿到哈希就能调 `p_save`，没有 token/会话。游戏数据不值得做完整鉴权，但别在这存任何重要的东西 |
| 忘记密码 | 找不回。没有邮箱验证，管理员只能在 Supabase 里手动删行重建 |
| 作弊 | 改前端就能刷金币。这是客户端游戏的通病，真要防得把结算搬到服务端 |

要更硬的方案就上 Supabase Auth（邮箱验证码 / OAuth）+ RLS 行级策略，把 `save` 绑到 `auth.uid()`。那套东西的配置成本比这个高一个量级，个人练手项目没必要。
