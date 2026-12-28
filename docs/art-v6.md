# 特员动作与取景

[50 名特员原装](specialists.jpg) · [3D 棋子](characters.png) · [滑轮](../public/agent-skater.webp) · [先锋](../public/agent-vanguard.webp) · [早期原画及皮肤](art-v5.md)

本轮使用内置 ImageGen 逐人重绘。每张以提交 `e3311be` 的同名原装为参考图，初稿取其构建生成的 `dist/faces/agent-<id>.webp` 缩略图。先锋、飞影、雨燕以该轮同一特员的初稿再调整了一次，初稿提示词见文末。输出 1024 × 1536 透明图。用 FFmpeg 转成 WebP，质量 91。下方只记录入选版本。将每人的动作原文代入对应构图的 `{pose}` 即为当次完整提示词。滑轮使用单独的全身构图。

对照检查头部偏角、胸背朝向、手臂和握持关系、两侧髋膝及画面裁切。滑轮双脚分踩两组轮架。原装与已有皮肤的待机方向、抬手和倾身见 [stances.ts](../src/ui/stances.ts)，随手移动的装备见 [wardrobe.ts](../src/ui/wardrobe.ts)。模型由 Three.js 在本地生成，不需要远程资源。

## 逃跑者

### 飞影 · 蓝调快递

[agent-swift.webp](../public/agent-swift.webp) · 构图 A

> A masked male metro courier, royal blue hood up, turquoise eyes and dark fringe, loose yellow drawstrings, black messenger bag with yellow diagonal panels. A sharp mid-run braking maneuver. He springs laterally to FRAME LEFT while retrieving a golden ticket, unmistakable zig-zag silhouette. MANDATORY: broad split stance like a speed skater, BELT buckle CENTERED. Two black cargo trouser thighs in a wide INVERTED V and two knees at the LOWER LEFT and LOWER RIGHT corners of the image with a very clear triangular gap between the knees. Never overlap the legs. His whole torso leans toward frame left, chin angled down. See BOTH turquoise eyes under hood, looking 29 degrees from camera to frame left. A hand at frame LEFT holds a small plain gold ticket diagonally on the outside of his chest, well below his face. His other gloved hand on frame right clutches the shoulder strap at waist height above his messenger bag. Hood, jacket and yellow strap fly off to the right. Fast, dynamic, iconic silhouette, balanced and readable layout.

### 引路人 · 信号公路

[agent-guide.webp](../public/agent-guide.webp) · 构图 A

> Original adult Black guide with pale blond short dreadlocks, tan shaven side, teal thin tinted translucent sporty glasses and bright blue track jacket with yellow bold geometric zig zag panels. Angle his whole head ONLY 28 degrees toward FRAME RIGHT, both eyes visible behind two clear separate lenses, nose well inside the cheek contour. Enthusiastically grinning and looking up to the right. Wide planted stance. His hand to frame right points high to the right in the plane of the picture with one clean extended index finger, the other hand to frame left gripping a folded blue paper metro map by its lower edge at waist level. Hip bag bouncing, hair and loose jacket flaring out, hands far apart.

### 锦鲤 · 汽水节拍

[agent-lucky.webp](../public/agent-lucky.webp) · 构图 A

> A lively adult DJ with very long midnight-black hair in a high ponytail, an exuberant grin with eyes bright jade, a shocked happy expression at the flip of a single LUCKY COIN. Head turned only 31 degrees toward FRAME LEFT and tilted to one side watching the coin at eye level. She just flicked a bright gold coin vertically upwards, small star glint on it. Her own right hand on the left of frame is curled loosely into a fist with extended thumb pointing up below the coin at shoulder height, wrist in line with forearm. Opposite hand on the right of frame touches a purple studio headphone earpiece, elbow fully within frame. Fuchsia hoodie with ivory sound-wave graphics, teal barrettes, windblown hair. Hip music player bounces on a strap as she bops to a beat, black pleated skirt with distinct black athletic leggings below, two thighs clearly spread.

### 白鸽 · 远航救援

[agent-medic.webp](../public/agent-medic.webp) · 构图 B

> A silver-haired emergency medic in the middle of a rapid response, white technical jacket with royal blue and copper details, teal eyes, white face mask. HIGH ANGLE, caught in a deep forward crouch over an elevated knee, leaning right as he unzips his emergency kit across his thigh. His bowed face in three-quarter view, eyes looking DOWN to the lower RIGHT at the blue pouch. Make the asymmetrical triangular silhouette of a kneeling rescuer, tousled silver hair lifting slightly in the wind, hood falling behind shoulder. Both cobalt medical gloves emerge from jacket cuffs; one hand holds the pouch steady and the other pulls a single roll of white gauze with a short loose strip flying out. Keep hands clear and grip convincing. The blue kit and bandage stay within chest/waist framing; no other people, no blood or emergencies.

### 夜猫 · 月下访客

[agent-scout.webp](../public/agent-scout.webp) · 构图 C

> This sly scout is listening stealthily at a door that is off screen to the LEFT. He bends low in a catlike crouch with a raised knee at lower left, a puckish grin beneath small round translucent green glasses, leans toward image LEFT and looks DOWN AND LEFT, face angled 60 degrees away from the camera. Near gloved hand is pulling down the peak of his characteristic purple hood just beside his TEMPLE as if concealing his eyes, elbow forming a triangle on the right of the image. Far glove reaching down to open the small yellow sling bag at his hip. The little bright yellow whistle hangs freely from the lanyard at the chest, NOTHING near his mouth. Violet cat-eared hood up to silhouette BOTH CAT EARS, his streetwear cropped jacket in dark grapes with lemon zippers flares back just a little. A sneaky stalking posture. No walls or scenery.

### 流星 · 赤道快车

[agent-comet.webp](../public/agent-comet.webp) · 构图 A

> Athletic adult woman sprinter in her signature cropped scarlet jacket with golden flame motif and racing pants. High orange flame ponytail whips dramatically to the RIGHT in the wind. In a brisk stride to frame LEFT she glances down left 27 degrees with an excited grin checking the glowing gold sports timer on her left wrist. Her forearm in front of her chest from frame right, bent at the elbow, sports watch on TOP of the wrist near the middle of the image. Hand is a simple loose running fist pointing LEFT, wrist and forearm aligned. The opposite fist is pulled back and away low along her other hip. Show the timepiece clearly. Strong diagonal shoulder line. One leg lunges left, the other extends right, hips clearly revealed above two separate legs.

