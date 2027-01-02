# 像素角色

[English](SKILL.md) | **中文**

一个角色由四样东西组成：一张定稿图、一张写明「哪个像素属于哪个部件」的表、几张动作图、一张动作表。Gemini 负责画，这里的脚本负责拆、还原、拼、检查。
用这套方法做出来的是**莉莉（像素）**（57 像素高）和**莉莉（hd-2d）**（112 像素高），各 9 套动作。两人的全部数据在
[references/spec_CN.md](references/spec_CN.md)，做下一个角色时拿来对照。

## 思路

- **好不好看由图决定，不由代码决定。** 没有画稿、直接用代码拼形状或一格格摆像素，出来都僵。先拿到一张好看、格式对的图，再一个像素不差地还原。
- **Gemini 只画关键姿势，不画整段动画。** 它每张图都会把角色改一点，连起来就发抖、左右手互换。这里始终是同一套部件在动，只挪整像素，姿势才来自图。
- **先定样子，再做动作。** 动作占了大部分工作量，站姿没确认之前不要开始。

## 两次确认

1. **站姿**：还原好、会呼吸，放大给人看，左右两个朝向都给。确认前不做别的动作。
2. **动作**：逐帧检查过，给预览页。确认后才放进项目。

一次只做一个角色，要做好几个也一样。

## 工具

| 工具 | 用来 | 说明 |
|---|---|---|
| Gemini 网页版 | 出定稿图和动作图 | 由本人登录。设置、规格和常见问题见 [references/gemini_CN.md](references/gemini_CN.md)，提示词见 [references/prompts.md](references/prompts.md) |
| Node.js 18 以上 | 跑所有脚本 | 不用装依赖 |
| ffmpeg | JPEG 转 PNG、出 GIF 预览 | 可选 |
| 浏览器 | 看预览页 | |

图也可以来自别处，比如像素画师，只要是透明底、由大小一致的方块组成的 PNG。

脚本要用 `src/figures/` 里的引擎，所以这个文件夹要留在 Jeff FX 仓库里。想在任何项目里都能当 Claude 的 skill 用，就在仓库根目录建一个链接：
`ln -s "$PWD/skills/pixel-character" ~/.claude/skills/pixel-character`

## 步骤

`S` 代表本 skill 的 `scripts` 文件夹，`knight` 代表角色文件夹。脚本不带参数运行会打印自己的用法。

### 0. 先定下来

- **是谁，拿什么**：职业、气质、两三种主色，以及一个一眼能认出来的特征（莉莉是杖头的裂口栗子）。
- **尺寸**：没有近景需求就做 `small`，含帽子约 57 像素高，本库的特效都配这个身高。`big` 约 112 像素高，要重新画，不能放大。
- **武器在哪只手**：默认远手，不挡身体。
- **动作**：待机、行走、奔跑、跳跃、攻击、受击、倒地、胜利，会法术的加施法。图里不画特效。
- **朝向**：画的是朝右，朝左是镜像，所以武器会换手，给人看时要说明。

```bash
node S/new.mjs knight Knight --sizes small --weapon far    # 也可以 near、none；没有裙子和长外套加 --no-skirt
```

### 1. 出图

照 [references/gemini_CN.md](references/gemini_CN.md) 做：先出一张看造型，再要同一造型、固定网格的真像素图。给人看之前先对照下面的美术要求，一次只改一处。
原图都存在 `knight/gemini/`。

### 2. 缩成一格一个像素

```bash
node S/snap.mjs knight/gemini/final.png knight/small/pixels.png --raw    # 纯色底加 --key ff00ff
node S/look.mjs ruler out.png knight/small/pixels.png                    # 放大，带行列号
```

`fit` 要在 0.9 以上，低很多说明不是真像素图，要重新出。再看 `height` 是不是想要的身高。

### 3. 拆部件

写 `knight/small/parts.txt`：大块用方框，边缘用行号。格式、字母和前后顺序见 [references/parts_CN.md](references/parts_CN.md)。

```bash
node S/trace.mjs text knight/small/pixels.png             # 列出颜色，用来写第一版料子
node S/trace.mjs ramps knight:small steel=6 red=5         # 按这个档数算出准确的色阶，贴回表里
node S/trace.mjs knight:small                             # 生成 art.mjs，必须和图一个像素不差
```

填好 `role.mjs`（腰、裙摆、哪些部件会飘、手握在武器哪里），然后看效果：

