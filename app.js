const $ = (id) => document.getElementById(id);
const state = {lang:"ar",tool:"assistant",busy:false,file:null};
const words = {
ar:{
ageError:"هذا الموقع مخصص لمن أتمّوا 18 عاماً. لا يمكنك المتابعة بهذا التاريخ.",
confirmError:"يرجى تأكيد أنك تبلغ 18 عاماً أو أكثر.",
ageUnavailable:"تعذّر الاتصال بخدمة التحقق. يرجى المحاولة لاحقاً.",ageSetupIncomplete:"خدمة التحقق لم تكتمل تهيئتها بعد. يرجى التواصل مع مسؤول الموقع.",ageFunctionMissing:"تعذّر الوصول إلى خدمة التحقق. يحتاج مسؤول الموقع إلى مراجعة نشر الموقع.",ageDateInvalid:"يرجى التأكد من تاريخ الميلاد المدخل.",
aiDisabled:"المساعد الذكي غير مفعّل في هذه النسخة التجريبية. لم يتم إرسال طلبك إلى أي مزوّد ذكاء اصطناعي.",
assistant:"المساعد الذكي",writing:"الكتابة والمحتوى",research:"البحث والتحليل",visual:"الصور والتصميم",files:"الملفات و PDF",coding:"البرمجة",
welcomeEyebrow:"أفكارك في أيدٍ أمينة",welcomeTitle:"ما الذي ترغب<br>في إنجازه اليوم؟",welcomeDescription:"ابدأ بفكرة أو سؤال أو مهمة. اختر الأداة المناسبة، واترك لـ Lumio تنظيم الخطوة التالية.",
suggestPlan:"خطّط لمشروع",suggestPlanSub:"حوّل الفكرة إلى خطوات",suggestEmail:"اكتب رسالة",suggestEmailSub:"صياغة أنيقة ومباشرة",suggestAnalyse:"حلّل فكرة",suggestAnalyseSub:"رؤية منظمة ومتوازنة",suggestBuild:"ابنِ شيئاً",suggestBuildSub:"من الفكرة إلى النموذج",
composerPlaceholder:"اكتب ما تريد العمل عليه...",composerNote:"قد يخطئ الذكاء الاصطناعي. راجع المعلومات المهمة قبل الاعتماد عليها.",
fileTooLarge:"حجم الملف يتجاوز 6MB.",fileType:"نوع الملف غير مدعوم.",thinking:"جارٍ تجهيز الطلب..."
},
en:{
ageError:"Lumio is for people aged 18 and over. You cannot continue with this date of birth.",
confirmError:"Please confirm that you are at least 18 years old.",
ageUnavailable:"The age-check service could not be reached. Please try again later.",ageSetupIncomplete:"The age-check service has not been configured yet. Please contact the site administrator.",ageFunctionMissing:"The age-check service is unavailable. The site administrator needs to review the deployment.",ageDateInvalid:"Please check the date of birth you entered.",
aiDisabled:"The AI assistant is not enabled in this preview. Your prompt was not sent to any AI provider.",
assistant:"AI assistant",writing:"Writing & content",research:"Research & analysis",visual:"Images & design",files:"Files & PDF",coding:"Coding",
welcomeEyebrow:"YOUR IDEAS, IN GOOD HANDS",welcomeTitle:"What would you like<br>to work on today?",welcomeDescription:"Start with an idea, question, or task. Choose a tool and let Lumio help shape the next step.",
suggestPlan:"Plan a project",suggestPlanSub:"Turn an idea into steps",suggestEmail:"Write a message",suggestEmailSub:"Clear, polished wording",suggestAnalyse:"Analyse an idea",suggestAnalyseSub:"A balanced perspective",suggestBuild:"Build something",suggestBuildSub:"From idea to prototype",
composerPlaceholder:"Write what you want to work on...",composerNote:"AI can make mistakes. Check important information before relying on it.",
fileTooLarge:"File exceeds the 6 MB limit.",fileType:"This file type is not supported.",thinking:"Preparing request..."
}};
const toolLabels={assistant:"assistant",write:"writing",research:"research",image:"visual",files:"files",code:"coding"};
const t=(key)=>words[state.lang][key]||key;

function ageFromDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return -1;
  const d=new Date(value+"T00:00:00Z");
  if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==value) return -1;
  const now=new Date();
  let age=now.getUTCFullYear()-d.getUTCFullYear();
  if(now.getUTCMonth()<d.getUTCMonth()||(now.getUTCMonth()===d.getUTCMonth()&&now.getUTCDate()<d.getUTCDate())) age--;
  return age;
}
async function api(path,options={}){
  const response=await fetch(path,{credentials:"same-origin",...options});
  const contentType=response.headers.get("content-type")||"";
  if(!contentType.includes("application/json")){
    throw new Error(response.status===404?"verification_route_missing":"invalid_server_response");
  }
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(data.error||"request_failed");
  return data;
}
function showScreen(name){
  $("ageGate").hidden=name!=="ageGate";
  $("appScreen").hidden=name!=="appScreen";
}
function applyLanguage(){
  document.documentElement.lang=state.lang;
  document.documentElement.dir=state.lang==="ar"?"rtl":"ltr";
  document.querySelectorAll("[data-i18n]").forEach(el=>{
    const key=el.dataset.i18n;
    if(words[state.lang][key]) el.innerHTML=words[state.lang][key];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el=>{
    const key=el.dataset.i18nPlaceholder;
    if(words[state.lang][key]) el.placeholder=words[state.lang][key];
  });
  $("languageButton").textContent=state.lang==="ar"?"EN":"عربي";
  $("currentToolTitle").textContent=t(toolLabels[state.tool]||"assistant");
  $("promptInput").placeholder=t("composerPlaceholder");
  document.title=state.lang==="ar"?"Lumio — مساحة واحدة لكل أفكارك":"Lumio — One space for your ideas";
}
function setTheme(theme){
  document.documentElement.dataset.theme=theme;
  $("themeButton").textContent=theme==="light"?"☾":"☼";
  try{localStorage.setItem("lumio_theme",theme);}catch{}
}
function renderMessage(text,role,extra=""){
  const el=document.createElement("div");
  el.className="message "+role+(extra?" "+extra:"");
  el.textContent=text;
  $("conversation").appendChild(el);
  $("conversation").scrollTop=$("conversation").scrollHeight;
  return el;
}
function growInput(){
  const el=$("promptInput");
  el.style.height="auto";
  el.style.height=Math.min(el.scrollHeight,140)+"px";
}
function bindSuggestions(){
  document.querySelectorAll(".prompt-card").forEach(btn=>btn.addEventListener("click",()=>{
    $("promptInput").value=btn.dataset.prompt||"";
    $("promptInput").focus();
    growInput();
  }));
}
function resetConversation(){
  $("conversation").replaceChildren();
  const welcome=document.createElement("div");
  welcome.id="welcomeView";
  welcome.className="welcome-view";
  welcome.innerHTML='<div class="welcome-symbol">✧</div><p class="eyebrow" data-i18n="welcomeEyebrow"></p><h1 data-i18n="welcomeTitle"></h1><p class="welcome-description" data-i18n="welcomeDescription"></p><div class="prompt-grid"><button class="prompt-card" data-prompt="Help me plan a new project." type="button"><span>✧</span><strong data-i18n="suggestPlan"></strong><small data-i18n="suggestPlanSub"></small></button><button class="prompt-card" data-prompt="Draft a clear professional email." type="button"><span>✎</span><strong data-i18n="suggestEmail"></strong><small data-i18n="suggestEmailSub"></small></button><button class="prompt-card" data-prompt="Analyse this idea and list strengths and risks." type="button"><span>⌕</span><strong data-i18n="suggestAnalyse"></strong><small data-i18n="suggestAnalyseSub"></small></button><button class="prompt-card" data-prompt="Help me design a modern web page structure." type="button"><span>⌘</span><strong data-i18n="suggestBuild"></strong><small data-i18n="suggestBuildSub"></small></button></div>';
  $("conversation").appendChild(welcome);
  applyLanguage();
  bindSuggestions();
}
function selectTool(tool){
  state.tool=tool;
  document.querySelectorAll(".tool-link").forEach(btn=>btn.classList.toggle("is-active",btn.dataset.tool===tool));
  $("currentToolTitle").textContent=t(toolLabels[tool]||"assistant");
}
function validFile(file){
  return /\.(pdf|txt|md|csv|json|js|ts|py|html|css|jpg|jpeg|png|webp)$/i.test(file.name)&&
    (file.type==="application/pdf"||file.type.startsWith("image/")||file.type.startsWith("text/")||file.type==="application/json");
}
function setFile(file){
  state.file=file;
  $("attachmentBar").hidden=!file;
  $("attachmentName").textContent=file?file.name:"";
  $("fileInput").value="";
}

$("ageContinue").addEventListener("click",async()=>{
  $("ageError").textContent="";
  const dob=$("birthDate").value;
  if(ageFromDate(dob)<18){$("ageError").textContent=t("ageError");return;}
  if(!$("adultConfirm").checked){$("ageError").textContent=t("confirmError");return;}
  $("ageContinue").disabled=true;
  try{
    await api("/api/age-check",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dob,confirmed:true})});
    showScreen("appScreen");
    resetConversation();
  }catch(error){
    const messages={
      under_18:"ageError",
      age_gate_not_configured:"ageSetupIncomplete",
      verification_route_missing:"ageFunctionMissing",
      invalid_server_response:"ageFunctionMissing",
      invalid_request:"ageDateInvalid",
      origin_denied:"ageFunctionMissing",
      request_failed:"ageUnavailable"
    };
    $("ageError").textContent=t(messages[error.message]||"ageUnavailable");
  }finally{$("ageContinue").disabled=false;}
});
$("languageButton").addEventListener("click",()=>{
  state.lang=state.lang==="ar"?"en":"ar";
  applyLanguage();
});
$("themeButton").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="light"?"dark":"light"));
document.querySelectorAll(".tool-link").forEach(btn=>btn.addEventListener("click",()=>selectTool(btn.dataset.tool)));
$("newChat").addEventListener("click",resetConversation);
$("logoutButton").addEventListener("click",async()=>{
  try{await api("/api/age-logout",{method:"POST"});}catch{}
  $("birthDate").value="";
  $("adultConfirm").checked=false;
  $("ageError").textContent="";
  showScreen("ageGate");
});
$("attachButton").addEventListener("click",()=>$("fileInput").click());
$("fileInput").addEventListener("change",()=>{
  const file=$("fileInput").files[0];
  if(!file)return;
  if(file.size>6*1024*1024){alert(t("fileTooLarge"));return;}
  if(!validFile(file)){alert(t("fileType"));return;}
  setFile(file);
});
$("removeAttachment").addEventListener("click",()=>setFile(null));
$("promptInput").addEventListener("input",growInput);
$("promptInput").addEventListener("keydown",event=>{
  if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("chatForm").requestSubmit();}
});
$("chatForm").addEventListener("submit",async event=>{
  event.preventDefault();
  if(state.busy)return;
  const prompt=$("promptInput").value.trim();
  if(!prompt&&!state.file){$("promptInput").focus();return;}
  if($("welcomeView"))$("welcomeView").remove();
  renderMessage(prompt||(state.lang==="ar"?"ملف مرفق: "+state.file.name:"Attached file: "+state.file.name),"user");
  const pending=renderMessage(t("thinking"),"ai","pending");
  state.busy=true;
  $("sendButton").disabled=true;
  try{
    await api("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,tool:state.tool})});
  }catch(error){
    pending.textContent=error.message==="ai_disabled"?t("aiDisabled"):t("ageError");
    pending.classList.remove("pending");
    pending.classList.add("error");
    if(error.message==="age_required")showScreen("ageGate");
  }finally{
    setFile(null);
    $("promptInput").value="";
    growInput();
    state.busy=false;
    $("sendButton").disabled=false;
  }
});

try{setTheme(localStorage.getItem("lumio_theme")==="dark"?"dark":"light");}catch{setTheme("light");}
applyLanguage();
bindSuggestions();
selectTool("assistant");
(async()=>{
  try{
    const status=await api("/api/age-status");
    showScreen(status.eligible?"appScreen":"ageGate");
    if(status.eligible)resetConversation();
  }catch{showScreen("ageGate");}
})();