### 滑轮 · 街头滑轨

[agent-skater.webp](../public/agent-skater.webp) · 独立提示词

> Redraw the adult skater from the supplied wardrobe reference, in a completely new FULL-BODY pose. Top priority is SHOWING BOTH LEGS AND BOTH FEET entirely and individually. Single original character from the reference. Wide stance, light bend of each knee like a skateboarder cruising and leaning into a turn, two shoes planted on the skateboard. View slightly from below, camera FACING THE LONG SIDE of the skateboard so the two legs NEVER overlap. Use a near horizontal board across the very bottom of this 2:3 tall canvas. The deck runs left to right with only a gentle uphill slope. Correct two trucks beneath it and black small wheels with cyan rings; slight perspective shows the deck surface. Above the front truck at screen RIGHT draw ONE full black sneaker with lime green laces on the deck, continuous ankle to shin and bent knee, then thigh to his belt. Above the rear truck at screen LEFT draw the SECOND complete separate matching shoe on the board, shin to second knee and second thigh. Clear triangular negative space between both pants legs down to the ankles. No cropped shoes, no touching legs, no tricks or grab. The athletic young man in charcoal cargo trousers is balancing in motion, upper body pitched forward into a turn with his shoulders set obliquely to the right; one arm trailing down and back in a relaxed black glove fist at screen LEFT, other arm bent in front of his chest, fist on viewer's right. Both arms free above the legs, no arm covering a leg. Both hands in opaque black full gloves. Head angled 30 degrees to the viewer's right, BOTH bright amber eyes visible and aimed up toward the right edge of the frame. Lively smile, windswept navy curls, teal beanie and amber goggles on TOP of beanie, black choker, oversized teal and navy bomber jacket with the mint double chevron sleeve insignia from reference, tiny neon-yellow metal zipper pulls. Keep graphic anime proportions, attractive large expressive head, dynamic windswept outfit and straps, expert crisp ink and cel-shaded colors with warm amber edge light. Vivid, premium game key art. Both shoes, the whole board and the top of his head must fit the complete frame with a little margin. Only one figure on a genuine transparent alpha background. No shadows on ground, no logos or floating marks, no text, no scenery.

### 风筝 · 晴空来信

[agent-kite.webp](../public/agent-kite.webp) · 构图 D

> A silver haired aerial messenger reels in a golden kite string against a gust. Camera just ABOVE his eye level. Three quarter view, body angled 35 degrees to frame LEFT, head turned 25 degrees left with chin lowered; both jade eyes watching the golden spool at his waist, a hint of a smile. One hand in an ivory glove holds a gold kite-line reel and other glove, elbow lifted, carefully pinches the taut cord. A tiny origami golden plane charm dangles from the string. Gold winged ear jewelry, luxurious pastel blue robe moving in a gust to the right, white and gilt edging. Long silver hair, sweeping diagonal composition.

### 飞手 · 云端起降

[agent-pilot.webp](../public/agent-pilot.webp) · 构图 D

> This stylish adult pilot with brown skin, teal asymmetric mohawk, ivory flight suit and teal harness leans back slightly with the recoil of a drone launching up and out from her raised dark glove. Oblique 30-degree head yaw to viewer's right, chin tilted up, BOTH eyes and eyebrows seen clearly through white framed sunglasses, smiling and tracking the craft with her eyes. Her body angled 20 degrees relative to us, near shoulder on left, drone high to the right. One single miniature quadcopter has JUST left her palm, entirely inside the top right corner, detail visible; remote control with a short aerial held in the other hand by her waist. No external motion marks or clouds. Think of a dynamic fashion sports portrait with a slight Dutch angle.

### 墨客 · 水墨行旅

[agent-ink.webp](../public/agent-ink.webp) · 构图 D

> Young female ink artist in the middle of a controlled calligraphy gesture. She holds one bamboo brush pointing DOWN in her right hand on the viewer's LEFT and draws a low, floating scroll toward her with her other hand. Both forearms framed in wide sleeves painted with grayscale mountain scenes. No external ink marks. Chinese black and white traveling suit with jade buttons. Capture a poised 30 degree oblique view from a slightly elevated camera showing the top of her bun and jade pin; her face and upper body turn toward the viewer's RIGHT, BOTH emerald eyes glancing across at the scroll lower right, three black ink streaks on one cheek, tassel flying back. Sweeping curves and subtle wit.

### 拱桥 · 桥上日落

[agent-bridge.webp](../public/agent-bridge.webp) · 构图 A

> A weathered older tunnel foreman, wide muscular shoulders, tan, grey ponytail, thick white moustache and sideburns. 30 degree oblique face toward FRAME RIGHT, steady eyes aimed slightly upward at a distant train and a big grin. He flicks on the gold headlamp on his dark-teal hard hat with TWO FINGERS of the hand at frame LEFT reaching the left side of the brim. The other hand is a fist resting firmly on his outside hip on the right of frame. Wide confident staggered stance one thigh ahead, teal work dungarees, burnt orange rolled sleeves pulled taut, ponytail streaming back in the wind. Perfectly readable elbow and wrist alignment, no other props or tools.

### 罗盘 · 北向微光

[agent-compass.webp](../public/agent-compass.webp) · 构图 A

> Ginger explorer in a curled single braid with brass compass monocle over her LEFT eye (FRAME RIGHT). Show ALL of the monocle and the uncovered green eye. Head turned gently by ONLY 23 degrees to frame RIGHT and dipping down to STUDY the map, smiling delightedly. Front and side of nose both visible between the eyes. Briskly walking with a rolled camping mat strapped to the top of her leather hiking backpack, checked newsboy cap, copper hair flying, golden knitted scarf streaming to the left. She holds the two left and right edges of an open parchment route map with one gloved hand each at the bottom of her ribcage, top edge well below her shoulders. Clearly show both legs in a long step, tan trousers, brick red coat flares apart over the hips.

### 摆渡 · 深水航道

[agent-ferry.webp](../public/agent-ferry.webp) · 构图 A

