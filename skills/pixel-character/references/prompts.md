# Wording of the requests · 提示词

The Chinese texts are the ones Lili was made with. The English ones are translations. Replace 【...】 and keep the rest.
中文是做莉莉时实际用的原文，英文是译文。把【】里换成自己的角色，其余照抄。

## The standing figure · 定稿图

### 1. Judge the design first, on magenta · 先看造型，品红底

> 请生成一张游戏角色像素图（pixel art sprite），正方形画面。【画法】正宗的手工像素画，水准像顶级独立像素游戏的主角精灵图；整个人大约 64 个像素高，用最近邻方式放大，每个像素都是大小一致、边缘锐利的正方形色块，全部对齐同一个网格；没有抗锯齿、没有模糊、没有渐变、没有半个像素。Q 版比例，约 3 头身，头大、身体利落、四肢修长，轮廓有棱角和尖角，剪影一眼能认出。总共不超过 32 种颜色，每种材质 3 到 4 档明暗，深色描边，光从右上方来，颜色沉稳高级。【姿势】四分之三侧面朝右，挺直站立的待机姿势，全身入画，双脚踩在同一条水平线上，武器完整不出画，四周留空。【背景】一整块纯品红色 #FF00FF，没有地面、没有影子、没有文字、没有边框，画面里只有这一个角色，角色身上不要出现品红色。【角色】**【职业，长相，发型，眼睛；衣服分几件，各是什么颜色和滚边；武器的样子，哪里发光】**。服装完整、合身。

> A game character as pixel art (a sprite), square picture. Style: genuine hand-placed pixel art of the quality of a hero sprite in a top indie game. The figure is about 64 pixels tall, enlarged with nearest neighbour; every pixel is a sharp square of the same size on one grid. No anti-aliasing, blur, gradients or half pixels. About three heads tall, large head, slim body, long limbs, angular outline with points, a silhouette that is recognized at once. At most 32 colors, 3 to 4 tones per material, dark outline, light from the upper right, calm, refined colors. Pose: three-quarter view facing right, standing upright and idle, the whole figure in the picture, both feet on one line, the weapon complete, space all around. Background: solid magenta #FF00FF, no ground, shadow, text or frame, only this one character, no magenta on it. Character: **【job, looks, hair, eyes; each piece of clothing with its color and trim; the weapon and what glows on it】**. The clothes are complete and fit well.

Describe shapes and colors the way you would for a tailor. For Lili it read: a beautiful, confident, elegant adult woman of 27 or 28, a mage; a chestnut
brown, folded, pointed hat; flaxen hair down to the waist, lifted a little by the wind; green eyes; a dark green fitted robe with gold trim, wide
pointed ivory sleeves, a leather girdle, a slanted skirt shorter in front, long boots; a wooden staff whose head is a split, spiny chestnut shell with a kernel
that glows golden.

描述要像给裁缝的说明，写清形状和颜色。莉莉写的是：女法师，一位漂亮、自信、气质优雅的成年女性，二十七八岁；栗棕色折角尖顶魔法帽，亚麻金色及腰长发微微飘起，绿色眼睛；墨绿色收腰法袍配金色滚边，象牙白尖角大袖，皮束腰，前短后长的斜裙摆，长靴；手持一根木法杖，杖头是裂开的带刺栗子壳，里面的栗仁发出金色暖光。

### 2. The big size, transparent · 透明底大号

> 造型完全正确。请重新输出透明背景的真像素图：用刚才那张原封不动的大像素块画法、造型、配色和姿势，输出 2048×2048 的大图，PNG 格式，背景完全透明（alpha 为 0）。画面由整齐的正方形色块拼成，每个色块正好 16×16 个图像像素，色块内部是同一种纯色，色块之间边缘锐利，没有抗锯齿、没有渐变、没有模糊、没有半透明，**【会发光的地方】**周围不要光晕。

> The design is exactly right. Now output it as true pixel art with a transparent background: the same blocky style, design, colors and pose, 2048×2048, PNG, background fully transparent (alpha 0). The picture consists of regular square blocks, each exactly 16×16 image pixels, one solid color per block, sharp edges between blocks, no anti-aliasing, gradients, blur or half-transparent pixels, and no halo around **【what glows】**.