```bash
node S/check.mjs knight                                   # 还没有图的动作会跳过并列出来
node S/look.mjs shadow out.png knight:small 6 idle:0      # 看剪影
node S/preview.mjs knight idle && node S/preview.mjs knight page
```

**第一次确认：** 给人看 `idle_small.png` 和 `preview.html`，等回复。

### 4. 出动作图

每个尺寸 9 张图，够做全部 9 套动作：手臂两张，挥击、跳跃、倒地、走路、奔跑、跑步摆臂各一张，单腿一张。每张画什么见
[references/gemini_CN.md](references/gemini_CN.md)。用之前每张都看一遍：人有没有变矮，手有没有换边，两条腿是不是真的在交替。

### 5. 把动作图拆成图层

```bash
node S/pose.mjs draft knight:small body gemini/small_strike.png 16 2 2 windup,lift,stride,hit
node S/pose.mjs show  knight:small small_strike out.png
node S/pose.mjs build knight:small
```

`draft` 把每一格和站姿对齐，猜哪里是袖子、拳头、裙子和腿；`show` 给图层上色，猜错的地方改表；最后 `build`。眨眼只在 `eyes.txt` 里写一次。
格式见 [references/actions_CN.md](references/actions_CN.md)。

### 6. 写动作

`actions.mjs` 里已经有 8 套动作的节奏。要改的是武器角度、握的位置、身体沉多深；走路和跑步的脚要一帧帧量。施法和量好的步子可以看
`src/figures/lili_actions.js`。

### 7. 先检查，再看

```bash
node S/check.mjs knight --steps                           # ✗ 都要改，? 都要看一眼
node S/look.mjs frames out.png knight:small 4 walk run
node S/preview.mjs knight page && node S/preview.mjs knight gif
```

脚本能查出图层顺序错、手里没握住、出画或陷进地面、循环接不上、脚打滑和闪烁。下面这些要放大、一帧帧用眼睛看：

- **腿要连着身体。** 裙子挡住大腿、只露一只靴子，看上去腿就飞了。
- **手臂要前后都摆**，和同侧的腿方向相反。
- **两腿之间不能穿东西。** 裙子垂下的前片要单独一层，放在腿后面。
- **武器别伸太远。** 手臂伸直时握的位置和待机一样，只有向下劈才往后握。
- **要眨眼**：待机时眨，大多数动作里也眨一次。

**第二次确认：** 给人看 `preview.html`，说明有哪些动作、朝左是镜像、图里没有特效。

### 8. 用起来

放进 Jeff FX 见 [references/library_CN.md](references/library_CN.md)。提交、推送、发布前先问。用在别的项目：从展示页导出，或者用 `scripts/lib.mjs` 里的
`frame()` 逐帧取图。

## 美术要求

- **约 3 头身**，比例利落：头大、身体瘦、四肢修长。
- **站直。** 头在脊柱正上方，看得见脖子，不驼背。
- **有棱角，不要一团圆。** 头发、帽子、盔甲、衣摆都收成尖角和折线。
- **剪影认得出。** 全涂黑也知道是谁。
- **颜色沉稳**：每种料子 3 到 5 档明暗，描边用料子自己的深色，光从右上方来。
- **成年人就要像成年人**，身形自然，穿着完整合身时也看得出来。往前伸的手臂不要挡住胸和腰的轮廓。
- **脸要简单。** 这个尺寸两只眼睛就够，有眼睛就要眨。
- **不闪。** 只挪整像素，不旋转、不缩放，会动的地方不用抖动。

参考图只取对方要的那一项，比如比例。不要照抄别人角色的造型、配色和姿势，也不要把别人的作品上传给生成图片的工具。

## 角色文件夹

```
knight/
  role.mjs        设置：画布、原点、哪些部件会飘、腰和裙摆、武器
  actions.mjs     动作，一帧一个姿势
  gemini/         原图
  small/
    pixels.png    定稿图，一格一个像素
    parts.txt     哪个像素是哪个部件      → art.mjs    （trace.mjs 生成）
    poses/*.txt   每张动作图的图层        → moves.mjs  （pose.mjs build 生成）
    eyes.txt      眨眼
```

`art.mjs` 和 `moves.mjs` 是生成的，要改就改表。这个文件夹是制作材料，不进仓库，仓库只收最后的数据。

## 哪些验证过

莉莉的两个尺寸走完了全部步骤。一个带头盔、披风、锤子、没有裙子的骑士做到了站姿。武器在近手、完全没有武器，是用改过的莉莉试的。
没试过两手两脚以外的造型，那要先给引擎加功能。