> Dramatic high camera, this young ferryman leans into a push with his single bamboo punting pole. Draw a graceful DIAGONAL bamboo pole going from the upper right down to the lower left, with both hands at different heights on the pole, both hands below his chin, pose designed so it never covers his face. Shoulders angled 38 degrees, in his navy wave patterned kimono-inspired work jacket with sash of heavy gold rope, hair and a long tassel streaming outward. Body and hips angled in the same direction. Head in a clear three quarter view angled only 20 degrees toward the viewer's left, he tips up the woven hat just enough to reveal BOTH blue eyes watching downstream thoughtfully. Both thighs visible under the jacket, no boat or water.

### 琥珀 · 琥珀糖衣

[agent-amber.webp](../public/agent-amber.webp) · 构图 D

> Dark skinned treasure collector, lifted eyebrow and confident smile. She is pulling a cut amber gemstone on a delicate little chain from her chocolate leather bag, inspecting the jewel at the height of her collarbone. Her face tilted slightly down, turned just 18 degrees off centre to the RIGHT, both eyes directed down at the gem. The light from the jewel reflects across her face from below. One bent elbow held high, one hand holding the chain, other arm protecting the bag near her waist. Maintain the exquisite honey-golden curly hair in twin buns, oversized gold hoop earrings, honeycomb scarf, mocha leather cropped jacket with burnt honey sleeves, and gold chain belt. Both eyes visible.

### 百灵 · 晴雨和声

[agent-lark.webp](../public/agent-lark.webp) · 构图 D

> The feathered singer in a rapturous concert pose seen obliquely from below. The head tipped BACK to sing, angled slightly toward the viewer's RIGHT (25 degrees off frontal), BOTH closed eyelids and both golden wings of his bird-shaped masquerade mask visible, a single gold stage microphone held close to the open mouth on the RIGHT of frame in one blue glove, other glove clenched over his heart. His chest faces three-quarter right, one shoulder lower. Shimmering teal curls and blue feathered coattails billowing in a spiral, ivory embroidered waistcoat. Capture the dynamism of the high note, chin lifted, a sense of sound, spotlights reflected on his beautiful costume without any stage or lighting effects outside the silhouette.

### 薄荷 · 果园午后

[agent-mint.webp](../public/agent-mint.webp) · 构图 A

> Stylish mint-haired woman with a short bob, transparent round pink shades, a graphic colour-block GREEN nylon windbreaker, pink cross body bag embroidered with a grapefruit slice stays high on the hip. Jogging in a wide stride toward the LEFT edge of the canvas, both athletic legs in separate dark green track trousers, clear space between the thighs below the hip. BOTH EYES visible behind the two lenses. Her beaming face is turned 27 degrees toward frame LEFT and tilted slightly. She is vigorously shaking a brightly coloured PINK capped soda bottle with citrus slices raised near her shoulder on the LEFT of frame, wrist straight, other hand at RIGHT swinging freely towards her hip in an easy loose fist. Give the bottle a simple closed green lid, bright glints of condensation on the plastic. Pink strap tail and green hair stream out behind her.

### 骰师 · 花色魔术

[agent-dealer.webp](../public/agent-dealer.webp) · 构图 A

> A charming, slightly older man with blue-black curly hair and short goatee, slim dark sunglasses, ivory gambler suit, gold waistcoat chain and cream fedora. Tilt his head 27 degrees toward FRAME RIGHT, gaze angled down toward dice, BOTH dark lenses and smile clearly visible. He steps across frame in a showman flourish. On frame right open palm at chest height tosses TWO glittering golden dice with black dots, easily recognizable and separated, airborne 8 cm above the natural upturned palm, relaxed, slightly curled fingers, elbow under wrist. Opposite hand is gripping one open lapel near waist. Suit coat flies to the left. Excited mischievous grin, two clearly separate dark burgundy thighs, knees apart.

### 绷带 · 春日急救

[agent-bandage.webp](../public/agent-bandage.webp) · 构图 A

> Adult field medic with an old white diagonal bandage over his own right eye as in reference, keep both sides of his face visible including the white dressing. Turn 38 degrees toward FRAME RIGHT, focused expression as he looks down right. A gust of wind lifts brown hair, lime hood with neon trim. In the middle of lunging [waist and hips aligned diagonally with shoulders] he stretches a fresh broad clean white bandage between his two black-gloved hands. His hand at frame left grips a single white gauze roll at waist height with visible cardboard core, his hand raised at frame right pulls the loose end of the single taut white strip at chest height. Both hands clearly either side of his torso. Dark forest green medic messenger bag bouncing away at his side, staggered legs spread and distinctly visible under the hem.

### 雨燕 · 燕尾掠影

[agent-swallow.webp](../public/agent-swallow.webp) · 构图 A

> An athletic woman letter carrier running diagonally to FRAME LEFT with violet long tightly braided high ponytail, winged headphones, purple and lavender windbreaker and scarf tails whipping right. Delivering a white sealed envelope with violet wax seal. Her face is yawed only 34 degrees to frame left looking slightly UP and left. The right hand on frame LEFT holds the envelope by its bottom edge at shoulder level well clear of her face, the other hand on frame right a closed fist swinging back low. Clearly SEPARATE the navy trouser THIGHS into a long wide step. Left side of image shows one bent leg going down left, right of image shows all of the other thigh moving down to the RIGHT, belt zipper between them, wide triangular NEGATIVE SPACE between knees at the bottom. NO crossing, NO overlay, both thighs equally present. Dynamic three-quarter body angle, not a head-on move.

### 暖灯 · 暖灯守望

[agent-lamp.webp](../public/agent-lamp.webp) · 构图 A

> A warm optimistic search and rescue worker with peachy curls and jade earmuff headphones in a vivid sun-gold duffel coat lined with dark emerald, high ivory cable-knit collar. A gust of wind blows her medium length curls left as she leans into a step, head turned only 24 degrees toward frame RIGHT, lifting her chin, smiling, both bright emerald eyes visible. Both arms apart. Her black-green gloved hand at frame RIGHT grips the overhead bail handle of a large lit brass hurricane lantern, held up at shoulder level away from her face. At frame left her other gloved hand clutches the shoulder strap of a small dark backpack. Its contrasting amber light shines onto her chin and sleeve. Coat flaps split across the front revealing two separate dark green trouser thighs striding wide.

### 钟摆 · 八点一刻

[agent-clock.webp](../public/agent-clock.webp) · 构图 A