### 3. The small size, transparent · 透明底小号

> 这张完全正确。再用同样的画法画一个更小的版本：同一个**【角色】**，同样的造型、配色和姿势，但是像素更大、更概括，整个人从脚底到头顶只有 60 个像素高。输出 2048×2048 的大图，PNG 格式，背景完全透明（alpha 为 0）。画布是 64×64 的像素网格，每个像素是正好 32×32 个图像像素的正方形色块，全部对齐网格，色块内部是同一种纯色，边缘锐利，没有抗锯齿、没有渐变、没有半透明、没有光晕。像一位像素画师在 64×64 的画布上重新精心摆放每一个像素，脸、眼睛和身材曲线要保持漂亮清楚。

> Exactly right. Now draw a smaller version in the same style: the same **【character】**, design, colors and pose, but with larger pixels and simplified, only 60 pixels from soles to top. 2048×2048, PNG, background fully transparent (alpha 0). The canvas is a 64×64 grid, every pixel a square block of exactly 32×32 image pixels on that grid, one solid color per block, sharp edges, no anti-aliasing, gradients, half-transparency or glow. Like a pixel artist placing every pixel again with care on a 64×64 canvas; face, eyes and figure stay clear and attractive.

## Pose sheets · 动作图

Every sheet starts with the format. Numbers for the small size; for the big one: 256×256 grid, 128×128 per figure, blocks of 8×8.
每张都先写规格。下面是小号的数字；大号换成 256×256 网格、每人 128×128、色块 8×8。

> 2048×2048 的 PNG，2 列 2 行，整张图是 128×128 的像素网格，每个人物占 64×64 一格，人物从脚底到头顶正好 **【定稿的高度】** 个像素高，脚底贴着各自格子的底部、左右居中，每个色块正好 16×16 个图像像素，纯色、边缘锐利、严格对齐，背景完全透明（alpha 为 0），没有抗锯齿、渐变、半透明、文字和分隔线，没有特效。不画**【武器】**：画面右侧那只手握成拳头，像握着一根看不见的杆子。画面左侧的手臂在身体前面一层，颜色亮；画面右侧的手臂从胸口右边缘后面伸出来，在身体后面一层，颜色暗一档。

> A 2048×2048 PNG with 2 columns and 2 rows. The whole picture is a 128×128 pixel grid, each figure takes 64×64 of it and is exactly **【height of the approved figure】** pixels from soles to top, soles on the bottom edge of its cell, centered. Every block is exactly 16×16 image pixels, one solid color, sharp, strictly on the grid. Background fully transparent (alpha 0). No anti-aliasing, gradients, half-transparency, text, dividing lines or effects. Don't draw the **【weapon】**: the hand on the right of the picture is a fist, as if around an invisible rod. The arm on the left of the picture is in front of the body, in its bright color; the arm on the right comes out from behind the right edge of the chest, one layer behind the body, one tone darker.

Later sheets may just say: the same format, the same rules for the arms, again without the weapon.
后面几张可以只写「同样的规格、同样的手臂前后规则、同样不画武器」。

### Arms 1 · 手臂 1

> 这一张是「站姿手势表」第一张：4 格里除了手臂以外都和定稿站姿完全一样、位置一样。第 1 格：左侧手臂自然向前摆，手停在裙子前面；右侧手臂弯肘，拳头在腰的右前方。第 2 格：左侧手臂向左后方摆开 45 度；右侧手臂向右水平伸直，握拳。第 3 格：左侧手臂向左边几乎水平地张开；右侧手臂向右上方 45 度伸直，握拳。第 4 格：左侧手臂弯肘，手掌在胸前张开；右侧手臂竖直举高，拳头和帽檐一样高。

> Gestures while standing, sheet one. In all 4 cells everything but the arms is identical to the approved figure and in the same place. Cell 1: the left arm swings forward naturally, hand in front of the skirt; the right elbow is bent, fist in front of the waist on the right. Cell 2: the left arm is swung back to the left by 45 degrees; the right arm is stretched out level to the right, a fist. Cell 3: the left arm is spread almost level to the left; the right arm is stretched up to the right at 45 degrees, a fist. Cell 4: the left elbow is bent, palm open in front of the chest; the right arm is raised straight up, fist as high as the brim of the hat.

