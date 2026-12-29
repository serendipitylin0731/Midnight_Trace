# 零时暗线 · 系列服装美术记录

立绘使用内置 imagegen 工具逐张生成，使用各特员的原始立绘作为人物参照。每张的实际提示词为对应系列的共同提示词、一个换行和该特员的附加提示词。启用透明背景 `transparent_background=true`，原图以 FFmpeg 的 libwebp 编码为保留透明度的 WebP，质量参数为 94。游戏中的动态部件和棋盘小人由程序单独绘制。

## 灯市夜行

共同提示词如下。

```text
Use case: identity-preserving costume design. Asset type: premium transparent 2:3 vertical 1024x1536 character illustration, one single character for the original Chinese subway strategy game 零时暗线. Treat image 1 as this character's identity and rendering-style reference only. Redraw them in a dramatically new pose and entirely new outfit. Preserve the same adult face, hair color, eye color, and recognizable personal details. The source is already a transparent game cutout, ignore the garbage colors in its transparent pixels.
Collection art direction: “灯市夜行”, contemporary Chinese Lunar New Year night market on the last metro. Each outfit should feel individually designed, modern urban street couture crossed with traditional Chinese craft. A small brazed gold transit token with twin rail engravings, red braided good-luck knots and refined gold-thread details tie the collection together. Vivid local color, detailed crisp hand-inked line weights, sophisticated anime illustration shading with painterly highlights, sharp expressive eyes, lustrous but natural materials, luminous amber festival edge light and contrasting blue-violet shadows, highly polished game splash-art quality.
Composition: one adult character filling the canvas from hair to mid-thigh, both arms and hands entirely in frame, both legs correctly attached and readable below the waist, cloth and hair in motion, strong diagonal gesture. Keep head fully in frame near top and large like the reference. No straight-on, pure-profile, or back view. Clear, anatomically plausible shoulders, elbows, wrists, five digits per hand. No extra limbs. True transparent background with alpha, clean contour, all shadow and rim light on the figure only. No scenery, isolated objects in background, floor, cast shadows, aura, border, text, lettering, watermark, or checkerboard. Do not include the base outfit, generic armor or UI.

```

### 纸鸢 · 鹤衔春

参照 `public/agent-crane.webp`，成品 `public/skin-crane.webp`。

```text
Design the signature festival skin for the adult origami artist 纸鸢. Bright sea-green eyes, familiar wavy lilac bob swept to the left, warm confident gentle smile, a dimensional folded-gold crane hairpin with a small red bead dangle and turquoise ribbon. Three-quarter view facing about 32 degrees toward picture RIGHT, both eyes visible, calm gaze down to the space above her hand. Beautiful natural face, no objects crossing face or eyes. Her body leans forward in a light dancer's turn. Her left forearm on the RIGHT side of the picture is raised with a delicate EMPTY upturned open palm, relaxed fingers, palm centered around x=79%, y=40% of the image, a clean empty transparent pocket above the palm on the right for a separately animated bird. Do NOT draw a bird above the hand. Her other hand lower on the picture left holds an elegant closed red-and-gilt folding fan angled down, little knotted tassel.
Costume: intense cinnabar-red silk short jacket with a scalloped Chinese stand collar, asymmetrical gold frog fasteners, ivory embroidered lining, dramatic swinging wide red and ivory sleeves, a tiny jade green double chevron badge on a shoulder clasp. Delicately gilded embroidery of folded cranes over stylised gold cloud trails and flowering red plum sprays. Wide deep peacock-teal sash and flowing dark teal split skirt panels over elegant high-waist dark trousers. Fine chains, polished jade pendants, a small tied festival bell. Emphasize the triangle of face, palm and fan. Intricate yet graphically clear. Her hair and the train of her coat trail far to the LEFT in a single breeze. Fill bottom edge at thighs.
```

### 引路人 · 醒狮开道

参照 `public/agent-guide.webp`，成品 `public/skin-guide.webp`。

```text
Costume and pose redesign for 引路人, the merry adult male guide, deep warm brown skin, bright blond rope twists, teal eyes and slim turquoise rectangular glasses, little ocean-blue cheek stripe, expressive grin. A dynamic low-angle three-quarter portrait as he strides in a lion dance procession, his body leaning left and the gaze aimed to the lower picture LEFT (not toward viewer), face about 25 degrees off axis. Do not point a finger. His near bent forearm cradles a gorgeous small traditional southern Chinese lion dance costume head on the lower RIGHT at hip height, one gloved hand visibly gripping its bar. Detailed white and orange fur, round red and gold spiral eyes, shiny green eyebrows, red pompom on the lion. It is one costume head removed from the dancer and clearly a prop, not a living animal. His free hand is in a relaxed raised fist near his shoulder on the image LEFT in a victory gesture. Both hands in black fingerless gloves. No folded map.
Costume: dazzling goldenrod-yellow boxy cropped satin varsity jacket with mandarin frog knots, orange-red running flame scallops and embroidered cream cloud waves, dark petrol blue sleeveless undershirt and deep indigo street dancer's trousers, long red sash and ornate drum charms. Gold transit token zipper, jade double-chevron patch on one upper arm. Hair and headband tails flying up, realistic stage motion.
```

### 墨客 · 金笔添春

参照 `public/agent-ink.webp`，成品 `public/skin-ink.webp`。