> This clockmaker checks the time urgently while striding into a gust of wind. Three-quarter pose, face inclined downward and turned 28 degrees LEFT, keen green eyes fixed on ONE antique brass pocket watch held cupped in his brown gloved hand up near chest at the left of the picture. A fine chain hangs from the watch in a pleasing curve to his waistcoat buttonhole. Opposite arm swings a little behind, in a loose fist. Rich brown waistcoat with cream rolled shirt sleeves, brilliant turquoise cravat and turquoise undercut whipped high, brass gears over one ear and mechanical cheek detail. Both eyes visible; expression of intent, both legs visible. Do not cover his face with the watch.

### 月相 · 朔月潮汐

[agent-moon.webp](../public/agent-moon.webp) · 构图 D

> Star dancer with short indigo hair, slim black domino mask over her eyes, glowing mint eyes and big celestial headphones. Weightless ballet turn into a curtsey. Her body points diagonally to image right. A tilted high view of her face looking down slightly toward a small bright realistic moon floating between two cupped gloved hands at waist level. Her head is tilted to one shoulder and angled slightly RIGHT, 25 degrees, BOTH emerald eyes visible. Luminous lavender rim light from the single moon pearl reflects on her face. Let her intricate translucent lavender cloak billow in two broad ribbonlike shapes around the hips as she spins, tiny silver beads and lunar embroidery. No particles or other moons.

### 雾凇 · 冰川足迹

[agent-rime.webp](../public/agent-rime.webp) · 构图 D

> Dynamic winter parkour athlete in his large white fur hood and sky-blue white glacier coat. Camera up high, banking diagonal, his shoulders angled 42 degrees to the right, his face rotated 29 degrees RIGHT with BOTH sides of the cyan mirrored ski goggles visible and the nose inside the far cheek. He drops into a preparatory crouch: legs spread with BOTH separate thighs visible, opposite elbows held out for balance like a skier making a sharp turn. Both padded white gloves in closed hands. Strong asymmetrical silhouette, grey-silver hair sweeping up, long coat tails flying out. No props, no boots in this upper thigh shot.

### 纸鸢 · 折纸春风

[agent-crane.webp](../public/agent-crane.webp) · 构图 A

> An expressive smiling woman performing a graceful dance step at a train stop, turns 35 degrees to frame RIGHT with gaze dipping toward a beautiful white origami paper crane held at her collarbone, which she is delicately unfolding with two hands. Each hand pinches its own paper wing unobstructed, both graceful wrists and elbows visible. Let her lavender bob and green ribbons stream LEFT. One tiny folded crane in her hair. An airy pink and lilac contemporary kimono with a deep plum hakama split into two clearly distinct wide trouser legs stepping wide. Show a fine pale geometric cherry blossom pattern, graphic angular folds. Crossbody pink messenger bag swinging at the left of frame, never in front of her thighs.

### 暗潮 · 潮汐暗涌

[agent-tide.webp](../public/agent-tide.webp) · 构图 C

> A tense underwater survey diver in dark midnight blue and turquoise technical wetsuit, emerging stealthily from cover in a compact forward half crouch in three-quarter view TO THE RIGHT. His face turned DOWN to the right, observant eyes inspecting the unseen ground below him, deeply leaning in. His charcoal locs with teal tips fly behind toward frame left. Near hand in black neoprene clenches a stout cylindrical diving lantern held AT SHOULDER HEIGHT pointed diagonally DOWN RIGHT, bright warm circular lens visible; far hand braced against a bent thigh that is coming up at the bottom right. Breathing regulator with two hoses looped across chest and scuba cylinder visible behind his far shoulder. Keep hoses distinct from arms. No visible beams, water bubbles or scenery. Crisp sidelight.

## 追踪者

### 猎犬 · 极昼追缉

[agent-hound.webp](../public/agent-hound.webp) · 构图 E

> Show the helmeted female pursuer moving cautiously. BOTH yellow-tinted eyes are visible through her transparent lemon visor, three-quarter face aimed 22 degrees to viewer's RIGHT, chin gently lowered and eyes looking toward the top right corner as she notices a signal. Wind flicks her high black ponytail to the upper left. Her torso angles 40 degrees towards viewer's right. Her white gloved hand on the right of the frame is holding a small black rectangular signal locator with a yellow radar screen just below her chest, hand on the left pushes aside the windblown hem of her cropped jacket at her waist. Keep her iconic black riding helmet with chin guard, white and dark navy bodysuit with lemon accents and glowing translucent visor. A low camera, alert and fluid forward lean.

### 调度员 · 午间播报

[agent-dispatch.webp](../public/agent-dispatch.webp) · 构图 F

> HIGH angle view from the side, looking down as this young woman stride-walks briskly toward IMAGE RIGHT, sharp dark bob and trench coat tails lifting to the left. She looks down to image RIGHT with an alert, thoughtful frown, calling into her fine headset microphone while marking a route on a black digital tablet. Both hands are busy in a clear writing pose: near hand on image left grips a single dark stylus with the pen tip on the inclined tablet, opposite hand supports its underside at frame right, fingers folded around the edge, blank back visible to us. The tablet is just below chest level. Keep the black bob, green and gold headset, elegant forest green high collar uniform with brass buttons, pistachio waist sash, beige trench coat and wrist communicator. Vivid asymmetrical silhouette of a dispatcher working on the move.

### 王牌 · 蓝焰超频

[agent-ace.webp](../public/agent-ace.webp) · 构图 G

> A cocky racing champion in a white technical racing jacket with vivid cobalt and black checkered flag pattern. Male adult with tousled white hair billowing sideways, cheeky smile, ELECTRIC BLUE translucent slim sunglasses. Face turned 35 degrees toward FRAME LEFT, gaze down a little and off-camera left. He is racing to catch the train in an explosive lateral lunge to our left. Black fingerless gloved fist in the lead on frame left pumping high with an elbow bent ninety degrees at the ribs. His other black gloved hand at frame right clenches a single blue racing helmet with orange visor by the bottom rim, held low and OUTSIDE of the hip. Make the two thighs clearly distinct as he sprints across the frame.

### 铁卫 · 重装巡线

[agent-guard.webp](../public/agent-guard.webp) · 构图 E