### Arms 2 · 手臂 2

> 第 1 格：左侧手臂向左上方举高、握拳，拳头高过头顶；右侧手臂向右下方 45 度伸直，握拳。第 2 格：左侧手臂弯肘，手停在胸前；右侧手臂弯肘，拳头在肩膀右侧。第 3 格：左侧手臂弯肘叉腰；右侧手臂向右前方伸直并略微向上 20 度，握拳。第 4 格：左侧手臂向后摆 25 度，像走路时摆到身后；右侧手臂贴着身体右侧自然垂下，握拳。

> Cell 1: the left arm is raised to the upper left, a fist above the head; the right arm is stretched down to the right at 45 degrees, a fist. Cell 2: the left elbow is bent, hand in front of the chest; the right elbow is bent, fist to the right of the shoulder. Cell 3: the left hand is on the hip; the right arm is stretched forward to the right, 20 degrees upwards, a fist. Cell 4: the left arm is swung back 25 degrees as in walking; the right arm hangs down along the right side of the body, a fist.

### Strike · 挥击

> 这一张画「向前挥击」的 4 个全身姿势。靠近观众的腿画在前面、颜色亮，另一条腿画在后面、颜色暗一档。第 1 格：双膝弯曲下沉蓄力，左侧手臂向后抬起一点，右侧手臂弯肘握拳收在腰前。第 2 格：重心向后，上身微微后仰，右侧手臂高高举过头顶握拳，左侧手臂向左张开平衡。第 3 格：向右大步迈出，远处那条腿伸向右前方、脚尖翘起，近处那条腿在左后方蹬地，右侧手臂向右上方伸直握拳，头发向左飘。第 4 格：大弓步，远处那条腿在右边弯膝踩实，近处那条腿在左边向后蹬直，上身明显前倾，右侧手臂向右下方伸直握拳，左侧手臂向左后方甩开，头发和衣摆向左飘。

> Four whole-body poses of a strike forward. The leg nearer to the viewer is in front and bright, the other behind it and one tone darker. Cell 1: knees bent, winding up, the left arm raised back a little, the right elbow bent, fist in front of the waist. Cell 2: weight back, leaning back slightly, the right arm high above the head, a fist, the left arm spread to the left for balance. Cell 3: a big step to the right, the far leg stretched out to the front right, toes up, the near leg pushing off at the back left, the right arm stretched to the upper right, a fist, hair flying left. Cell 4: a deep lunge, the far leg bent and planted on the right, the near leg stretched back on the left, the body leaning forward clearly, the right arm stretched down to the right, a fist, the left arm flung back to the left, hair and hem flying left.

### Jump · 跳跃

> 这一张画「原地跳跃」的 4 个全身姿势，每格人物都放在格子底部，右侧手臂始终握拳。第 1 格：深蹲蓄力，双膝弯得很低，两脚踩实，左侧手臂向左后方摆。第 2 格：向上跃起，身体舒展，双腿向下伸直、脚尖朝下，左侧手臂向左下张开，右侧手臂弯肘，头发和衣摆被气流压向下方。第 3 格：跳到最高点，双膝微微收起，近处的腿弯得多一点，左侧手臂向左张开，头发和衣摆向上飘起。第 4 格：下落，双腿向下伸准备落地，两臂微微抬起，头发和衣摆明显向上飘。裙子始终盖住大腿根。

> Four whole-body poses of a jump on the spot, each figure at the bottom of its cell, the right hand always a fist. Cell 1: a deep crouch, both feet planted, the left arm swung back to the left. Cell 2: rising, body stretched, legs straight down, toes pointing down, the left arm spread down to the left, the right elbow bent, hair and hem pressed down by the air. Cell 3: the highest point, knees tucked up a little, the near one more, the left arm spread to the left, hair and hem floating up. Cell 4: falling, legs reaching down for the landing, both arms raised a little, hair and hem clearly flying up. The skirt always covers the upper thighs.

### Fall · 倒地