```text
A major redesign for 墨客, the elegant adult calligrapher. Keep the familiar punk high dark hair bun, loose windblown strands, green eyes, TWO small ink streaks on the cheek, long carved green jade earring, and use an elaborate jade hair stick with tiny golden ginkgo leaves and red plum buds. She steps and sweeps one long brush diagonally from waist to the upper picture LEFT, finishing a bold stroke in the air. Her chin is lifted, looking about 38 degrees toward the UPPER LEFT with a slight wry smile. Torso also turned to the left, front panels visible, moving strands and her coat flare to picture RIGHT. Her right hand at mid chest holds a single thick lacquered brush handle, the brush tip on the picture left is soaked in shining liquid gold. Left hand at hip on the right loosely grips the center of a ROLLED scarlet spring scroll sealed with a gold cord, no writing. Clear negative space either side of her face. A small teal double-chevron enamel badge on the outer near sleeve.
New festival outfit: regal malachite green asymmetrical brocade overcoat with voluminous gradient sleeves and tails, dark blue-green pleats, white silk lapels, shimmering gold ink-painted mountain ranges and one coiling gilded carp decorating the sleeve. Scarlet lining flashes as she turns. High black fitted trousers, embossed slim belt with gold token and red knot. Painterly luxury silk, sculptural folds and metal filigree. No visible scroll text, no ground, no brush marks in background.
```

### 赤狐 · 绛灯藏影

参照 `public/agent-fox.webp`，成品 `public/skin-fox.webp`。

```text
Character 赤狐, mysterious nimble adult woman in a fox mask, striding swiftly in a New Year's lantern procession. Recompose the silhouette to face the other direction than the supplied reference. Three-quarter view toward picture LEFT, about 42 degrees, chin tilted down and gaze to the left. The distinctive porcelain fox mask still covers her entire face, fox ears integral to mask, amber eyes behind the holes, gold flame tracery and little cinnabar marks. No hood this time. Glossy near-black hair streaming out to the RIGHT bound with red cord loops, red beads, a pair of little gold bells. Costume in deep luminous AMETHYST, ink black, orchid lilac, pale gold: flaring asymmetrical fitted high collar jacket over belted black athletic trousers, curved brocade panels woven with mauve chrysanthemum bursts, tiny warm red bullseye enamel pin on upper sleeve. Bold graphic silhouette. A matching purple silk scarf streams back over her shoulder.
Both hands in fitted black gloves. Her right hand on the picture LEFT, elbow bent at her side, is raised to chest height and curls around the golden upright carry ring of a gorgeous traditional small glowing scarlet paper lantern. A soft light inside the lantern illuminates its ribs and cut-paper peonies, tassel hangs down. Lantern to the left below and clear of her face. The other arm swings back low on picture right, hand naturally curled into a running fist. No fan, no extra masks, no real animals. Dynamic motion, intact wrists and shoulders, clean silhouette at the edges.
```

### 铜墙 · 鼓震千门

参照 `public/agent-copper.webp`，成品 `public/skin-copper.webp`。

```text
Design 铜墙 leading the night market's dragon drum procession. Keep mature adult male weathered face, powerful shoulders, swept-up silver white short hair, cheek scar, distinctive slim black sunglasses and bronze jaw plate. A bold three-quarter turn to picture RIGHT, downcast fierce expression just about to strike the drum, solid weight, visibly different pose. Behind his right shoulder at picture LEFT he raises a single wooden drumstick with red tied ribbon, held up in a clenched black gloved hand. His other gloved hand on picture RIGHT holds the second drumstick just above the drumhead at a different angle, mid percussion. Correct sticks gripped in the center, forearms never crossing face. A Chinese round waist drum, dark vermilion lacquer with big brass studs and taut cream leather top, slung diagonally at lower center by a single black leather strap across the chest. Small drum size, both legs visible below.
Outfit strongly different from the reference overcoat: rolled sleeves exposing muscular forearms, jet black satin martial arts vest with sleeveless high collar and burnished gold dragon embroidery curling across his chest, bronze-edged belt with transit token and charcoal wide leg trousers. Dark crimson knotted festival wrap at his waist with flying fabric tails, ivory and red embroidered brocade collar, arm wraps. A tiny red concentric target armband. Dramatic low perspective, upward gold lighting, power and elegance. No weapons, no suit or tie.
```

### 调度员 · 零点钟声

参照 `public/agent-dispatch.webp`，成品 `public/skin-dispatch.webp`。

```text
Costume redesign for 调度员, the adult female rail dispatcher coordinating a special midnight train. Her familiar chin-length tousled raven bob, scarlet eyes, one dark gold headset with a short boom microphone, natural composed and confident small smile, looking UP toward the upper picture LEFT (head turned 28 degrees to image left, face clear). New confident gesture: one hand gently touching the headset cup on the right of the image (her left), elbow out. Her other hand low at picture left raising an ornate small brass pocket watch with a midnight-blue enamel dial, visible slim gold clock hands pointing upward, watch chain linked to vest. Natural fingers. No tablet, stylus or hat. Her coat and hanging scarlet cords sweep dramatically towards the right.
Costume palette: snow white and luminous kingfisher cobalt-blue with peacock aqua accents. Snow-white short mantle over an elegant cobalt embroidered Chinese railway conductress tunic, fantasy gold epaulets, graceful flaring split fishtails, subtle peacock embroidery on the sleeve, red plum blossom hair comb set with glossy white pearls and two little red hanging knots. Narrow red scarf, polished brass closures and slim white belt, midnight pleated wide-leg trousers with gold side stripe. Distinct little red bullseye pin on upper arm. Her blue-and-gold outfit should read as festive luxury fashion at a glance. Delicate warm red light from lanterns at lower left.
```