> A fully helmeted and armored station guard. Helmet angled just 25 degrees to the RIGHT, head lowered. Both sides of the luminous amber V visor clearly visible above his black armored face plate. No human eyes showing through his helmet. Arms braced: he pulls out safety tape from a thick little yellow roll in the gauntlet on the LOWER LEFT across to his other gauntlet at the UPPER RIGHT, unspooling one continuous broad black-and-yellow ribbon across the olive green vest. Small radio aerial and bronze shoulder armor intact. Both strong legs planted apart, both thighs visible below broad utility belt. Bold heroic composition like a block being assembled.

### 雷达 · 暮光测绘

[agent-radar.webp](../public/agent-radar.webp) · 构图 G

> A cool, angular, statuesque officer with wine hair coiled at the nape under a tilted plum command cap, dramatic lilac half-cape edged in fine gold embroidery, a rose tinted holographic monocle over her own RIGHT eye at frame left. Dark crimson eye on RIGHT of frame. Turn her face 33 degrees toward FRAME RIGHT with a slight amused confident smile, eyes raised to track a remote signal. She extends a beautiful open brass navigation divider compass at breastbone height, holds the hinged center with thumb and index finger of one hand on the RIGHT side of the frame with two fine prongs angled down, the other hand on the LEFT side of frame firmly gripping a dark plum rolled chart with two gold bands horizontally against her waist. Cape billowing in an arc to the left. Structured double breasted jacket, side slits open to show separate tailored trouser legs.

### 猞猁 · 林间观测

[agent-lynx.webp](../public/agent-lynx.webp) · 构图 G

> A focused female tracker with platinum white short, windswept hair, the same tactical forest-green combat jacket, compact large backpack, blade-like cat earpieces and short microphone from reference. THREE QUARTER face angled 30 degrees toward FRAME LEFT. A small diagonal scar beneath a visible red eye, BOTH eyes alert and visible, looking sideways to the left beneath her fringe. Crouches low as if listening in the tunnel, a compact pair of black field binoculars held in both hands just below breastbone level, each gloved hand encircling one barrel, both green glass front lenses clearly seen, strap hanging below. Spread her knees distinctly to left and right, two distinct strongly lit bent thighs in a deep squat. Coherent perspective, weight over hips.

### 赤角 · 炽热擂台

[agent-ram.webp](../public/agent-ram.webp) · 构图 E

> Street boxer in a compact defensive stance, leaning into a sidestep. His broad shoulders turn about 35 degrees towards frame right. Chin lowered, his face only 20 degrees RIGHT of centre, BOTH dark eyes glowering off-camera to the RIGHT. Both boxing-gloved fists held up high either side of his chin. One fist leads and is slightly forward, elbows down. Maintain black beard, crimson mohawk and shaved lines, dark bronze skin, brawny biceps, bronze ram horns on his oxblood vest and orange hand wraps. Show the full waist and both thighs braced apart. Clear believable muscle groups, bold warm directional light.

### 先锋 · 沙砾疾行

[agent-vanguard.webp](../public/agent-vanguard.webp) · 构图 G

> Adult male metro sprinter in backward orange baseball cap with windblown dark curls, black half mask with red stripes, amber-yellow ochre windbreaker, dark navy harness. The MOST important change is BOTH legs visible SIDE BY SIDE in a WIDE LATERAL LUNGE like a rapid change of direction to the right: he has just planted his feet far apart. His right navy trouser thigh extends diagonally down LEFT and his left thigh diagonally down RIGHT with a very clear large TRIANGULAR NEGATIVE SPACE between the two knees at bottom of image. Center the BELT BUCKLE over this empty space. Both thighs equally visible simultaneously, no legs crossing behind each other. With both shoulders pointing the same way as the chest he leans low toward frame right, head turned 30 degrees to FRAME RIGHT, BOTH red eyes locked off camera to the right, furrowed brows. His left gloved fist at frame RIGHT grips the handle of a single amber glowing traffic baton held upright well away from the face, right gloved fist cocked at his side at frame LEFT. Back of both gloves visible. Dynamic sweeping silhouette, fast wind to the left.

### 游隼 · 天穹截击

[agent-falcon.webp](../public/agent-falcon.webp) · 构图 G

> Racing helmet fitted over the eyes, her eyes are completely covered by her iconic wide angular navy mirrored visor. Show both metallic silver feather-shaped helmet wings and both halves of the visor at once at different angles. Tilt her head toward the lower LEFT, yawed slightly to the LEFT by 21 degrees. She is a female parkour interceptor preparing to vault a gate (gate offscreen), leaning down in a deep athletic stance with both knees flexed, BOTH thighs separately visible below her belt. Arms swept to either side in an aerodynamic winglike pose, naturally closed dark gloves. Her long black hair and white and ink-blue jacket tails fly upward to the upper right; bright blue central chevron motif. Sleek serious silver and blue rim light.

### 矩阵 · 矩阵脉冲

[agent-matrix.webp](../public/agent-matrix.webp) · 构图 G

> A very muscular adult Black cybernetic architect of severe expression. Face has one slim ornate strip of futuristic faceted metallic plating near his left ear with purple light, skin on rest of face exposed. Hairless head turned just 22 degrees to FRAME LEFT, BOTH EYES clearly visible with strong violet glints. Chin lowered, looking down toward a glowing translucent purple geometric cube hovering at chest level. A black gloved hand curved palm down above it to the left and another hand curved palm up beneath it on the right, both in natural profile, relaxed fingers held together. Angular coat with high purple lapels in the wind. At this very moment, kinetic three quarter step, wide planted stance with BOTH dark trouser thighs strongly lit, no overlap.

### 舵手 · 海风引航

[agent-helm.webp](../public/agent-helm.webp) · 构图 G

> Magnetic older female captain with a confident knowing smile giving a salute to passing teammates on her left. Her sea captain cap with gold leaf pin shades BOTH eyes but both are plainly visible. Angle her chin a little down, yaw around 28 degrees toward the viewer's LEFT. Her anatomical right arm on screen LEFT salutes with a straight wrist, four closed-together white gloved fingers at the brim of the cap. Opposite elbow back and hand resting in the pocket. Wind sends burgundy curls and short navy cape with gold chains and epaulettes swirling to the right. Keep elegant dark navy double-breasted uniform, gold brass fasteners, compass pendant and teal sash. No surroundings.

### 轨枕 · 灰轨检修

[agent-sleeper.webp](../public/agent-sleeper.webp) · 构图 G