> 这一张画「失去平衡向后滑倒」的 4 个全身姿势，人物始终朝右，向画面左边倒，帽子一直戴着，每个人物都不超出自己那一格，右侧手臂始终握拳。第 1 格：上身猛地向左后仰，近处的腿向左后退一步弯膝撑住，远处的腿在右前方伸直、脚跟着地，两臂向两侧甩开，头发向右甩动，表情吃惊。第 2 格：双脚离地，整个身体向左倾斜约 50 度，头在左上、脚在右下，两臂向上张开。第 3 格：后背刚着地，身体横着，头在左、脚在右，双膝微弯，小腿还抬在空中。第 4 格：安静地平躺在地上，头在左、脚在右，闭着眼睛，近处的手臂放在身体前面的地上，身体贴着格子底部。

> Four whole-body poses of losing balance and slipping backwards. The figure faces right throughout and falls towards the left of the picture, the hat stays on, nobody leaves their cell, the right hand is always a fist. Cell 1: the upper body jerks back to the left, the near leg takes a step back and holds with a bent knee, the far leg is stretched out at the front right on its heel, both arms fly out, hair swings right, a startled face. Cell 2: both feet off the ground, the whole body tilted about 50 degrees to the left, head upper left, feet lower right, arms spread upwards. Cell 3: the back has just touched the ground, body level, head left, feet right, knees slightly bent, lower legs still in the air. Cell 4: lying quietly on the ground, head left, feet right, eyes closed, the near arm on the ground in front of the body, the body along the bottom of the cell.

### Walk, for skirt and hem · 走路，只取裙子和衣摆

> 走路循环的 4 个关键姿势。左上：靠近观众的腿向前迈、脚跟着地，远处的腿在后蹬地。右上：靠近观众的腿站直承重，远处的腿从后面提起经过。左下：远处的腿向前迈、脚跟着地，靠近观众的腿在后蹬地。右下：远处的腿站直承重，靠近观众的腿从后面提起经过。左侧手臂随步伐前后自然摆动，和靠近观众的腿方向相反。头发和衣摆随步伐飘动。

> The 4 key poses of a walk cycle. Upper left: the leg nearer to the viewer steps forward onto its heel, the far leg pushes off behind. Upper right: the near leg stands straight and carries the weight, the far leg passes from behind, lifted. Lower left: the far leg steps forward onto its heel, the near leg pushes off behind. Lower right: the far leg stands straight and carries the weight, the near leg passes, lifted. The left arm swings naturally, against the near leg. Hair and hem move with the steps.

### Run · 奔跑

> 这一张画「向右快跑」循环的 4 个全身姿势。上身始终向右前倾约 15 度，头发和衣摆向左飘，右侧手臂始终弯肘握拳收在胸前右侧。靠近观众的腿永远画在前面、颜色亮，远处的腿永远画在后面、颜色暗一档。第 1 格：近处的腿向右前方迈出、脚跟将要落地，远处的腿在左后方蹬直，左侧手臂摆到左后方。第 2 格：近处的腿在身体正下方踩地、膝盖微弯，远处的腿屈膝、小腿折在身后，左侧手臂垂在身侧。第 3 格：远处的腿向右前方迈出、脚跟将要落地，近处的腿在左后方蹬直，左侧手臂摆到前面、手在裙子前。第 4 格：远处的腿在身体正下方踩地、膝盖微弯，近处的腿屈膝、小腿折在身后，左侧手臂垂在身侧。

> Four whole-body poses of a fast run to the right. The upper body always leans forward about 15 degrees, hair and hem fly left, the right elbow stays bent, fist at the right of the chest. The near leg is always in front and bright, the far leg always behind and one tone darker. Cell 1: the near leg reaches forward to the right, heel about to land, the far leg is stretched back left, the left arm is swung back. Cell 2: the near leg is planted right under the body, knee slightly bent, the far leg folded behind, the left arm hangs at the side. Cell 3: the far leg reaches forward, heel about to land, the near leg is stretched back left, the left arm is swung forward, hand in front of the skirt. Cell 4: the far leg is planted under the body, the near leg folded behind, the left arm hangs at the side.

### Running arms · 跑步摆臂

"Swing the arm forward" changes next to nothing. Say where the fist is.
只写「往前摆」它几乎不动，要写明拳头停在哪里。

