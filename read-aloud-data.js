/* Read Aloud Check: original passages written for this site, plus the vowel marks for every word in them.
   VOWEL_MARKS: (x) = short vowel, [x] = long vowel (a silent e is marked with its long vowel).
   Only stressed vowels that follow the short/long rules are marked. Words with other vowel sounds go in PLAIN_WORDS.
   After editing a passage, run: node tools/check-read-aloud.js */
const READ_ALOUD_NAMES = ["Jacob", "Gus", "Kim"]; // shown but never marked wrong: speech recognition often mishears names
const READ_ALOUD_PASSAGES = [
  {
    id: "ride", icon: "🚲", title: "Jacob's Big Ride", zh: "Jacob 騎車去",
    sentences: [
      ["Jacob has a red bike.","Jacob 有一台紅色腳踏車。"],
      ["He can ride it up the hill.","他能騎上小山坡。"],
      ["Mom says, \"Stay on this side of the street.\"","媽媽說：「待在街道的這一邊。」"],
      ["Jacob rides past a big dog.","Jacob 騎車經過一隻大狗。"],
      ["He rides past a man with a box.","他騎車經過一個拿著箱子的男人。"],
      ["A truck stops at the gate.","一輛卡車停在大門口。"],
      ["The men dig a wide hole.","工人們挖了一個很寬的洞。"],
      ["A crane lifts a pile of stones.","起重機吊起一堆石頭。"],
      ["\"That is so fun!\" says Jacob.","「真好玩！」Jacob 說。"],
      ["Jacob gets hot, so he stops to rest.","Jacob 覺得熱，所以停下來休息。"],
      ["He waves at the men and rides home.","他向工人們揮揮手，然後騎車回家。"],
      ["Mom has a cup of milk for him.","媽媽為他準備了一杯牛奶。"]
    ]
  },
  {
    id: "street", icon: "🚦", title: "Stop, Look, and Go!", zh: "停、看、走！",
    sentences: [
      ["The street is a busy place.","街道是個忙碌的地方。"],
      ["Cars, vans, and a big bus go by.","汽車、廂型車和一輛大公車開過去。"],
      ["Do not run!","不要跑！"],
      ["Stop at the white lines.","在白線前停下來。"],
      ["Look left, look right, and look left again.","看左邊，看右邊，再看一次左邊。"],
      ["Is the light red?","燈是紅色的嗎？"],
      ["Then you must wait.","那你一定要等。"],
      ["Is the light green?","燈是綠色的嗎？"],
      ["Check the street one more time.","再檢查一次街道。"],
      ["Hold Mom's hand and walk.","牽著媽媽的手走過去。"],
      ["Do not play with a phone when you cross.","過馬路時不要玩手機。"],
      ["Now you are safe on the other side!","現在你安全到對面了！"]
    ]
  },
  {
    id: "seeds", icon: "🌱", title: "A Box of Seeds", zh: "一盒種子",
    sentences: [
      ["Jacob and Mom have a box of seeds.","Jacob 和媽媽有一盒種子。"],
      ["\"Let's plant them in the mud,\" says Jacob.","「我們把種子種在泥土裡吧。」Jacob 說。"],
      ["The job is big, and the sun is hot.","這個工作很大，太陽又很熱。"],
      ["Jacob asks Gus and Kim to help.","Jacob 請 Gus 和 Kim 來幫忙。"],
      ["Gus digs ten holes with a spade.","Gus 用鏟子挖了十個洞。"],
      ["Kim drops a seed in each hole.","Kim 在每個洞裡放一顆種子。"],
      ["Jacob gets a cup and adds water.","Jacob 拿杯子來加水。"],
      ["\"When will they come up?\" asks Kim.","「它們什麼時候會長出來？」Kim 問。"],
      ["\"We must wait five weeks,\" says Mom.","「我們要等五個星期。」媽媽說。"],
      ["At last, they see green buds!","最後，他們看到綠色的芽了！"],
      ["They pick beans and make a big lunch.","他們摘豆子，做了一頓豐盛的午餐。"],
      ["It is fun to help a friend.","幫助朋友很開心。"]
    ]
  },
  {
    id: "band", icon: "🥁", title: "Tap, Tap, Shake!", zh: "敲敲搖搖樂隊",
    sentences: [
      ["It is a wet day, so Jacob cannot go out.","今天下雨，所以 Jacob 不能出去。"],
      ["\"I am sad,\" he says.","「我好難過。」他說。"],
      ["\"Let's make a band!\" says Dad.","「我們來組一個樂隊吧！」爸爸說。"],
      ["Dad taps on a pan.","爸爸敲著平底鍋。"],
      ["Mom hits a tin lid with a stick.","媽媽用棍子敲錫蓋。"],
      ["Jacob puts rice in a cup.","Jacob 把米放進杯子裡。"],
      ["He shakes it up and down.","他上下搖晃杯子。"],
      ["Tap, tap! Shake, shake!","敲、敲！搖、搖！"],
      ["The cat jumps off the rug.","貓咪從地毯上跳開。"],
      ["Grandma claps her hands and sings a tune.","奶奶拍著手，唱了一首曲子。"],
      ["\"What a fun song!\" says Mom.","「真是好玩的歌！」媽媽說。"],
      ["Now Jacob is glad that it is wet.","現在 Jacob 很高興今天下雨。"]
    ]
  }
];
const VOWEL_MARKS = `
(a)dds (a)m (a)nd (a)sks (a)t b(a)nd b[ea]ns b(i)g b[i]k[e] b(o)x b(u)ds b(u)s b[y] c(a)n c(a)nnot c(a)t ch(e)ck
cl(a)ps cr[a]n[e] cr(o)ss c(u)p d(a)d d[ay] d(i)g d(i)gs d(o)g dr(o)ps [ea]ch f[i]v[e] fr(ie)nd f(u)n g[a]t[e] g(e)ts
gl(a)d g[o] gr(a)ndma gr[ee]n G(u)s h(a)nd h(a)nds h(a)s h(a)ve h[e] h(e)lp h(i)ll h(i)m h(i)ts h[o]ld h[o]l[e]
h[o]l[e]s h[o]m[e] h(o)t [I] (i)n (i)s (i)t J[a]cob J[a]cob's j(o)b j(u)mps K(i)m l(a)st l(e)ft l(e)t's l(i)d l(i)fts
l[igh]t l[i]n[e]s l(u)nch m[a]k[e] m(a)n m(e)n m(i)lk m(o)m m(o)m's m(u)d m(u)st n(o)t (o)ff (o)n p(a)n p(a)st
ph[o]n[e] p(i)ck p[i]l[e] pl[a]c[e] pl(a)nt pl[ay] r(e)d r(e)st r[i]c[e] r[i]d[e] r[i]d[e]s r[igh]t r(u)g r(u)n s(a)d
s[a]f[e] s[ee] s[ee]d s[ee]ds sh[a]k[e] sh[a]k[e]s s[i]d[e] s(i)ngs s[o] s(o)ng sp[a]d[e] st[ay] st(i)ck st[o]n[e]s
st(o)p st(o)ps str[ee]t s(u)n t(a)p t(a)ps t(e)n th(a)t th(e)m th(e)n th[ey] th(i)s t[i]m[e] t(i)n tr(u)ck t[u]n[e]
(u)p v(a)ns w[ai]t w[a]v[e]s w[e] w[ee]ks w(e)t wh(e)n wh[i]t[e] w[i]d[e] w(i)ll w(i)th
`;
const PLAIN_WORDS = `
a again are busy cars come do down for her look more now of one other out puts says the to walk water what you
`;