> Railway mechanic in a black-grey reflective rain-proof work jacket caught in the middle of taking a step down into the tunnels. Turn the respirator and eye area by only a modest 25 degrees to FRAME LEFT and down a bit. Blue circular glowing goggles over both eyes, both lenses fully visible and full respirator. Short windswept side fringe, black scarf in the wind. Right arm on the left of frame holds a single metal torch diagonally down and out to the left in his black glove, the clear lens glinting like blue ice; a second hand at right holding onto the strap of his tool satchel just above hip height. Leaning to the side, both knees apart, belt and TWO separate thighs as he comes down the stairs. No stairs visible, full alpha.

### 工匠 · 齿轮工坊

[agent-engineer.webp](../public/agent-engineer.webp) · 构图 E

> Young adult repair technician with bright red asymmetrical bangs, yellow work helmet with brass headlamp. Cheerful open grin with squinting eyes, chin tipped UP, tilted to one shoulder, face angled slightly RIGHT (only 18 degrees off centre), both eyelids visible. A long heavy combination wrench is balanced ACROSS THE BACK OF HER SHOULDERS as she rests. The wrench lies behind the neck and is held by one of her dark work gloves on right of frame. Her free gloved hand braced on a utility belt. Tan cropped work jacket, dark pine overalls with yellow pocket and tool belt. Windswept silhouette. No other large tools.

### 法官 · 庭审余音

[agent-judge.webp](../public/agent-judge.webp) · 构图 E

> An older magistrate delivering a ruling from her account book. Imposing burgundy cape with gold filigree, grey swept-up hair with a red pin, narrow red spectacles, long earrings. She is walking with a particularly decisive weight shift, chest turned 30 degrees to picture RIGHT and chin lowered slightly, looking over the glasses (BOTH eyes) toward something outside frame right. Open burgundy hardback book supported on her left forearm on the right of the picture. A single bronze tipped judge's gavel held at shoulder height on the left of the image; show a firm grip. White cravat and pages fly in the wind. Tall, elegant and severe. Both thighs distinguishable through the coat.

### 赤狐 · 狐火巡游

[agent-fox.webp](../public/agent-fox.webp) · 构图 G

> A powerful Japanese festival dancer with the entire face covered by the white and orange kitsune fox mask, long orange tassels, black hood and billowing ivory kimono with gold embroidered clouds. BOTH EYE HOLES of the mask clearly visible. Tip the mask down gently and turn it 32 degrees towards FRAME RIGHT. A dramatic forward bow in a martial dance, with two legs spread wide, one knee bent below its own hip, both thighs clearly visible in dark baggy trousers, fabric whirling. CRUCIAL PROP: One open gold and vermilion folding fan held vertically over the center of the chest well below face height with its handle pointing down to the waist belt. Her black gloved hand on the LEFT of frame is in a simple fist around the handle with thumb on top and wrist straight in line with forearm. Opposite arm extends out to right in a graceful, loose downward fist touching her outer thigh. Simplicity and grace, all wrists totally straight, natural, relaxed.

### 博士 · 无菌光谱

[agent-doctor.webp](../public/agent-doctor.webp) · 构图 G

> A charismatic male optics scientist with extravagant tousled silver-lavender curls tipped by prismatic glints, petite oval TRANSLUCENT red sunglasses on a thin gold wire and black gloves, immaculate ivory laboratory overcoat thrown wide by a brisk step. A dramatic angle of 23 degrees toward FRAME LEFT, chin tipped up just a little. Show two full lenses of his glasses, not in profile. He holds up a single small iridescent glass triangular prism by its two corners between the gloved thumb and index finger of his right hand at FRAME LEFT, inspecting it just below eye height. His other gloved hand on FRAME RIGHT holds a slim dark book against his hip, fingers curl around the spine. Show the two separate thighs clearly, both lapels flaring behind the moving legs.

### 红桃 · 玫瑰假面

[agent-heart.webp](../public/agent-heart.webp) · 构图 G

> A playful magician pausing halfway into a bow. Shoulders and waist turned diagonally to image right, smiling eyes glancing toward the upper right, her head tipped downward slightly, angled about 30 degrees off center to frame RIGHT. Eyebrows and both red eyes must be in full view. Slight sly smile. One lavender-gloved hand holds a fan of exactly THREE playing cards marked with a red heart each, below her chin at the RIGHT of the composition, at a rakish angle. Other hand gathering the edge of her billowing deep red cape at the left of picture. Windswept dark hair escaping a ruby beret, little red heart on cheek, rose-black brocade coat over crimson trousers and gold heart brooch. Two clear thighs below the jacket and belt, show controlled counterbalance through her legs. No body twisting.

### 堡垒 · 极地屏障

[agent-bastion.webp](../public/agent-bastion.webp) · 构图 F

> A blue-white armored security robot seen from low at the SIDE, bracing behind his extended icy cyan forearm energy shield, looking sternly to screen RIGHT. Leaning INTO the shield to block the route, helmet angled slightly down to the RIGHT just above the tall shield, his three teal optical lights visible. Near arm braces the raised translucent rectangular arctic shield vertically on the RIGHT side of frame, one gauntlet clenched around the inner shield strut. Shield is strongly foreshortened and faceted, occupying the lower-right third, cold cyan reflections. Other fist drawn back near belt. Keep the heavy white and ink-blue plated armor, glowing blue details and distinct steel panel seams with the red tracking patch near the top of the shoulder. Clean silhouette with no external glow.

### 铜墙 · 铜城钟声

[agent-copper.webp](../public/agent-copper.webp) · 构图 G

> Powerfully built veteran with close cropped steel white hair, golden segmented jaw guard, slim black wrap sunglasses, a sweeping long dark petrol-blue coat and polished copper pauldrons, warm brown weathered skin as reference. Face turned a confident 30 degrees to FRAME LEFT, show BOTH black lenses behind the bridge, lower his chin. Leaning into a wide weightlifting stance as he buckles a wide wrist guard. He holds his black armored RIGHT fist vertically just below his heart on the left of frame. At frame right his other gloved hand pinches the end of the short leather tightening strap across the first wrist. Elbows apart and bare space between glove silhouettes, clearly defined mechanical gauntlet contours. Flowing coattails, two separate broad thighs.

### 火线 · 火场逆行

[agent-flame.webp](../public/agent-flame.webp) · 构图 G

