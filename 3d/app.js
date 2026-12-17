/* ZORG OS — demo build: state, cast, canned replies.
   النسخة دي تجريبية: مفيش أي مزوّد متصل، مفيش أي مفتاح، ومفيش أي طلب خارجي.
   كل رد بيرجع من محتوى جاهز (canned) وواضح عليه إنه محاكاة. */
(function(){
'use strict';

/* ---------------- cast: one desk, two rooms ---------------- */
const CAST=[
  {id:'pm',room:'a',first:'مريم',name:'مريم عبد الرحمن',role:'مديرة مشاريع',
   skin:'#E7C0A0',skinShade:'#D8A98A',hair:'#3B2A20',style:'bun',shirt:'#B4874F',trousers:'#2A2723',
   note:'بتفكك البريف وتوزّعه على الفريق كله، وبتراجع التسليم.',
   craft:'تاخد أي بريف، تفككه لمهام واضحة، وتوزعه على الفريق، وتكتب خطة تنفيذ بمواعيد.',
   chips:['قسّم شغل موقع مطعم على الفريق','خطة تنفيذ لهوية كافيه جديد','قسّم إطلاق منتج على الفريق']},
  {id:'ui',room:'a',first:'يوسف',name:'يوسف شاكر',role:'مصمم واجهات',
   skin:'#D9AC85',skinShade:'#C4936C',hair:'#241A14',style:'short',glasses:true,shirt:'#7FA9A0',trousers:'#26292B',
   note:'بيسلّم شاشة HTML جاهزة تفتح لوحدها.',
   craft:'شاشات ويب موبايل (390px) بـ HTML و CSS: هيدر، محتوى، أزرار، ألوان وخطوط عربية.',
   chips:['شاشة منيو لمطعم سمك','صفحة حجز لكافيه','شاشة رئيسية لتطبيق كاشير']},
  {id:'copy',room:'a',first:'سلمى',name:'سلمى فؤاد',role:'كاتبة محتوى',
   skin:'#C99B74',skinShade:'#B0835F',hair:'#2B1F19',style:'bun',hijab:'#3E5B54',shirt:'#A98BA8',trousers:'#2A2723',
   note:'نصوص جاهزة للنشر بلهجة مصرية.',
   craft:'نصوص عربية بلهجة مصرية للصفحات والإعلانات: عناوين، وصف، أزرار، كابشن سوشيال.',
   chips:['نصوص صفحة مطعم','كابشن إنستجرام لكافيه','نصوص إعلان ممول']},
  {id:'dev',room:'a',first:'كريم',name:'كريم منصور',role:'مطوّر',
   skin:'#A9744E',skinShade:'#8F5F3E',hair:'#1E1712',style:'buzz',beard:true,shirt:'#6E7F9B',trousers:'#242629',
   note:'كود HTML/CSS/JS شغال، مش وصف كود.',
   craft:'كود HTML/CSS/JS نضيف وشغال، وصفحة صغيرة تفاعلية تشتغل لوحدها.',
   chips:['فورم حجز بسيط','بلوك أسعار للموقع','عدّاد للعروض']},
  {id:'mkt',room:'a',first:'هشام',name:'هشام لطفي',role:'باحث ومسوّق',
   skin:'#EFCDB2',skinShade:'#DDB392',hair:'#33251C',style:'short',shirt:'#B4735A',trousers:'#2A2723',
   note:'بحب وخطط كامبينات، من غير ما يدخل على حساباتك.',
   craft:'بحب وخطط كامبينات: الجمهور، الرسالة، الأصول، الميزانية، القياس.',
   chips:['كامبين إطلاق لمطعم','خطة محتوى أسبوع','إعلان ممول لمشروع تصميم']},
  {id:'social',room:'b',first:'دينا',name:'دينا سامي',role:'سوشيال ميديا',
   skin:'#E3B896',skinShade:'#D0A17C',hair:'#2A1D17',style:'curly',shirt:'#8E7BB0',trousers:'#2A2723',
   note:'خطط وتقويم نشر. النشر نفسه محتاج ربط حساباتك.',
   craft:'خطط سوشيال كاملة: تقويم نشر أسبوعي، فكرة كل بوست، الكابشن، الهوك، الهاشتاجات.',
   chips:['خطة أسبوع لمطعم','تقويم إطلاق منتج','١٠ أفكار ريلز لكافيه']},
  {id:'replies',room:'b',first:'طارق',name:'طارق عادل',role:'ردود ورسايل',
   skin:'#C99B74',skinShade:'#B0835F',hair:'#241A12',style:'short',beard:true,shirt:'#5F8A86',trousers:'#26292B',
   note:'بيكتب الردود بس. مفيش إرسال ولا رد حقيقي من هنا.',
   inputs:[{k:'msg',label:'رسالة العميل',ph:'الصق رسالة أو كومنت العميل هنا'},{k:'tone',label:'نبرة البراند',ph:'مثال: ودود ومختصر، مصري بسيط'}],
   craft:'ردود جاهزة للنسخ على رسايل وكومنتات العملاء: استفسار سعر، اعتذار عن تأخير، تحويل للواتساب، رد على تقييم سلبي.',
   chips:['رد على استفسار سعر','اعتذار عن تأخير طلب','رد على كومنت سلبي']},
  {id:'images',room:'b',first:'لجين',name:'لجين مراد',role:'صور وبرومبتات',
   skin:'#EFCDB2',skinShade:'#DDB392',hair:'#3A2A20',style:'bun',shirt:'#C08A5E',trousers:'#2A2723',
   note:'بنسلّم برومبتات ومواصفات، مش صور مولّدة.',
   craft:'برومبتات صور دقيقة جاهزة للتنفيذ (إنجليزي) مع وصف عربي، والمقاسات، والأسلوب البصري، وبدائل.',
   chips:['برومبت صورة طبق رئيسي','برومبت بانر إعلان','برومبت هوية كافيه']},
  {id:'video',room:'b',first:'أدهم',name:'أدهم نبيل',role:'فيديو وسكربتات',
   skin:'#D9AC85',skinShade:'#C4936C',hair:'#1E1712',style:'short',glasses:true,shirt:'#7B8FA8',trousers:'#242629',
   note:'سكربتات وستوري بورد. توليد الفيديو مش مربوط في النسخة دي.',
   craft:'سكربتات فيديو قصير (ريلز/تيك توك): هوك في أول ٣ ثواني، مشاهد بتوقيت، كلام على الشاشة، وستوري بورد مكتوب.',
   chips:['ريلز ١٥ ث لمطعم','إعلان ٣٠ ث','ستوري بورد فيديو تعريفي']},
  {id:'auto',room:'b',first:'رامي',name:'رامي فتحي',role:'أوتوميشن',
   skin:'#A9744E',skinShade:'#8F5F3E',hair:'#241A14',style:'buzz',shirt:'#6F8A6A',trousers:'#242629',
   note:'سيناريوهات وخطوات تنفيذ. التشغيل الفعلي محتاج ربط الأدوات.',
   craft:'سيناريوهات أوتوميشن: الخطوات بالترتيب، الأدوات المطلوبة، الحقول، متى يتبعت إيه، وإيه اللي يحصل لو فشل.',
   chips:['أتمتة ردود واتساب','ربط فورم بحجز','تقرير أسبوعي أوتوماتيك']},
  {id:'web',room:'b',first:'مي',name:'مي حسن',role:'مواقع وتطبيقات',
   skin:'#E7C0A0',skinShade:'#D8A98A',hair:'#2B1F19',style:'bun',hijab:'#4A5F72',shirt:'#A8846A',trousers:'#2A2723',
   note:'بتبني صفحة أو تطبيق صغير كملف HTML شغال.',
   craft:'صفحة كاملة أو تطبيق صغير (حاسبة، لستة، فورم) كملف HTML واحد جاهز يفتح ويتجرب.',
   chips:['صفحة هبوط لمشروع','حاسبة أسعار','لستة طلبات للمطبخ']}
];

/* ---------------- canned replies ----------------
   المحتوى ده ثابت ومكتوب بإيد، ومش بيتولّد من أي موديل. */
const SIM='<i class="simtag">محاكاة</i>';

function clip(s,n){ s=String(s||'').replace(/\s+/g,' ').trim(); return s.length>n?s.slice(0,n-1)+'…':s; }
function clean(brief){ return clip(String(brief||'').replace(/^(قسّم|قسم)\s*(شغل)?:?\s*/,''),120); }

const CANNED={
  pm(b){ const q=clean(b);
    return {title:'خطة توزيع: '+clip(q,42),
      summary:'البريف اتفكك لـ٣ مهام على الفريق بترتيب تنفيذ ومواعيد',
      body:['## قراءة البريف','- المطلوب: '+q,'- المخرج النهائي: شغل جاهز يتسلّم لصاحب المشروع في ٣ أيام شغل.',
        '## التقسيم','1. **يوسف** — الشاشة الأساسية: هيدر، محتوى، أزرار، حالة فاضية. نص يوم.',
        '2. **سلمى** — نصوص الصفحة: العنوان، الوصف، أزرار الدعوة. نص يوم.',
        '3. **كريم** — الفورم والتفاعل: تحقق من الحقول، رسالة نجاح، تجربة على الموبايل. يوم.',
        '## الترتيب','- يوم ١: الشاشة والنصوص مع بعض.','- يوم ٢: الفورم والربط.','- يوم ٣: مراجعة على ٣٩٠px وتسليم.',
        '## المخاطر','- لو النصوص اتأخرت، الشاشة تتبني بأسامي مؤقتة وبتتبدل في ساعة.',
        '- الصور لسه مش متوفرة: بنستخدم بلوكات رمادية لحد ما تيجي.'].join('\n'),html:''}; },
  ui(b){ const q=clean(b);
    return {title:'شاشة جاهزة: '+clip(q,40),
      summary:'شاشة موبايل ٣٩٠px، هيدر وصور وصفوف أصناف وأزرار، HTML+CSS بس',
      body:['## اللي اتعمل','- شاشة واحدة بعرض ٣٩٠px، من غير أي مكتبة خارجية.','- هيدر ثابت فيه اسم المكان وحالة مفتوح/مقفول.',
        '- صفوف الأصناف: اسم، وصف سطر، سعر، زرار إضافة.','- شريط سفلي فيه الإجمالي وزرار الطلب.',
        '## قرارات التصميم','- خط عربي واضح، ألوان هادية، تباين كافي للنص الصغير.','- المسافات ١٢px بين الكروت و١٦px من الأطراف.',
        '## اللي ناقص','- صور الأصناف: مكانها محجوز بمربع رمادي.','- الأسعار والأسامي حقيقية لازم تتأكد من صاحب المشروع.'].join('\n'),
      html:'<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#0f1113;color:#f2ede6}header{padding:18px 16px;border-bottom:1px solid #23262b;display:flex;justify-content:space-between;align-items:center}h1{font-size:17px;margin:0;font-weight:600}header span{font-size:11px;color:#8cc6a2;border:1px solid #2c4a3c;border-radius:20px;padding:3px 9px}main{padding:14px 16px 90px}.row{display:flex;gap:12px;padding:12px;border:1px solid #23262b;border-radius:14px;margin-bottom:10px;align-items:center}.ph{width:54px;height:54px;border-radius:10px;background:#1b1e22;flex:0 0 auto}.txt{flex:1;min-width:0}.txt b{display:block;font-size:14px;margin-bottom:3px}.txt small{color:#9a958e;font-size:11.5px;line-height:1.5}.price{font-size:13px;color:#e8a45f;font-weight:600}footer{position:fixed;bottom:0;left:0;right:0;background:#15181c;border-top:1px solid #23262b;padding:12px 16px;display:flex;justify-content:space-between;align-items:center}footer b{font-size:14px}button{background:#e8a45f;color:#141110;border:0;border-radius:10px;padding:11px 18px;font-size:13px;font-weight:600}</style><header><h1>مطعم بحري</h1><span>مفتوح</span></header><main><div class="row"><div class="ph"></div><div class="txt"><b>طبق سمك مشوي</b><small>سمك بلدي طازة مع رز وصوص طحينة</small></div><span class="price">١٨٠ ج</span></div><div class="row"><div class="ph"></div><div class="txt"><b>جمبري بالثوم</b><small>جمبري وسط، ليمون، ثوم وزيت زيتون</small></div><span class="price">٢٤٠ ج</span></div><div class="row"><div class="ph"></div><div class="txt"><b>شوربة سيفود</b><small>شوربة سمك بالكريمة والتوابل</small></div><span class="price">٩٥ ج</span></div></main><footer><b>الإجمالي ٥١٥ ج</b><button>اطلب</button></footer></html>'}; },
  copy(b){ const q=clean(b);
    return {title:'نصوص: '+clip(q,42),
      summary:'عنوان ووصف وأزرار وكابشن، بلهجة مصرية جاهزة للنشر',
      body:['## العنوان','**'+clip(q,34)+' — من غير لف ودوران**','## الوصف',
        'بنعمل الشغل صح من أول مرة. تسليم في وقته، وسعر واضح من قبل ما نبدأ، ومفيش مفاجآت في الآخر.',
        '## الأزرار','- ابدأ دلوقتي','- شوف الشغل','- كلّمنا على واتساب',
        '## كابشن سوشيال','«اللي بيدور على شغل نظيف وسعره معروف، مكانه هنا. احنا بنشتغل مع ناس زيك.»',
        '## هاشتاجات','#مطعم #اسكندرية #اكل_بحر #توصيل',
        '## ملاحظة','- اللهجة مصرية بسيطة، مفيش فصحى تقيلة.','- كل نص أقصى طوله سطرين على الموبايل.'].join('\n'),html:''}; },
  dev(b){ const q=clean(b);
    return {title:'فورم جاهز: '+clip(q,40),
      summary:'فورم بتحقق من الحقول ورسالة نجاح، HTML/CSS/JS في ملف واحد',
      body:['## اللي اتعمل','- فورم فيه الاسم والموبايل والتاريخ وعدد الأفراد.','- تحقق من الحقول قبل الإرسال، ورسائل خطأ تحت كل حقل.',
        '- رسالة نجاح بعد الإرسال، والفورم بيتفضى.','- شغال على ٣٩٠px من غير أي مكتبة.',
        '## الكود','```html','<form id="f" novalidate>…</form>','```',
        '## ملاحظات','- الإرسال هنا محلي: مفيش سيرفر ولا رسالة بتطلع. ربطه بواتساب أو شيت بيتعمل في خطوة تانية.',
        '- التاريخ بيتقبل من النهاردة ورايح بس.'].join('\n'),
      html:'<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#0f1113;color:#f2ede6;padding:22px 16px}label{display:block;font-size:12px;color:#9a958e;margin:14px 0 6px}input{width:100%;box-sizing:border-box;background:#15181c;border:1px solid #2a2e34;border-radius:10px;padding:12px;color:#f2ede6;font-size:14px;font-family:inherit}input:focus{outline:0;border-color:#e8a45f}button{width:100%;margin-top:20px;background:#e8a45f;color:#141110;border:0;border-radius:11px;padding:13px;font-size:14px;font-weight:600;font-family:inherit}.err{color:#d98a7a;font-size:11px;margin-top:5px;min-height:14px}.ok{background:#16241d;border:1px solid #2c4a3c;color:#8cc6a2;padding:12px;border-radius:11px;font-size:13px;margin-top:14px;display:none}</style><h3 style="margin:0 0 4px;font-size:16px">حجز طاولة</h3><p style="margin:0;font-size:12px;color:#9a958e">اختار اليوم وعدد الأفراد</p><label>الاسم</label><input id="n" placeholder="اسمك"><div class="err" id="en"></div><label>الموبايل</label><input id="p" inputmode="tel" placeholder="01xxxxxxxxx"><div class="err" id="ep"></div><label>التاريخ</label><input id="d" type="date"><div class="err" id="ed"></div><label>عدد الأفراد</label><input id="g" inputmode="numeric" placeholder="2"><div class="err" id="eg"></div><button id="b">أكد الحجز</button><div class="ok" id="ok">تم تسجيل الحجز (محاكاة — مفيش رسالة اتبعتت).</div><script>var g=function(i){return document.getElementById(i)},today=new Date().toISOString().slice(0,10);g("d").min=today;g("b").onclick=function(){var bad=0;var set=function(i,m){g(i).textContent=m;if(m)bad++};set("en",g("n").value.trim().length<3?"اكتب اسم ٣ حروف على الأقل":"");set("ep",/^01\\d{9}$/.test(g("p").value.trim())?"":"رقم موبايل مصري ١١ رقم");set("ed",!g("d").value?"اختار التاريخ":g("d").value<today?"التاريخ فات":"");set("eg",!(+g("g").value>0)?"اكتب عدد الأفراد":"");if(bad)return;g("ok").style.display="block";["n","p","d","g"].forEach(function(i){g(i).value=""})}</script></html>'}; },
  mkt(b){ const q=clean(b);
    return {title:'خطة كامبين: '+clip(q,40),
      summary:'جمهور ورسالة وأصول وميزانية وقياس لمدة أسبوعين',
      body:['## الهدف','- '+q,'- هدف رقمي: ٤٠ محادثة واتساب في ١٤ يوم.',
        '## الجمهور','- سكان الإسكندرية، ٢٥–٤٥ سنة، مهتمين بالأكل البحري والمطاعم الجديدة.','- استثني: المتابعين الموجودين بالفعل.',
        '## الرسالة','- فكرة واحدة: الطزاجة والسعر الواضح.','- إثبات: صور من المطبخ، سعر الطبق مكتوب في الإعلان.',
        '## الأصول','- ٣ فيديوهات ١٥ ثانية، ٤ صور، ٢ كابشن، صفحة هبوط واحدة.',
        '## الميزانية','- ١٥٠ ج/يوم × ١٤ يوم = ٢١٠٠ ج. توزيع ٧٠٪ فيديو، ٣٠٪ صور.',
        '## القياس','- تكلفة المحادثة، نسبة الرد، أعلى ٣ إعلانات تفضل شغالة والباقي يتوقف يوم ٧.'].join('\n'),html:''}; },
  social(b){ const q=clean(b);
    return {title:'تقويم نشر أسبوعي: '+clip(q,36),
      summary:'٧ أيام، فكرة كل بوست وكابشن وهاشتاجات ونوع الميديا',
      body:['## التقويم','| اليوم | الفكرة | الميديا |','| --- | --- | --- |',
        '| السبت | كواليس المطبخ | ريلز ١٥ث |','| الحد | طبق الأسبوع | صورة |','| الاتنين | سؤال للجمهور | ستوري |',
        '| التلات | رأي عميل | صورة |','| الأربع | عرض محدود | ريلز |','| الخميس | قائمة الأسعار | كاروسيل |','| الجمعة | أجواء المكان | ريلز |',
        '## الكابشن (نموذج)','«الطبق اللي الكل بيسأل عليه. موجود النهاردة، والكمية محدودة.»','#اسكندرية #اكل_بحر #مطعم',
        '## الهوك','- أول ٣ ثواني: صوت التحمير والقرب من الطبق.','## ملاحظة','- النشر نفسه مش من هنا؛ ده تقويم جاهز للتنفيذ.'].join('\n'),html:''}; },
  replies(b){ const q=clean(b);
    return {title:'ردود جاهزة: '+clip(q,38),
      summary:'٣ ردود للنسخ: استفسار سعر، اعتذار عن تأخير، رد على تقييم',
      body:['## رد استفسار سعر','أهلاً بيك 🙏 الطبق الرئيسي من ١٨٠ لـ٢٤٠ ج، والطلب بياخد ٣٥ دقيقة تقريبًا. تحب أحجزلك؟',
        '## اعتذار عن تأخير','حقك علينا، الطلب اتأخر بسبب زحمة غير متوقعة. هنوصّله في أقرب وقت وخصم ١٠٪ على الطلب الجاي.',
        '## رد على تقييم سلبي','شكرًا إنك قلتلنا. اللي حصل مش مستوانا، وبنراجع المطبخ النهاردة. تحب نتواصل معاك على الخاص؟',
        '## نبرة','- قصير، مصري، من غير رسمية زيادة.','- اعتذار من غير مبررات طويلة.',
        '## ملاحظة','- دي ردود للنسخ. مفيش أي رسالة بتتبعت من الصفحة دي.'].join('\n'),html:''}; },
  images(b){ const q=clean(b);
    return {title:'برومبتات: '+clip(q,40),
      summary:'٣ برومبتات إنجليزي بمقاسات وأسلوب وبديلين',
      body:['## 1) صورة أساسية','```','editorial food photograph of a grilled sea bass plate, warm side light, 50mm lens, f/2.8, shallow depth of field, dark wooden table, linen napkin, steam visible, natural color grading, no text','```',
        'مقاس: ١٠٨٠×١٣٥٠. وصف عربي: طبق سمك مشوي بإضاءة جانبية دافية وخلفية خشب غامق.',
        '## 2) بانر إعلان','```','top-down flat lay, three seafood plates on dark stone, negative space on the left third for headline, soft directional light, muted teal and amber palette, commercial advertising style','```',
        'مقاس: ١٢٠٠×٦٢٨.',
        '## 3) هوية كافيه','```','minimal café interior, warm wood and matte black metal, morning light through large window, 35mm, calm atmosphere, no people, architectural photography','```',
        '## بدائل','- إضاءة نهارية بدل الصناعية.','- خلفية رخام فاتح بدل الخشب الغامق.',
        '## ملاحظة','- دي برومبتات نصية، مفيش صور اتولدت هنا.'].join('\n'),html:''}; },
  video(b){ const q=clean(b);
    return {title:'سكربت ريلز: '+clip(q,40),
      summary:'١٥ ثانية، ٤ مشاهد بهوك وكلام على الشاشة',
      body:['## الهوك (٠–٣ث)','صوت تحمير قريب، الشاشة سودا، نص: «ده اللي بيفرق».',
        '## المشاهد','1. ٠–٣ث: كلوز أب على الطبق وهو بيتقدم. كلام: «طازة النهاردة».',
        '2. ٣–٧ث: إيد بتضيف الصوص، لقطة من فوق. كلام: «صوص بيتعمل كل يوم».',
        '3. ٧–١١ث: الترابيزة كاملة من بعيد. كلام: «الكمية محدودة».',
        '4. ١١–١٥ث: لوجو + سعر + «اطلب دلوقتي».',
        '## ستوري بورد','- كادر رأسي ٩:١٦، إضاءة دافية، مونتاج سريع كل ٢ ثانية.',
        '## ملاحظة','- ده سكربت مكتوب؛ مفيش فيديو اتولد هنا.'].join('\n'),html:''}; },
  auto(b){ const q=clean(b);
    return {title:'سيناريو أوتوميشن: '+clip(q,36),
      summary:'٦ خطوات، الأدوات والحقول، والحل لو خطوة فشلت',
      body:['## الخطوات','1. تريجر: رسالة واتساب جديدة على رقم المطعم.',
        '2. فلتر: لو الرسالة فيها «حجز» كمّل، غير كده حوّلها لطارق.',
        '3. استخراج: الاسم، التاريخ، عدد الأفراد من نص الرسالة.',
        '4. تحقق: لو التاريخ فاضي، ابعت سؤال واحد وانتظر الرد ٣٠ دقيقة.',
        '5. تسجيل: صف جديد في شيت الحجوزات + رسالة تأكيد.',
        '6. تذكير: رسالة قبل الموعد بساعتين.',
        '## الحقول','name, phone, date, guests, source, status',
        '## لو فشلت خطوة','- فشل الاستخراج: حوّل لإنسان ومتعملش أي رد آلي.','- فشل التسجيل: احفظ نسخة في ملف احتياطي وبلّغ.',
        '## ملاحظة','- ده تصميم سيناريو؛ التنفيذ الفعلي محتاج ربط الأدوات والحسابات.'].join('\n'),html:''}; },
  web(b){ const q=clean(b);
    return {title:'أداة جاهزة: '+clip(q,40),
      summary:'حاسبة أسعار في ملف HTML واحد، شغالة على ٣٩٠px',
      body:['## اللي اتعمل','- حاسبة: نوع الشغل، عدد الصفحات، مدة التسليم.','- السعر بيتحدث فورًا مع كل تغيير، ومكتوب تفصيله.',
        '- زر «انسخ العرض» بينسخ نص جاهز للإرسال.','- كل حاجة في ملف واحد، مفيش أي طلب خارجي.',
        '## المعادلة','السعر = (عدد الصفحات × ٤٥٠) + (سرعة التسليم × ٦٠٠)','## ملاحظة','- الأرقام دي افتراضية؛ بتتبدل من أول سطرين في الكود.'].join('\n'),
      html:'<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#0f1113;color:#f2ede6;padding:22px 16px}label{display:block;font-size:12px;color:#9a958e;margin:16px 0 6px}input[type=range]{width:100%;accent-color:#e8a45f}select{width:100%;background:#15181c;border:1px solid #2a2e34;border-radius:10px;padding:11px;color:#f2ede6;font-size:14px;font-family:inherit}.big{font-size:30px;font-weight:600;color:#e8a45f;margin:18px 0 4px}.sub{font-size:11.5px;color:#9a958e;line-height:1.7}button{width:100%;margin-top:18px;background:#1b1e22;border:1px solid #2a2e34;color:#f2ede6;border-radius:11px;padding:12px;font-size:13px;font-family:inherit}</style><h3 style="margin:0;font-size:16px">حاسبة سعر المشروع</h3><p style="margin:4px 0 0;font-size:12px;color:#9a958e">حرّك واختار، السعر بيتحدث لوحده</p><label>عدد الصفحات: <b id="pv">4</b></label><input id="p" type="range" min="1" max="20" value="4"><label>التسليم</label><select id="s"><option value="0">عادي (١٠ أيام)</option><option value="1">سريع (٥ أيام)</option></select><div class="big" id="t">٢٦٠٠ ج</div><div class="sub" id="d"></div><button id="c">انسخ العرض</button><script>var g=function(i){return document.getElementById(i)},AR=function(n){return String(n).replace(/\\d/g,function(d){return"٠١٢٣٤٥٦٧٨٩"[d]})};function calc(){var p=+g("p").value,s=+g("s").value,t=p*450+s*600;g("pv").textContent=AR(p);g("t").textContent=AR(t)+" ج";g("d").textContent=AR(p)+" صفحة × ٤٥٠ ج"+(s?" + تسليم سريع ٦٠٠ ج":"");return t}g("p").oninput=calc;g("s").onchange=calc;g("c").onclick=function(){var t="العرض: "+AR(+g("p").value)+" صفحة، الإجمالي "+AR(calc())+" ج.";if(navigator.clipboard)navigator.clipboard.writeText(t);g("c").textContent="اتنسخ ✓";setTimeout(function(){g("c").textContent="انسخ العرض"},1600)};calc()</script></html>'}; }
};

function cannedFor(e,brief){
  const f=CANNED[e.id]||CANNED.copy;
  const j=f(brief)||{};
  return {title:j.title||'مخرج',summary:j.summary||'',body:j.body||'',html:j.html||''};
}

/* ---------------- state ---------------- */
const SKEY='zorg.os.demo.v2';
const OLDKEY='zorg.os.v1';
try{ localStorage.removeItem(OLDKEY); }catch(e){}   /* أي مفتاح قديم اتخزن قبل كده بيتشال من المتصفح */
let state=load();
function blank(){
  const team={};
  CAST.forEach(e=>{ team[e.id]={status:'idle',pct:0,task:null,artifacts:[]}; });
  return {team,feed:[],seq:1,seen:false};
}
function load(){
  try{
    const raw=localStorage.getItem(SKEY);
    if(!raw) return blank();
    const s=JSON.parse(raw), b=blank();
    s.team=s.team||{}; s.feed=s.feed||[]; s.seq=s.seq||1;
    CAST.forEach(e=>{ if(!s.team[e.id]) s.team[e.id]=b.team[e.id];
      if(s.team[e.id].status==='working'){ s.team[e.id].status='idle'; s.team[e.id].task=null; } });
    return s;
  }catch(e){ return blank(); }
}
function save(){ try{ localStorage.setItem(SKEY,JSON.stringify(state)); }catch(e){} }

function feedAdd(kind,empId,text){
  state.feed.unshift({id:'f'+(state.seq++),at:Date.now(),kind,empId,text});
  if(state.feed.length>60) state.feed.length=60;
  save(); emit('feed');
}
function emit(what,data){ window.dispatchEvent(new CustomEvent('office:'+what,{detail:data})); }
function wait(ms){ return new Promise(r=>setTimeout(r,ms)); }

/* ---------------- run (simulated) ---------------- */
async function runTask(id,brief){
  const e=CAST.find(c=>c.id===id); if(!e) return {ok:false,error:'مفيش موظف بالرقم ده'};
  const st=state.team[id];
  if(st.status==='working') return {ok:false,error:'مشغول دلوقتي'};
  st.status='working'; st.pct=8; st.task={title:clip(brief,90),brief,startedAt:Date.now()};
  feedAdd('start',id,'<b>'+e.first+'</b> بيكتب رد جاهز '+SIM+': '+esc(clip(brief,50)));
  emit('state'); save();
  for(const p of [28,54,80,94]){ await wait(360+Math.round(Math.random()*220)); st.pct=p; emit('state'); }
  const art=artifactFrom(e,cannedFor(e,brief),{ms:Date.now()-st.task.startedAt});
  st.artifacts.unshift(art); if(st.artifacts.length>8) st.artifacts.length=8;
  st.status='done'; st.pct=100; st.task=null;
  feedAdd('done',id,'<b>'+e.first+'</b> سلّم: '+esc(art.title)+' '+SIM);
  save(); emit('state'); emit('artifact',{id,art});
  setTimeout(()=>{ if(state.team[id].status==='done'){ state.team[id].status='idle'; save(); emit('state'); } },15000);
  return {ok:true,art};
}

async function runSplit(brief){
  const pm=CAST[0], st=state.team.pm;
  if(st.status==='working') return {ok:false,error:'مريم مشغولة دلوقتي'};
  st.status='working'; st.task={title:'تقسيم: '+clip(brief,60),brief,startedAt:Date.now()};
  feedAdd('start','pm','<b>مريم</b> بتفكك البريف وتوزّعه '+SIM);
  emit('state'); save();
  await wait(900);
  const q=clean(brief);
  const tasks=[
    {who:'ui',title:'شاشة أساسية',brief:'شاشة ٣٩٠px للبريف: '+q},
    {who:'copy',title:'نصوص الصفحة',brief:'عنوان ووصف وأزرار للبريف: '+q},
    {who:'dev',title:'فورم وتفاعل',brief:'فورم بتحقق ورسالة نجاح للبريف: '+q}
  ];
  st.status='idle'; st.task=null; st.pct=0;
  st.artifacts.unshift({id:'a'+(state.seq++),empId:'pm',kind:'plan',title:'خطة توزيع الشغل',
    summary:'٣ مهام على ٣ ديسكات بترتيب تنفيذ',sim:true,
    body:['## منطق التقسيم','- الشاشة والنصوص بيتعملوا مع بعض عشان النص يتحط في مكانه الحقيقي من الأول.',
      '- الفورم بعدهم عشان يشتغل على نفس التصميم.','','## المهام'].concat(
      tasks.map(t=>'- **'+((CAST.find(c=>c.id===t.who)||{}).first)+'**: '+t.title+' — '+t.brief)).join('\n'),
    html:'',at:Date.now(),ms:900});
  if(st.artifacts.length>8) st.artifacts.length=8;
  feedAdd('plan','pm','<b>مريم</b> قسّمت الشغل على '+tasks.length+' مهام '+SIM);
  save(); emit('state'); emit('plan',{plan:{plan:'تقسيم محاكاة'},tasks});
  for(const t of tasks){ await runTask(t.who,t.brief||t.title); }
  return {ok:true,tasks};
}

/* ---------------- helpers ---------------- */
function artifactFrom(e,json,meta){
  return {id:'a'+(state.seq++),empId:e.id,title:json.title||'مخرج جديد',summary:json.summary||'',
    body:json.body||'',html:(json.html||'').trim(),at:Date.now(),sim:true,ms:(meta&&meta.ms)||0};
}
function parseJSON(text){
  let t=(text||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
  const a=t.indexOf('{'), b=t.lastIndexOf('}');
  if(a>-1&&b>a) t=t.slice(a,b+1);
  try{ return JSON.parse(t); }catch(e){ throw new Error('الرد مش JSON صالح'); }
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* ---------------- public ---------------- */
window.Office={CAST,state,save,runTask,runSplit,feedAdd,esc,emit,parseJSON,clip,SIM,
  reset(){ localStorage.removeItem(SKEY); state=blank(); save(); emit('state'); emit('feed'); }
};
})();
