/* ZORG OS — state, cast, provider registry, task runner (free-tier first) */
(function(){
'use strict';

/* ---------------- cast: one desk, one model, two rooms ---------------- */
const CAST=[
  {id:'pm',room:'a',first:'مريم',name:'مريم عبد الرحمن',role:'مديرة مشاريع',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#E7C0A0',skinShade:'#D8A98A',hair:'#3B2A20',style:'bun',shirt:'#B4874F',trousers:'#2A2723',
   note:'بتفكك البريف وتوزّعه على الفريق كله، وبتراجع التسليم.',
   craft:'تاخد أي بريف، تفككه لمهام واضحة، وتوزعه على الفريق (مصمم، كاتب، مطوّر، سوشيال، ردود، صور، فيديو، أوتوميشن، مواقع)، وتكتب خطة تنفيذ بمواعيد.',
   chips:['قسّم شغل موقع مطعم على الفريق','خطة تنفيذ لهوية كافيه جديد','قسّم إطلاق منتج على الفريق']},
  {id:'ui',room:'a',first:'يوسف',name:'يوسف شاكر',role:'مصمم واجهات',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#D9AC85',skinShade:'#C4936C',hair:'#241A14',style:'short',glasses:true,shirt:'#7FA9A0',trousers:'#26292B',
   note:'بيسلّم شاشة HTML حقيقية تفتح لوحدها.',
   craft:'تعمل شاشات ويب موبايل (390px) بـ HTML و CSS inline. شغلك لازم يبان حقيقي: هيدر، محتوى، أزرار، ألوان وخطوط عربية.',
   chips:['شاشة منيو لمطعم سمك','صفحة حجز لكافيه','شاشة رئيسية لتطبيق كاشير']},
  {id:'copy',room:'a',first:'سلمى',name:'سلمى فؤاد',role:'كاتبة محتوى',provider:'gemini',model:'gemini-2.5-flash-lite',
   skin:'#C99B74',skinShade:'#B0835F',hair:'#2B1F19',style:'bun',hijab:'#3E5B54',shirt:'#A98BA8',trousers:'#2A2723',
   note:'نصوص جاهزة للنشر بلهجة مصرية.',
   craft:'تكتب نصوص عربية بلهجة مصرية للصفحات والإعلانات: عناوين، وصف، أزرار، كابشن سوشيال. نصوص جاهزة للنشر.',
   chips:['نصوص صفحة مطعم','كابشن إنستجرام لكافيه','نصوص إعلان ممول']},
  {id:'dev',room:'a',first:'كريم',name:'كريم منصور',role:'مطوّر',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#A9744E',skinShade:'#8F5F3E',hair:'#1E1712',style:'buzz',beard:true,shirt:'#6E7F9B',trousers:'#242629',
   note:'كود HTML/CSS/JS شغال، مش وصف كود.',
   craft:'تكتب كود HTML/CSS/JS نضيف وشغال. لما تحتاج تعمل حاجة تفاعلية، اعملها كصفحة HTML كاملة صغيرة تشتغل لوحدها.',
   chips:['فورم حجز بسيط','بلوك أسعار للموقع','عدّاد للعروض']},
  {id:'mkt',room:'a',first:'هشام',name:'هشام لطفي',role:'باحث ومسوّق',provider:'gemini',model:'gemini-2.5-flash-lite',
   skin:'#EFCDB2',skinShade:'#DDB392',hair:'#33251C',style:'short',shirt:'#B4735A',trousers:'#2A2723',
   note:'بحب وخطط كامبينات، من غير ما يدخل على حساباتك.',
   craft:'يبحث ويخطط كامبينات: الجمهور، الرسالة، الأصول، الميزانية، القياس.',
   chips:['كامبين إطلاق لمطعم','خطة محتوى أسبوع','إعلان ممول لمشروع تصميم']},

  {id:'social',room:'b',first:'دينا',name:'دينا سامي',role:'سوشيال ميديا',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#E3B896',skinShade:'#D0A17C',hair:'#2A1D17',style:'curly',shirt:'#8E7BB0',trousers:'#2A2723',
   note:'خطط وتقويم نشر. النشر نفسه محتاج ربط حساباتك.',
   craft:'تعمل خطط سوشيال كاملة: تقويم نشر أسبوعي، فكرة كل بوست، الكابشن، الهوك، الهاشتاجات، ونوع الميديا المطلوب لكل يوم.',
   chips:['خطة أسبوع لمطعم','تقويم إطلاق منتج','١٠ أفكار ريلز لكافيه']},
  {id:'replies',room:'b',first:'طارق',name:'طارق عادل',role:'ردود ورسايل',provider:'gemini',model:'gemini-2.5-flash-lite',
   skin:'#C99B74',skinShade:'#B0835F',hair:'#241A12',style:'short',beard:true,shirt:'#5F8A86',trousers:'#26292B',
   note:'بيكتب الردود بس. مفيش إرسال ولا رد حقيقي من هنا.',
   inputs:[{k:'msg',label:'رسالة العميل',ph:'الصق رسالة أو كومنت العميل هنا'},{k:'tone',label:'نبرة البراند',ph:'مثال: ودود ومختصر، مصري بسيط'}],
   craft:'تكتب ردود جاهزة للنسخ على رسايل وكومنتات العملاء: رد على استفسار سعر، اعتذار عن تأخير، تحويل للواتساب، رد على تقييم سلبي.',
   chips:['رد على استفسار سعر','اعتذار عن تأخير طلب','رد على كومنت سلبي']},
  {id:'images',room:'b',first:'لجين',name:'لجين مراد',role:'صور وبرومبتات',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#EFCDB2',skinShade:'#DDB392',hair:'#3A2A20',style:'bun',shirt:'#C08A5E',trousers:'#2A2723',
   note:'المفتاح الحالي نصي: بيسلّم برومبتات ومواصفات، مش صور مولّدة.',
   craft:'تكتب برومبتات صور دقيقة جاهزة للتنفيذ (إنجليزي) مع وصف عربي، والمقاسات، والأسلوب البصري، وبدائل لو النتيجة مش عاجبة.',
   chips:['برومبت صورة طبق رئيسي','برومبت بانر إعلان','برومبت هوية كافيه']},
  {id:'video',room:'b',first:'أدهم',name:'أدهم نبيل',role:'فيديو وسكربتات',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#D9AC85',skinShade:'#C4936C',hair:'#1E1712',style:'short',glasses:true,shirt:'#7B8FA8',trousers:'#242629',
   note:'سكربتات وستوري بورد. توليد الفيديو مش مربوط في النسخة دي.',
   craft:'تكتب سكربتات فيديو قصير (ريلز/تيك توك): هوك في أول ٣ ثواني، مشاهد بتوقيت، كلام على الشاشة، وستوري بورد مكتوب.',
   chips:['ريلز ١٥ ث لمطعم','إعلان ٣٠ ث','ستوري بورد فيديو تعريفي']},
  {id:'auto',room:'b',first:'رامي',name:'رامي فتحي',role:'أوتوميشن',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#A9744E',skinShade:'#8F5F3E',hair:'#241A14',style:'buzz',shirt:'#6F8A6A',trousers:'#242629',
   note:'سيناريوهات وخطوات تنفيذ. التشغيل الفعلي محتاج ربط الأدوات.',
   craft:'تصمم سيناريوهات أوتوميشن: الخطوات بالترتيب، الأدوات المطلوبة، الحقول، متى يتبعت إيه، وإيه اللي يحصل لو فشل.',
   chips:['أتمتة ردود واتساب','ربط فورم بحجز','تقرير أسبوعي أوتوماتيك']},
  {id:'web',room:'b',first:'مي',name:'مي حسن',role:'مواقع وتطبيقات',provider:'gemini',model:'gemini-2.5-flash',
   skin:'#E7C0A0',skinShade:'#D8A98A',hair:'#2B1F19',style:'bun',hijab:'#4A5F72',shirt:'#A8846A',trousers:'#2A2723',
   note:'بتبني صفحة أو تطبيق صغير كملف HTML شغال.',
   craft:'تبني صفحة كاملة أو تطبيق صغير (حاسبة، لستة، فورم) كملف HTML واحد بستايل inline وشغل JS بسيط، جاهز يفتح ويتجرب.',
   chips:['صفحة هبوط لمشروع','حاسبة أسعار','لستة طلبات للمطبخ']}
];

/* ---------------- provider registry ----------------
   كل مزوّد له دالة run و listModels. عشان تضيف مزوّد: ضيف كائن هنا. */
const PROVIDERS={
  gemini:{
    label:'Google · Gemini',short:'Gemini',kind:'gemini',base:'https://generativelanguage.googleapis.com',
    keyUrl:'https://aistudio.google.com/apikey',keyName:'GEMINI_API_KEY',model:'gemini-2.5-flash',
    free:true,freeNote:'مفتاح مجاني من AI Studio — حد في الدقيقة وحد يومي',
    limitsUrl:'https://ai.google.dev/gemini-api/docs/rate-limits',
    async run(o){
      const url=o.base.replace(/\/$/,'')+'/v1beta/models/'+encodeURIComponent(o.model)+':generateContent?key='+encodeURIComponent(o.key);
      const gc={temperature:0.75,maxOutputTokens:4096};
      if(/^gemini-2\.5/.test(o.model)) gc.thinkingConfig={thinkingBudget:0};
      if(o.json){ gc.responseMimeType='application/json'; if(o.schema) gc.responseSchema=o.schema; }
      const r=await fetch(url,{method:'POST',signal:o.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({system_instruction:{parts:[{text:o.system}]},contents:[{role:'user',parts:[{text:o.user}]}],generationConfig:gc})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,j.error&&j.error.message);
      const cand=(j.candidates||[])[0]||{};
      const text=((cand.content&&cand.content.parts)||[]).map(p=>p.text||'').join('');
      if(!text) throw new Error('رد فاضي من Gemini'+(cand.finishReason?' ('+cand.finishReason+')':''));
      return {text,model:j.modelVersion||o.model,usage:j.usageMetadata};
    },
    async listModels(o){
      const r=await fetch(o.base.replace(/\/$/,'')+'/v1beta/models?key='+encodeURIComponent(o.key)+'&pageSize=200',{signal:o.signal});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,j.error&&j.error.message);
      return (j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>(m.name||'').replace(/^models\//,''));
    }
  },
  openrouter:{
    label:'OpenRouter · موديلات مجانية',short:'OpenRouter',kind:'openai',base:'https://openrouter.ai/api/v1',
    keyUrl:'https://openrouter.ai/keys',keyName:'OPENROUTER_API_KEY',model:'openrouter/free',
    free:true,freeNote:'مفتاح واحد يفتح موديلات مجانية كتير، ومنهم راوتر مجاني بيختار لوحده',
    limitsUrl:'https://openrouter.ai/docs/api-reference/limits',
    async run(o){
      const r=await fetch(o.base.replace(/\/$/,'')+'/chat/completions',{method:'POST',signal:o.signal,
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+o.key,
          'HTTP-Referer':'https://zorg.local','X-Title':'ZORG OS'},
        body:JSON.stringify({model:o.model,temperature:0.75,max_tokens:4096,
          response_format:o.json?{type:'json_object'}:undefined,
          messages:[{role:'system',content:o.system},{role:'user',content:o.user}]})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,(j.error&&j.error.message)||('HTTP '+r.status));
      const text=(((j.choices||[])[0]||{}).message||{}).content||'';
      if(!text) throw new Error('رد فاضي من OpenRouter');
      return {text,model:j.model||o.model,usage:j.usage};
    },
    /* لستة الموديلات المجانية متاحة من غير مفتاح */
    async listModels(o){
      const r=await fetch((o.base||'https://openrouter.ai/api/v1').replace(/\/$/,'')+'/models',{signal:o.signal});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,'مش عارف أجيب لستة الموديلات');
      return (j.data||[]).filter(m=>{ const p=m.pricing||{}; return Number(p.prompt)===0&&Number(p.completion)===0; })
        .map(m=>m.id).sort();
    }
  },
  openai:{
    label:'OpenAI · ChatGPT',short:'ChatGPT',kind:'openai',base:'https://api.openai.com/v1',paid:true,
    keyUrl:'https://platform.openai.com/api-keys',keyName:'OPENAI_API_KEY',model:'gpt-4o-mini',
    async run(o){
      const r=await fetch(o.base.replace(/\/$/,'')+'/chat/completions',{method:'POST',signal:o.signal,
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+o.key},
        body:JSON.stringify({model:o.model,temperature:0.75,max_tokens:4096,
          response_format:o.json?{type:'json_object'}:undefined,
          messages:[{role:'system',content:o.system},{role:'user',content:o.user}]})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,(j.error&&j.error.message)||('HTTP '+r.status));
      const text=(((j.choices||[])[0]||{}).message||{}).content||'';
      if(!text) throw new Error('رد فاضي من OpenAI');
      return {text,model:j.model||o.model,usage:j.usage};
    },
    async listModels(o){
      const r=await fetch(o.base.replace(/\/$/,'')+'/models',{signal:o.signal,headers:{Authorization:'Bearer '+o.key}});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,(j.error&&j.error.message)||('HTTP '+r.status));
      return (j.data||[]).map(m=>m.id).sort();
    }
  },
  anthropic:{
    label:'Anthropic · Claude',short:'Claude',kind:'messages',base:'https://api.anthropic.com',paid:true,
    keyUrl:'https://console.anthropic.com/settings/keys',keyName:'ANTHROPIC_API_KEY',model:'claude-sonnet-4-5',
    async run(o){
      const r=await fetch(o.base.replace(/\/$/,'')+'/v1/messages',{method:'POST',signal:o.signal,
        headers:{'Content-Type':'application/json','x-api-key':o.key,'anthropic-version':'2023-06-01',
          'anthropic-dangerous-direct-browser-access':'true'},
        body:JSON.stringify({model:o.model,max_tokens:4096,system:o.system,
          messages:[{role:'user',content:o.user+(o.json?'\n\nرجّع JSON بس من غير أي كلام قبله أو بعده.':'')}]})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,(j.error&&j.error.message)||('HTTP '+r.status));
      const text=(j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');
      if(!text) throw new Error('رد فاضي من Claude');
      return {text,model:j.model||o.model,usage:j.usage};
    },
    async listModels(o){
      const r=await fetch(o.base.replace(/\/$/,'')+'/v1/models?limit=100',{signal:o.signal,
        headers:{'x-api-key':o.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'}});
      const j=await r.json().catch(()=>({}));
      if(!r.ok) throw httpErr(r.status,j,(j.error&&j.error.message)||('HTTP '+r.status));
      return (j.data||[]).map(m=>m.id);
    }
  },
  meta:{
    label:'Meta · Muse',short:'Muse',kind:'openai',base:'https://api.meta.ai/v1',paid:true,
    keyUrl:'https://dev.meta.ai',keyName:'MODEL_API_KEY',model:'muse-spark-1.3',
    async run(o){ return PROVIDERS.openai.run(o); },
    async listModels(o){ return PROVIDERS.openai.listModels(o); }
  },
  manus:{
    label:'Manus · وكيل في الخلفية',short:'Manus',kind:'manus',base:'https://api.manus.ai',paid:true,
    keyUrl:'https://open.manus.ai',keyName:'MANUS_API_KEY',model:'manus',slow:true,
    async run(o){
      const H={'Content-Type':'application/json','x-manus-api-key':o.key};
      const base=o.base.replace(/\/$/,'');
      const create=await fetch(base+'/v2/task.create',{method:'POST',signal:o.signal,headers:H,
        body:JSON.stringify({message:{content:o.system+'\n\n'+o.user}})});
      const cj=await create.json().catch(()=>({}));
      if(!create.ok||cj.ok===false) throw httpErr(create.status,cj,((cj.error||{}).message)||('HTTP '+create.status));
      const taskId=cj.task_id||(cj.data&&cj.data.task_id);
      if(!taskId) throw new Error('Manus مرجّعش task_id');
      if(o.onTask) o.onTask(taskId);
      const started=Date.now();
      while(Date.now()-started<8*60*1000){
        await new Promise(r=>setTimeout(r,6000));
        if(o.signal&&o.signal.aborted) throw new Error('اتلغى');
        const q=await fetch(base+'/v2/task.listMessages?task_id='+encodeURIComponent(taskId)+'&order=desc&limit=20',{headers:H,signal:o.signal});
        const qj=await q.json().catch(()=>({}));
        const arr=qj.data||qj.messages||[];
        let status=null,text=null;
        arr.forEach(m=>{
          if(m.type==='status_update'&&m.status_update) status=m.status_update.agent_status;
          if(m.type==='assistant_message'&&m.assistant_message) text=m.assistant_message.content||text;
        });
        if(o.onProgress) o.onProgress({status,elapsed:Date.now()-started,taskId});
        if(status==='error') throw new Error('مانوس رجّع خطأ في التاسك');
        if(status==='stopped'&&text) return {text,model:'manus',usage:{taskId}};
        if(status==='waiting') throw new Error('مانوس مستني تأكيد — افتح التاسك في Manus');
      }
      throw new Error('مانوس خد أكتر من ٨ دقايق');
    },
    async listModels(){ return ['manus']; }
  }
};

/* ---------------- prompts ---------------- */
const OUT_SCHEMA={type:'OBJECT',properties:{
  title:{type:'STRING'},summary:{type:'STRING'},body:{type:'STRING'},html:{type:'STRING'}
},required:['title','summary','body']};
const SPLIT_SCHEMA={type:'OBJECT',properties:{
  plan:{type:'STRING'},
  tasks:{type:'ARRAY',items:{type:'OBJECT',properties:{
    who:{type:'STRING',enum:['ui','copy','dev','mkt','social','replies','images','video','auto','web']},
    title:{type:'STRING'},brief:{type:'STRING'}
  },required:['who','title','brief']}}
},required:['plan','tasks']};

const EXTRA={
  replies:'انت بتكتب ردود جاهزة للنسخ بس. متقولش أبدًا انك بعتت أو رديت على حد. لو الطلب انك تبعت فعلًا، قول بصراحة إن ده محتاج ربط حساب إنستجرام/واتساب من إعدادات المكتب، وده شغل تاني.',
  images:'المزوّد المتاح نصي، فمفيش توليد صور. متقولش انك ولّدت صورة. سلّم برومبتات إنجليزي دقيقة (إضاءة، كادر، عدسة، ستايل) + وصف عربي + المقاسات + بديلين لو النتيجة مش عاجبة.',
  video:'مفيش توليد فيديو. متقولش انك ولّدت فيديو. سلّم سكربت بتوقيتات، الهوك، الكلام على الشاشة، وستوري بورد مكتوب لكل مشهد.',
  social:'سلّم تقويم نشر واضح (يوم/فكرة/كابشن/هاشتاجات/نوع الميديا). النشر نفسه مش من هنا، متدعيش انك نشرت.',
  auto:'سلّم سيناريو مرقّم بالأدوات والحقول وشروط التشغيل والحل لو خطوة فشلت. التنفيذ الفعلي محتاج ربط الأدوات، قولها لو اتطلب تشغيل حقيقي.',
  web:'حقل html لازم فيه صفحة كاملة تشتغل لوحدها وتعمل اللي اتطلب منها فعلاً (فورم، حاسبة، لستة) بجافاسكريبت بسيط.'
};
function systemFor(e){
  const htmlRule=(e.id==='ui'||e.id==='dev'||e.id==='web')
    ? 'حقل html: صفحة HTML كاملة صغيرة (مقاس موبايل 390px) بستايل inline داخل <style>، عربي RTL، خط system-ui، ألوان هادية. لازم تفتح وتشتغل لوحدها من غير أي ملفات خارجية أو سكربت من النت.'
    : 'حقل html: سيبه فاضي "".';
  return [
    'انت '+e.name+'، '+e.role+' في ZORG Media: استوديو صغير للتصميم وتطوير المواقع والتطبيقات في الإسكندرية، صاحبه نور.',
    'شغلك: '+e.craft,
    'المطلوب منك بريف من صاحب المكتب. رجّع شغل نهائي جاهز للاستخدام، مش كلام عن الشغل ومش أسئلة.',
    'قواعد: عربي مصري بسيط في الكلام. حقل body: الشغل نفسه بصيغة ماركداون منظم (عناوين قصيرة، نقاط، تفاصيل قابلة للتنفيذ). متقولش انك موديل أو AI ومتسألش أسئلة، اختار وقرر.',
    htmlRule,
    EXTRA[e.id]||'',
    'الرد لازم يكون JSON فيه: title (عنوان قصير للمخرج)، summary (سطر واحد يشرح اللي اتعمل)، body (الشغل كامل)، html.'
  ].filter(Boolean).join('\n');
}
function splitSystem(){
  return [
    'انت مريم، مدير المشاريع في ZORG Media (تصميم وتطوير مواقع وتطبيقات، الإسكندرية).',
    'الفريق: ui = يوسف مصمم واجهات (شاشات HTML/CSS) · copy = سلمى كاتبة محتوى (نصوص) · dev = كريم مطوّر (كود) · mkt = هشام باحث ومسوّق (خطط كامبين) · social = دينا سوشيال ميديا (تقويم وكابشنات) · replies = طارق ردود ورسايل · images = لجين برومبتات صور · video = أدهم سكربتات فيديو · auto = رامي أوتوميشن · web = مي مواقع وتطبيقات صغيرة.',
    'اختار من الفريق اللي يخدم البريف فعلًا، ومش لازم تستخدمهم كلهم.',
    'صاحب المكتب هيديك بريف. فككه لـ 2 إلى 4 مهام، كل مهمة لمين بالظبط من الأربعة، وكل مهمة واضحة ومستقلة وينفع تتنفذ لوحدها.',
    'plan: سطرين عن منطق التقسيم. كل brief: جملة أو جملتين فيهم تفاصيل كفاية إن الموظف ينفذ من غير ما يسأل.',
    'الرد JSON بس: {"plan": "...", "tasks":[{"who":"ui","title":"...","brief":"..."}]}'
  ].join('\n');
}

/* ---------------- state ---------------- */
const SKEY='zorg.os.v1';
let state=load();
function blank(){
  const team={},providerOf={},modelOf={};
  CAST.forEach(e=>{ team[e.id]={status:'idle',pct:0,task:null,artifacts:[],queue:[]}; providerOf[e.id]=e.provider; modelOf[e.id]=e.model; });
  return {team,feed:[],settings:{keys:{},providerOf,modelOf,baseOf:{}},usage:{},seq:1,seen:false,pendingFirst:null};
}
function load(){
  try{
    const raw=localStorage.getItem(SKEY);
    if(!raw) return blank();
    const s=JSON.parse(raw), b=blank();
    s.settings=s.settings||{};
    ['keys','providerOf','modelOf','baseOf'].forEach(k=>{ s.settings[k]=Object.assign({},b.settings[k],s.settings[k]||{}); });
    s.usage=s.usage||{}; s.feed=s.feed||[]; s.seq=s.seq||1;
    CAST.forEach(e=>{ s.team=s.team||{}; if(!s.team[e.id]) s.team[e.id]={status:'idle',pct:0,task:null,artifacts:[],queue:[]};
      if(!s.team[e.id].queue) s.team[e.id].queue=[];
      if(s.team[e.id].status==='working'){ s.team[e.id].status='idle'; s.team[e.id].task=null; } });
    return s;
  }catch(e){ return blank(); }
}
function save(){ try{ localStorage.setItem(SKEY,JSON.stringify(state)); }catch(e){} }

function providerOf(e){ return PROVIDERS[state.settings.providerOf[e.id]||e.provider]||PROVIDERS.gemini; }
function provId(e){ return state.settings.providerOf[e.id]||e.provider; }
function keyOf(e){ return (state.settings.keys[provId(e)]||'').trim(); }
function modelOf(e){ return (state.settings.modelOf[e.id]||'').trim()||providerOf(e).model; }
function baseOf(e){ const p=provId(e); return (state.settings.baseOf[p]||'').trim()||PROVIDERS[p].base; }
function ready(e){ return !!keyOf(e); }
function usageOf(pid){ const u=state.usage[pid]; const today=new Date().toISOString().slice(0,10);
  return (u&&u.day===today)?u.n:0; }

function feedAdd(kind,empId,text){
  state.feed.unshift({id:'f'+(state.seq++),at:Date.now(),kind,empId,text});
  if(state.feed.length>60) state.feed.length=60;
  save(); emit('feed');
}
function emit(what,data){ window.dispatchEvent(new CustomEvent('office:'+what,{detail:data})); }

/* ---------------- one call at a time per key ---------------- */
const chains={};
function chain(pid,fn){
  const prev=chains[pid]||Promise.resolve();
  const run=prev.then(fn);
  chains[pid]=run.then(()=>new Promise(r=>setTimeout(r,1400)),()=>new Promise(r=>setTimeout(r,1400)));
  return run;
}
function httpErr(status,j,msg){
  const e=new Error(msg||('HTTP '+status)); e.status=status; e.body=j||null;
  const raw=JSON.stringify(j||{});
  const m=raw.match(/retry[^0-9]{0,20}(\d+)/i);
  if(m) e.retryAfter=parseInt(m[1],10);
  return e;
}
function isLimit(e){
  const s=(e&&e.status)||0, m=((e&&e.message)||'')+' '+JSON.stringify((e&&e.body)||{});
  return s===429||/quota|rate.?limit|RESOURCE_EXHAUSTED|too many requests|exceeded/i.test(m);
}
function bump(pid){ const today=new Date().toISOString().slice(0,10);
  if(!state.usage[pid]||state.usage[pid].day!==today) state.usage[pid]={day:today,n:0};
  state.usage[pid].n++; save(); }

/* ---------------- run ---------------- */
async function runTask(id,brief){
  const e=CAST.find(c=>c.id===id); if(!e) return {ok:false,error:'مفيش موظف بالرقم ده'};
  const st=state.team[id];
  if(!ready(e)){
    state.pendingFirst={id,brief,at:Date.now()};
    feedAdd('error',id,'<b>'+e.first+'</b> محتاج مفتاح '+providerOf(e).short+' — البريف اتحفظ وهيبدأ أول ما تحط المفتاح');
    save(); emit('state');
    return {ok:false,needsKey:providerOf(e).short};
  }
  if(st.status==='working'){
    if(st.queue.length>=3) return {ok:false,error:'الطابور مليان'};
    st.queue.push({brief,at:Date.now()}); save(); emit('state');
    feedAdd('note',id,'<b>'+e.first+'</b> مشغول — البريف دخل الطابور ('+st.queue.length+')');
    return {ok:true,queued:true};
  }
  return execTask(e,brief);
}

async function execTask(e,brief){
  const id=e.id, st=state.team[id], prov=providerOf(e), pid=provId(e);
  st.status='working'; st.limited=null; st.task={title:brief.slice(0,90),brief,startedAt:Date.now()}; st.pct=10;
  feedAdd('start',id,'<b>'+e.first+'</b> ('+prov.short+') بدأ: '+esc(brief.slice(0,55)));
  emit('state'); save();

  const t0=Date.now(), ctrl=new AbortController();
  const hard=prov.slow?8.5*60*1000:150000;
  const timer=setTimeout(()=>ctrl.abort(),hard);
  let noteAt=0;
  try{
    const res=await chain(pid,()=>{ bump(pid); return prov.run({
      key:keyOf(e),model:modelOf(e),base:baseOf(e),system:systemFor(e),
      user:'البريف: '+brief+'\n\nنفّذ دلوقتي ورجّع الشغل النهائي في JSON.',json:true,schema:OUT_SCHEMA,signal:ctrl.signal,
      onTask:tid=>feedAdd('note',id,'<b>'+e.first+'</b> فتح تاسك: '+esc(String(tid).slice(0,16))),
      onProgress:p=>{ if(Date.now()-noteAt>45000){ noteAt=Date.now(); st.pct=Math.min(88,25+Math.round(p.elapsed/6000)*4); emit('state'); } }
    });});
    clearTimeout(timer);
    const art=artifactFrom(e,normalize(res.text,brief),{provider:prov.short,model:res.model||modelOf(e),ms:Date.now()-t0});
    st.artifacts.unshift(art); if(st.artifacts.length>8) st.artifacts.length=8;
    st.status='done'; st.pct=100; st.task=null;
    feedAdd('done',id,'<b>'+e.first+'</b> سلّم: '+esc(art.title));
    save(); emit('state'); emit('artifact',{id,art});
    setTimeout(()=>{ if(state.team[id].status==='done'){ state.team[id].status='idle'; save(); emit('state'); } },15000);
    nextInQueue(e);
    return {ok:true,art};
  }catch(err){
    clearTimeout(timer);
    st.task=null; st.pct=0;
    if(isLimit(err)){
      st.status='limited';
      st.limited={msg:(err.message||'وصلت حد الاستخدام').slice(0,160),until:Date.now()+(err.retryAfter||60)*1000};
      feedAdd('error',id,'<b>'+e.first+'</b> وصل حد الاستخدام المجاني لـ'+prov.short+' — البريف رجع للطابور');
      if(brief&&st.queue.length<3) st.queue.unshift({brief,at:Date.now()});
      save(); emit('state'); return {ok:false,limited:true,error:st.limited.msg};
    }
    st.status='idle';
    const msg=(err&&err.message)||'حصلت مشكلة';
    feedAdd('error',id,'<b>'+e.first+'</b> وقف: '+esc(msg.slice(0,120)));
    save(); emit('state'); nextInQueue(e);
    return {ok:false,error:msg};
  }
}

function nextInQueue(e){
  const st=state.team[e.id];
  if(!st.queue.length) return;
  const item=st.queue.shift(); save();
  setTimeout(()=>execTask(e,item.brief),1200);
}

async function runSplit(brief){
  const pm=CAST[0], st=state.team.pm, prov=providerOf(pm), pid=provId(pm);
  if(!ready(pm)){ state.pendingFirst={id:'pm',brief:'قسّم شغل: '+brief,at:Date.now()}; save();
    return {ok:false,needsKey:prov.short}; }
  if(st.status==='working') return {ok:false,error:'مريم مشغولة دلوقتي'};
  st.status='working'; st.task={title:'تقسيم: '+brief.slice(0,60),brief,startedAt:Date.now()};
  feedAdd('start','pm','<b>مريم</b> ('+prov.short+') بتفكك البريف وتوزّعه');
  emit('state'); save();
  const ctrl=new AbortController(); const timer=setTimeout(()=>ctrl.abort(),150000);
  let plan;
  try{
    const res=await chain(pid,()=>{ bump(pid); return prov.run({key:keyOf(pm),model:modelOf(pm),base:baseOf(pm),
      system:splitSystem(),user:'البريف: '+brief,json:true,schema:SPLIT_SCHEMA,signal:ctrl.signal}); });
    clearTimeout(timer);
    plan=parseJSON(res.text);
  }catch(err){
    clearTimeout(timer);
    st.status=isLimit(err)?'limited':'idle'; st.task=null;
    if(isLimit(err)) st.limited={msg:(err.message||'').slice(0,160),until:Date.now()+(err.retryAfter||60)*1000};
    save(); emit('state');
    feedAdd('error','pm','<b>مريم</b> مقدرتش تقسّم: '+esc((err.message||'').slice(0,110)));
    return {ok:false,error:err.message||'فشل التقسيم'};
  }
  const tasks=(plan.tasks||[]).slice(0,5).filter(t=>state.team[t.who]);
  st.status='idle'; st.task=null; st.pct=0;
  st.artifacts.unshift({id:'a'+(state.seq++),empId:'pm',kind:'plan',title:'خطة توزيع الشغل',
    summary:plan.plan||'',body:(plan.tasks||[]).map(t=>'- **'+((CAST.find(c=>c.id===t.who)||{}).first)+'**: '+t.title+' — '+t.brief).join('\n'),
    html:'',at:Date.now(),provider:prov.short,model:modelOf(pm),ms:0});
  if(st.artifacts.length>8) st.artifacts.length=8;
  feedAdd('plan','pm','<b>مريم</b> قسّمت الشغل على '+tasks.length+' مهام');
  save(); emit('state'); emit('plan',{plan,tasks});
  for(const t of tasks){
    const e=CAST.find(c=>c.id===t.who);
    if(!ready(e)){ feedAdd('error',t.who,'<b>'+e.first+'</b> محتاج مفتاح '+providerOf(e).short+' — المهمة اتخطت'); continue; }
    await runTask(t.who,t.brief||t.title);
  }
  return {ok:true,tasks};
}

/* ---------------- helpers ---------------- */
function artifactFrom(e,json,meta){
  return {id:'a'+(state.seq++),empId:e.id,title:json.title||'مخرج جديد',summary:json.summary||'',
    body:json.body||'',html:(json.html||'').trim(),at:Date.now(),
    provider:meta.provider,model:meta.model,ms:meta.ms};
}
function normalize(text,brief){
  try{ const j=parseJSON(text); return {title:j.title||brief.slice(0,50),summary:j.summary||'',body:j.body||text,html:j.html||''}; }
  catch(e){ return {title:brief.slice(0,50),summary:'رد نصي من الموظف',body:text,html:''}; }
}
function parseJSON(text){
  let t=(text||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
  const a=t.indexOf('{'), b=t.lastIndexOf('}');
  if(a>-1&&b>a) t=t.slice(a,b+1);
  try{ return JSON.parse(t); }catch(e){ throw new Error('الرد مش JSON صالح'); }
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* ---------------- public ---------------- */
window.Office={CAST,PROVIDERS,state,save,runTask,runSplit,feedAdd,esc,emit,parseJSON,
  providerOf,provId,keyOf,modelOf,baseOf,ready,usageOf,
  firstFreeKey(){ const p=CAST.find(e=>PROVIDERS[provId(e)].free&&!ready(e)); return p?provId(p):null; },
  tryPending(){
    const p=state.pendingFirst; if(!p) return;
    const e=CAST.find(c=>c.id===p.id); if(!e||!ready(e)) return;
    state.pendingFirst=null; save();
    feedAdd('note',p.id,'المفتاح وصل — <b>'+e.first+'</b> بيبدأ البريف المحفوظ');
    setTimeout(()=>execTask(e,p.brief),600);
  },
  reset(){ localStorage.removeItem(SKEY); state=blank(); save(); emit('state'); emit('feed'); },
  setKey(pid,k){ state.settings.keys[pid]=k; save(); }
};
})();