> Determined female firefighter. Dark short hair under her signature fire-engine red helmet with raised transparent visor, black and scarlet jacket with yellow reflective piping. Wide diagonal step to FRAME LEFT; she turns her whole face only 24 degrees left with both alert eyes looking up slightly left. She carries a heavy single loop of rolled tan canvas fire hose on her right shoulder, which is on frame LEFT. Hand at left tightly grips the side of the roll and keeps it steady. Hand at right grips the barrel of a short brass hose nozzle low by her waist. The same hose extends across the torso in a single relaxed arc to that nozzle. Coherent gear, no spray or flame. Hips and legs visible in wide striding stance with separate thighs, athletic motion.

### 哨塔 · 远野警戒

[agent-outpost.webp](../public/agent-outpost.webp) · 构图 G

> A rugged young adult alpine lookout in olive parka with cream shearling trim, a soft pilot trapper hat, binoculars strapped to his chest. A gust flares the moss green scarf toward the RIGHT and separates his silver blonde fringe, exposing his entire face with two alert, pale eyes. Angle face only 26 degrees toward FRAME LEFT, chin slightly up scanning the distant skyline with both eyes, no hair on face. Breathing out an urgent order into a black radio mike in his hand on the LEFT just below chin height to the side of his mouth, coiled black cable going to radio at his belt. The other dark glove at right clutches one strap of the binoculars near the center of his chest. Wide sturdy stance, parka tails part behind him to reveal totally distinct legs.

### 红外 · 深夜热源

[agent-infra.webp](../public/agent-infra.webp) · 构图 G

> A slim female night scout in a graphite-and-fuchsia tactical suit, dark hair in a windswept high ponytail, softly glowing crimson binocular optical night visor over both eyes, both large circular lenses distinct and seen from a moderate 34 degree tilt to FRAME RIGHT and a little down. Mouth visible. Half crouched as she silently signals her team to halt, the hand on frame LEFT raised close to the side of her shoulder, back of anatomically correct black glove towards us with 4 fingers close together straight up plus thumb separated, the whole palm vertical at a slight diagonal and wrist absolutely straight. Her other hand gripping a small radio at the outside of her hip. Kinetic forward lean, two separate athletic thighs spread wide in a balanced lunge.

### 群星 · 星辰剧场

[agent-nova.webp](../public/agent-nova.webp) · 构图 G

> Joyful female astronaut floating in a gentle weightless bank, rich violet braid floating toward the left, bright eyes visible THROUGH her big round clear astronaut helmet. The face turns gently 18 degrees to the RIGHT and DOWN to look at a small warm five-point star token she is just fastening to her chest strap. One white gloved hand on the star at chest height, other arm flying outward to the left in a loose glove fist for balance. A soft three quarter turn in her upper body and legs, BOTH violet-clad legs visible separately beneath a sturdy white utility belt, cut the lower edge across BOTH thighs at mid-thigh, no knees or feet. Preserve white and violet spacesuit with gold metal pieces and small backpack. The single star rests at her heart and does not float. No halo or particles.

### 声呐 · 海底回响

[agent-sonar.webp](../public/agent-sonar.webp) · 构图 G

> Old bearded sound engineer. Three-quarter upper body upright, angled 35 degrees toward viewer's RIGHT, chin raised a little, listening to a faint sound. Face turned only 23 degrees. His eyes gently CLOSED, both eyebrows and both eyelids visible, calm concentration. Raise one hand to the round cyan-lit ear receiver on the left of the picture; fingertips resting over it. Other hand holds his little silver acoustic probe near his chest. Preserve the bald head, wind-shaped white beard and black cheek stripes, ocean blue coat, silver trim and billowing cyan sash patterned with concentric circles. Show the wave of fabric blowing away. No action lines.

### 摄影师 · 暗房记忆

[agent-lens.webp](../public/agent-lens.webp) · 构图 G

> A dynamic 3/4 portrait of a woman photographer in the moment she has just lowered her camera from her eye. She leans forward in an energetic wide stance and aims the lens diagonally right, about 40 degrees off axis; tips her face towards the viewer's right by only 20 degrees to peek OVER the camera at her next shot, an attentive smile, both eyes visible, one translucent red monocle over one eye. Both arms naturally bent: camera is held just below her chin in BOTH hands, her right index finger over the shutter and the other palm supporting the black lens. Burgundy beret, black hair, salmon scarf arcing across towards the upper LEFT, crimson cropped peacoat, ivory ribbed sweater, plum trousers. No one kneels.

## 构图与画风

### 构图 A

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. {pose} Keep one small dark rectangular insignia with two mint-green chevrons sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, belt and shoulders in perspective, two clearly visible separate thighs in a staggered stance below the waist, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.

### 构图 B

> Edit the supplied single character portrait for a premium original anime metro pursuit game. This reference is the identity and wardrobe model. Redraw the entire pose and camera angle anew. Preserve the same recognizable adult, facial features, skin tone, hair, costume cut, personal colors, accessories and graphic style. Direction for this shot: {pose} Keep one small dark rectangular insignia with two mint-green chevrons sewn on the visible upper sleeve. Match the reference's expressive ink contours, rich colors, warm rim light, cool deep shadows, precise cel shading and tactile fabric and metal highlights. Strong graphic silhouette, elegant kinetic folds and convincing balanced anatomy. Show a readable front to the outfit, collar, chest and waistband lined up logically, exactly two shoulder joints, two distinct arms, natural wrists, believable grips. No backwards limbs or impossible twist, no duplicate tools, no extraneous effects. Center a single generous head-to-mid-thigh portrait inside a vertical 2:3 frame; full hairstyle and headgear very near the top with a thin clear safety margin, face near upper center, keep both arms, fingers and props within side edges, crop thighs at the bottom. Genuine transparent alpha background, clean isolated silhouette. No text, letters, watermark, scenery, floor or card frame.

### 构图 C