> 现在画「跑步摆臂」表：回到前面「向右快跑」图的规格，头和身体的大小、画法完全一样。四格的头、上身、裙子、两条腿和画面右侧那条手臂都和快跑图的第 2 格完全一样，只改画面左侧那条亮色手臂，它画在身体前面、手肘弯着、手握拳：第 1 格，前臂斜向右下方，拳头在腰带的左边缘。第 2 格，前臂横在腰带前面，拳头正好挡住腰带正中间。第 3 格，前臂横在腰带前面，拳头挡住腰带的右边缘。第 4 格，前臂横过胸口下方，拳头在胸口右边。

> Now a sheet of running arms in the format of the run sheet, head and body of exactly the same size and style. In all four cells the head, upper body, skirt, both legs and the arm on the right of the picture are identical to cell 2 of the run sheet. Only the bright arm on the left changes; it is in front of the body, elbow bent, a fist. Cell 1: forearm slanting down to the right, fist at the left edge of the belt. Cell 2: forearm across the belt, the fist covers the middle of the belt. Cell 3: forearm across the belt, the fist covers the right edge of the belt. Cell 4: forearm across the lower chest, fist at the right of the chest.

### Legs · 单腿相位表

Numbers for the small size, in brackets for the big one. 括号里是大号的数字。

> 接下来画一张动画用的「**【长靴】**走路和跑步相位表」，和人物完全相同的精细度：4 列 4 行共 16 格，每格 32×32（64×64）。每一格里只有一条腿、一只靴子：从裙摆下沿开始，往下是膝盖和**【靴子的样子】**，配色、粗细和人物靠近观众的那条腿完全一样，整条 24（48）像素高，脚尖朝右。不画身体、不画裙子，不画第二条腿，背景透明。每格里腿的最上端都在这一格的正中间、第 6（12）行；站在地上的脚底都在第 30（60）行。第 1 到 8 格是走路一圈：1 脚跟在右前方刚着地、腿伸直脚尖翘起；2 整只脚踩平、膝盖微弯、脚在中间偏右；3 腿竖直站立、脚在正中；4 脚在中间偏左、整只脚踩平；5 脚在左后方、只有脚尖着地蹬地；6 脚刚离地、膝盖弯、小腿向左后折；7 膝盖抬到右前方、小腿垂下、脚离地；8 腿向右前方伸出、脚跟将要落地。第 9 到 16 格是跑步一圈：9 脚跟在右前方着地、膝盖微弯；10 脚在正中、膝盖弯得明显；11 脚在中间偏左、腿伸直；12 脚在左后方很远、脚尖蹬地、腿绷直；13 小腿向左后方高高折起、脚跟抬到膝盖高度；14 膝盖在正中、小腿水平折向左边；15 大腿向右水平抬起、小腿垂下；16 腿向右前方伸出、脚离地。

> Now a sheet for animation, "walk and run phases of a **【long boot】**", exactly as fine as the character: 4 columns, 4 rows, 16 cells of 32×32 (64×64). Each cell holds one single leg with one boot: it starts at the lower edge of the skirt, then the knee and **【the boot】**, colors and thickness exactly like the character's near leg, 24 (48) pixels tall, toes to the right. No body, no skirt, no second leg, transparent background. In each cell the top of the leg is exactly in the middle, in row 6 (12); soles on the ground are in row 30 (60). Cells 1 to 8 are one walk cycle: 1 heel just landed at the front right, leg straight, toes up; 2 foot flat, knee slightly bent, foot right of the middle; 3 leg upright, foot in the middle; 4 foot flat, left of the middle; 5 foot back left, only the toes on the ground, pushing off; 6 foot just off the ground, knee bent, lower leg folded back left; 7 knee raised to the front right, lower leg hanging, foot in the air; 8 leg reaching to the front right, heel about to land. Cells 9 to 16 are one run cycle: 9 heel landing at the front right, knee slightly bent; 10 foot in the middle, knee clearly bent; 11 foot left of the middle, leg straight; 12 foot far back left, pushing off with the toes, leg taut; 13 lower leg folded high to the back left, heel at knee height; 14 knee in the middle, lower leg level to the left; 15 thigh raised level to the right, lower leg hanging; 16 leg reaching to the front right, foot in the air.