> Edit the supplied single character portrait for a premium original anime metro pursuit game. This reference is the identity and wardrobe model. Redraw the entire pose and camera angle anew. Preserve the same recognizable adult, facial features, skin tone, hair, costume cut, personal colors, accessories and graphic style. Direction for this shot: {pose} Keep one small dark rectangular insignia with two mint-green chevrons sewn on the visible upper sleeve. Match the reference's expressive ink contours, rich colors, warm rim light, cool deep shadows, precise cel shading and tactile fabric and metal highlights. Strong graphic silhouette, elegant kinetic folds and convincing balanced anatomy. Keep head, shoulders, chest and hips aligned in a coherent SIDE or three-quarter pose facing away from the lens, no frontal poses, no eye contact, exactly two shoulder joints, two distinct arms, natural wrists, believable grips. No backwards limbs or impossible twist, no duplicate tools, no extraneous effects. Center a single generous head-to-mid-thigh portrait inside a vertical 2:3 frame; full hairstyle and headgear very near the top with a thin clear safety margin, face near upper center, keep both arms, fingers and props within side edges, crop thighs at the bottom. Genuine transparent alpha background, clean isolated silhouette. No text, letters, watermark, scenery, floor or card frame.

### 构图 D

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. {pose} Keep one small dark rectangular insignia with two mint-green chevrons sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, hips agree with chest, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.

### 构图 E

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. {pose} Keep one small black rectangular insignia with a single red bullseye sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, hips agree with chest, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.

### 构图 F

> Edit the supplied single character portrait for a premium original anime metro pursuit game. This reference is the identity and wardrobe model. Redraw the entire pose and camera angle anew. Preserve the same recognizable adult, facial features, skin tone, hair, costume cut, personal colors, accessories and graphic style. Direction for this shot: {pose} Keep one small black rectangular insignia with a single red bullseye sewn on the visible upper sleeve. Match the reference's expressive ink contours, rich colors, warm rim light, cool deep shadows, precise cel shading and tactile fabric and metal highlights. Strong graphic silhouette, elegant kinetic folds and convincing balanced anatomy. Keep head, shoulders, chest and hips aligned in a coherent SIDE or three-quarter pose facing away from the lens, no frontal poses, no eye contact, exactly two shoulder joints, two distinct arms, natural wrists, believable grips. No backwards limbs or impossible twist, no duplicate tools, no extraneous effects. Center a single generous head-to-mid-thigh portrait inside a vertical 2:3 frame; full hairstyle and headgear very near the top with a thin clear safety margin, face near upper center, keep both arms, fingers and props within side edges, crop thighs at the bottom. Genuine transparent alpha background, clean isolated silhouette. No text, letters, watermark, scenery, floor or card frame.

### 构图 G

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. {pose} Keep one small black rectangular insignia with a single red bullseye sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, belt and shoulders in perspective, two clearly visible separate thighs in a staggered stance below the waist, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.

## 二次取景所用的初稿

### vanguard

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. A diagonal track sprinter at full speed, THREE QUARTER RIGHT. The athlete leans into a fast sweeping turn along a curved platform. Chest angled 38 degrees toward image RIGHT. His masked face also angled 35 degrees toward picture RIGHT, both crimson eyes under the backwards orange cap keenly watching something in the right distance, both sides of black angular respirator and a silver hoop. Head is just right of center. His hips are low at image left. Undeniable continuous zip and buckled chest harness on the front of his mustard-yellow and tan bomber. His right arm (image LEFT) is swept back in a tight athletic pump, elbow pad and fist low beside hip. His left arm (image RIGHT) pumps forward and up with a short orange luminous railway marshal's wand in a closed gloved fist, a straight wrist and a small lanyard blowing behind. Corresponding right thigh on the image LEFT lifts into the foreground. Acceleration, coat and black curls streaming in the wind. Keep both eyes visible above the mask! Spectacular diagonal sprint across the composition, avoid approaching the camera head on. Keep one small black rectangular insignia with a single red bullseye sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, hips agree with chest, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.

### swift

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. Our masked courier dashes around a corner, blue lightning jacket and hood flaring. Capture him in a darting evasive SIDESTEP, a diagonal arc with his whole figure tilted to the lower left. Body rotated about 40 degrees toward frame left, his face turned just 22 degrees LEFT. Both bright teal eyes glance to the left outside the frame from under jagged dark bangs and royal blue hood, black fabric half-mask. He is quickly pulling a bright yellow transit ticket from the zipper of the cross-body satchel with his right gloved hand at chest height. His trailing opposite arm bent naturally, compact closed fist, loose orange straps whip back. Strong graphic asymmetry, face high above the card, no letters. Keep one small dark rectangular insignia with two mint-green chevrons sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, hips agree with chest, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.

### swallow

> New drawing of the SAME original adult specialist as the supplied wardrobe and identity reference, for our illustrated metro strategy game. REPLACE the camera angle and action. Mandatory composition: an oblique THREE-QUARTER face with BOTH EYES drawn and visible. Place the nose between the two eyes entirely INSIDE the far cheek contour, leave visible cheek beyond the far eye. It is crucial to see both sides of the face in perspective, one eye subtly narrower than the other. Turn the head only PART WAY so the face is clearly angled, NEVER a side profile and NEVER straight at the lens. Aim the gaze off camera. Young athletic Black woman with a high ponytail of long braided hair and a lavender ribbon, turquoise eye color, wing-shaped headphones. She springs diagonally to the left, in a tense relay sprint, looking toward a teammate off at the UPPER LEFT with both eyes clearly visible, eyebrows raised slightly. Angle her face 30 degrees to the LEFT, chest also going diagonally left. Pass forward a tiny white envelope sealed with a violet wing motif in her near hand on the left of the image; opposite elbow back, gloved hand in a compact fist in the lower right. Cross-body running gait with the other knee forward, exact silhouette of the flaring purple athletic jacket with short swallowtail hem, braids and lilac ribbon blown high behind to the right. Keep one small dark rectangular insignia with two mint-green chevrons sewn on the visible upper sleeve. Preserve the reference's iconic hair, skin tone, accessories, personal colours and premium anime splash illustration style: finely inked expressive contours, rich cel shadows, crisp warm rim lights, cool reflected light, beautifully textured materials, dynamic wind-swept silhouette. Natural spinal alignment, two visible shoulders rooted in one coherent torso, hips agree with chest, anatomical elbows, straight wrists, unambiguous natural grip. No severe twist. Single large adult head to mid-thigh portrait on a TALL 2:3 TRANSPARENT canvas, thin safe margin above complete hair or headgear, face center high around 20 percent height, include hands and props within side edges; only crop the thighs at the bottom edge. True transparent alpha, clean edges, no scenery, ground, lettering or border.
