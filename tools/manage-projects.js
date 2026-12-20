/* Browser-only owner admin. A repository-scoped PAT lives in RAM only.
 * No localStorage, cookies, analytics, GitHub OAuth redirection, or token logging. */
(()=>{
'use strict';
const OWNER='oa1963507-commits',REPO='omar-maro-portfolio',BRANCH='main',CONFIG='data/site-controls.json';
const API=`https://api.github.com/repos/${OWNER}/${REPO}`;
const controls=globalThis.OMPortfolioControls;
const siteCMS=globalThis.OMSiteCMS;
let siteFields=[];
let editingCMSButton='';
const $=id=>document.getElementById(id);
let token='',sha='',catalog=[],settings=controls.normalizeControls({}),order=[],dirty=false,busy=false,editorId=null,noticeTimeout=null;
const mediaCategories=controls.categoryLabels;
function inform(msg,error=false){const el=$('message');el.hidden=false;el.className='message '+(error?'error':'ok');el.textContent=msg;clearTimeout(noticeTimeout);noticeTimeout=setTimeout(()=>el.hidden=true,9000);}
function lock(flag){busy=flag;$('publishBtn').disabled=flag;$('addButton').disabled=flag;$('saveProject').disabled=flag;$('connectBtn').disabled=flag;}
function apiHeaders(){return {'Accept':'application/vnd.github+json','Authorization':'Bearer '+token};}
async function api(path,opts={}){
 const response=await fetch(path.startsWith('https://')?path:API+path,{...opts,headers:{...apiHeaders(),...(opts.headers||{})},cache:'no-store'});
 if(!response.ok){const reason=await response.json().catch(()=>({}));let desc=reason?.message||'GitHub request failed';if(response.status===401)desc='المفتاح غير صحيح أو انتهت صلاحيته';if(response.status===403)desc='المفتاح مش عنده صلاحية كتابة على المستودع أو وصل لحد الطلبات';if(response.status===409)desc='في تعديل أحدث على GitHub. حدّث بيانات اللوحة الأول قبل الحفظ';if(response.status===422)desc='GitHub رفض الملف. تحقق من الصيغة والصلاحيات';throw Error(desc+' (HTTP '+response.status+')');}
 return response.json();
}
function textToBase64(text){const bytes=new TextEncoder().encode(text);let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary);}
function base64ToText(value){const bin=atob(value.replace(/\s/g,'')),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new TextDecoder().decode(bytes);}
async function readRepoFile(path){const d=await api('/contents/'+path+'?ref='+BRANCH);return {sha:d.sha,value:JSON.parse(base64ToText(d.content))};}
async function load(){const [file,projects]=await Promise.all([readRepoFile(CONFIG),readRepoFile('data/projects.json')]);sha=file.sha;settings=controls.normalizeControls(file.value);catalog=projects.value;if(!Array.isArray(catalog))throw Error('ملف المشاريع الرئيسي غير صالح');
 const all=allProjects();order=[...new Set([...settings.order.filter(id=>all.some(p=>p.id===id)),...all.map(p=>p.id)])];dirty=false;render();try{await loadSiteInventory()}catch(error){siteFields=[];inform('المشاريع متاحة، لكن تعذّر تحميل قائمة عناصر الموقع: '+error.message,true)}renderSiteEditor();renderTestimonialAdmin();}
function allProjects(){const m=new Map();for(const p of [...catalog,...settings.customProjects]){if(p?.id&&!m.has(p.id))m.set(p.id,p);}return [...m.values()];}
function orderedProjects(){const m=new Map(allProjects().map(p=>[p.id,p]));return order.map(id=>m.get(id)).filter(Boolean).concat([...m.values()].filter(p=>!order.includes(p.id)));}
function markDirty(){dirty=true;$('publishBtn').textContent='نشر التعديلات ●';}
function getRecord(p){const override=settings.overrides[p.id]||{};return {...p,...override};}
function labelFor(p){return p.source==='behance'?'متزامن مع Behance':p.source==='manual'?'مشروع مضاف يدويًا':'مشروع الهوية';}
function createAction(text,action,id,cls='',title=''){const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.action=action;b.dataset.id=id;if(cls)b.className=cls;if(title)b.title=title;return b;}
function render(){const all=orderedProjects(),removed=new Set(settings.excluded),hidden=new Set(settings.hidden);const visible=all.filter(p=>!removed.has(p.id)&&!hidden.has(p.id));
 $('countAll').textContent=String(all.length);$('countVisible').textContent=String(visible.length);$('countHidden').textContent=String(all.filter(p=>hidden.has(p.id)&&!removed.has(p.id)).length);$('countExcluded').textContent=String(all.filter(p=>removed.has(p.id)).length);
 const view=$('viewFilter').value,term=$('projectSearch').value.trim().toLowerCase();
 const featuredNames=settings.featured.map(id=>getRecord(all.find(p=>p.id===id)||{title:id}).title).filter(Boolean);
 $('featuredSummary').textContent='المشاريع المميزة ('+settings.featured.length+'/3): '+(featuredNames.join(' • ')||'لم يتم اختيار مشاريع مميزة بعد');const list=$('projectList');list.replaceChildren();
 const shown=all.filter(p=>{const isRemoved=removed.has(p.id),isHidden=hidden.has(p.id);if(view==='active'&&(isRemoved||isHidden))return false;if(view==='hidden'&&(!isHidden||isRemoved))return false;if(view==='featured'&&(!settings.featured.includes(p.id)||isRemoved))return false;if(view==='excluded'&&!isRemoved)return false;return !term||getRecord(p).title?.toLowerCase().includes(term);});
 if(!shown.length){const el=document.createElement('p');el.className='empty';el.textContent='مفيش مشاريع مطابقة للبحث ده.';list.append(el);return;}
 for(const p of shown){const state=removed.has(p.id)?'excluded':hidden.has(p.id)?'hidden':'active';const project=getRecord(p),item=document.createElement('div');item.className='item'+(state==='active'?'':' inactive');item.dataset.id=p.id;item.draggable=state==='active'&&!term&&view==='active';
 const handle=document.createElement('span');handle.className='handle';handle.textContent='⋮⋮';handle.title='اسحب المشروع لتغيير الترتيب';item.append(handle);
 const imgUrl=controls.cleanMedia(project.cover);if(imgUrl){const img=document.createElement('img');img.src=imgUrl;img.alt='';img.loading='lazy';item.append(img);}else{const fallback=document.createElement('div');fallback.className='no-photo';fallback.textContent='OM';item.append(fallback);}
 const copy=document.createElement('div');copy.className='item-copy';const title=document.createElement('b');title.textContent=project.title||p.id;const sub=document.createElement('small');sub.textContent=labelFor(p)+' · '+(state==='excluded'?'محذوف من الموقع':state==='hidden'?'مخفي':'ظاهر')+' · '+(project.category_label||mediaCategories[project.category]||'')+(settings.featured.includes(p.id)?' · ★ بالواجهة الرئيسية':'');copy.append(title,sub);item.append(copy);
 const actions=document.createElement('div');actions.className='item-actions';if(state==='excluded'){actions.append(createAction('استعادة','restore',p.id,'restore'));}else{actions.append(createAction('↑','up',p.id,'','انقل لأعلى'),createAction('↓','down',p.id,'','انقل لأسفل'),createAction('تعديل','edit',p.id),createAction('دراسة حالة','study',p.id),createAction(settings.featured.includes(p.id)?'★ مميز':'☆ تمييز','featured',p.id,settings.featured.includes(p.id)?'is-featured':''),createAction(state==='hidden'?'إظهار':'إخفاء','toggle',p.id),createAction('حذف','delete',p.id,'danger'));}item.append(actions);list.append(item);
 }
 $('publishBtn').textContent=dirty?'نشر التعديلات ●':'نشر التعديلات';}
function reorder(id,direction){const i=order.indexOf(id),j=i+direction;if(i<0||j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];markDirty();render();}
function swapDrag(from,to){if(from===to)return;const x=order.indexOf(from),y=order.indexOf(to);if(x<0||y<0)return;order.splice(x,1);order.splice(y,0,from);markDirty();render();}
function deleteProject(id){const project=allProjects().find(p=>p.id===id);if(!project)return;if(!confirm('حذف «'+(project.title||id)+'» من الموقع؟\nالمشروع هيفضل موجود على Behance، وتقدر تستعيده من فلتر «المحذوفة».'))return;settings.excluded=[...new Set([...settings.excluded,id])];settings.hidden=settings.hidden.filter(x=>x!==id);markDirty();render();}
$('projectList').addEventListener('click',e=>{const b=e.target.closest('button[data-action]');if(!b||busy)return;const id=b.dataset.id;const state=b.dataset.action;
 if(state==='up')reorder(id,-1);else if(state==='down')reorder(id,1);else if(state==='featured'){
   if(settings.featured.includes(id))settings.featured=settings.featured.filter(x=>x!==id);
   else if(settings.featured.length>=3){inform('اختار 3 مشاريع مميزة كحد أقصى. ألغِ تمييز مشروع أولًا.',true);return;}
   else settings.featured.push(id);
   markDirty();render();
 }else if(state==='edit')openEdit(id);else if(state==='study'){openEdit(id);$('projectForm').elements.caseChallenge.focus();}else if(state==='toggle'){settings.hidden=settings.hidden.includes(id)?settings.hidden.filter(x=>x!==id):[...settings.hidden,id];markDirty();render();}else if(state==='delete')deleteProject(id);else if(state==='restore'){settings.excluded=settings.excluded.filter(x=>x!==id);markDirty();render();}
});
let dragID='';$('projectList').addEventListener('dragstart',e=>{const item=e.target.closest('.item[draggable="true"]');if(!item)return;e.dataTransfer.effectAllowed='move';dragID=item.dataset.id;item.classList.add('dragging');});
$('projectList').addEventListener('dragover',e=>{const item=e.target.closest('.item[draggable="true"]');if(item&&dragID){e.preventDefault();item.classList.add('drop-target');}});
$('projectList').addEventListener('dragleave',e=>{const item=e.target.closest('.item');if(item)item.classList.remove('drop-target');});
$('projectList').addEventListener('drop',e=>{e.preventDefault();const item=e.target.closest('.item');if(item&&dragID)swapDrag(dragID,item.dataset.id);dragID='';});
$('projectList').addEventListener('dragend',()=>{dragID='';document.querySelectorAll('.drop-target,.dragging').forEach(el=>el.classList.remove('drop-target','dragging'));});
$('projectSearch').addEventListener('input',render);$('viewFilter').addEventListener('change',render);
function openEdit(id=null){const p=id?allProjects().find(x=>x.id===id):null;if(id&&!p)return;editorId=id;const f=$('projectForm');f.reset();$('dialogTitle').textContent=p?'تعديل مشروع':'إضافة مشروع جديد';const item=p?getRecord(p):null;
 for(const key of ['title','title_en','category','year','url','cover','description'])f.elements[key].value=item?.[key]||'';
 const study=settings.caseStudies?.[id]||{};
 for(const [formKey,caseKey] of [['caseClient','client'],['caseRole','role'],['caseServices','services'],['caseDuration','duration'],['caseChallenge','challenge'],['caseApproach','approach'],['caseOutcome','outcome']]){
   f.elements[formKey].value=study[caseKey]||'';
 }
 const manual=!p||p.source==='manual';$('galleryFields').hidden=!manual;$('galleryFields').style.display=manual?'flex':'none';f.elements.images.value=manual?(item?.images||[]).join('\n'):'';
 $('projectDialog').showModal();}
$('addButton').addEventListener('click',()=>openEdit());$('closeDialog').addEventListener('click',()=>$('projectDialog').close());$('cancelForm').addEventListener('click',()=>$('projectDialog').close());
function readFile64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]||'');r.onerror=()=>reject(Error('تعذّر قراءة الصورة'));r.readAsDataURL(file);});}
async function uploadFile(file,id){const suffix={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file.type];if(!suffix)throw Error('صيغة الصورة غير مدعومة: '+file.name);if(file.size>8*1024*1024)throw Error('الصورة أكبر من 8MB: '+file.name);if(file.size===0)throw Error('الصورة فارغة: '+file.name);
 const safeId=id.replace(/[^a-z0-9-]/g,'').slice(0,120);const filename=crypto.randomUUID()+'.'+suffix;const path='assets/uploads/'+safeId+'/'+filename;const body={message:'Upload image for Omar Maro project '+safeId,content:await readFile64(file),branch:BRANCH};
 await api('/contents/'+path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return path;}
function validHTTP(s){if(!s)return '';try{let u=new URL(s);return u.protocol==='https:'?u.href:'';}catch{return '';}}
$('projectForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const form=e.currentTarget,title=form.elements.title.value.trim();if(!title){inform('اكتب اسم المشروع',true);return;}
 const original=editorId?allProjects().find(x=>x.id===editorId):null;const manual=!original||original.source==='manual',id=editorId||('manual-'+crypto.randomUUID().replace(/-/g,''));
 const url=form.elements.url.value.trim(),coverValue=form.elements.cover.value.trim();if(url&&!validHTTP(url)){inform('رابط المشروع لازم يبدأ بـ HTTPS',true);return;}if(coverValue&&!controls.cleanMedia(coverValue)){inform('رابط الغلاف غير صحيح',true);return;}
 const imageLines=manual?form.elements.images.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[];
 if(imageLines.some(s=>!controls.cleanMedia(s))){inform('أحد روابط الصور غير صحيح. استخدم روابط HTTPS أو ملفات من جهازك.',true);return;}
 const files=manual?[...form.elements.galleryFiles.files]:[],coverFile=manual?form.elements.coverFile.files[0]:null;
 if(files.length>40){inform('الحد الأقصى 40 صورة في المشروع الواحد',true);return;}
 lock(true);
 try{
   const images=[...imageLines];for(let i=0;i<files.length;i++){$('saveProject').textContent='رفع الصورة '+(i+1)+' / '+files.length;images.push(await uploadFile(files[i],id));}
   let cover=controls.cleanMedia(coverValue);if(coverFile){$('saveProject').textContent='رفع صورة الغلاف...';cover=await uploadFile(coverFile,id);}
   if(manual){const previous=original?.images||[];const finalImages=images.length?images:previous;const category=form.elements.category.value;
     const project=controls.cleanProject({id,source:'manual',title,title_en:form.elements.title_en.value.trim(),category,year:form.elements.year.value,description:form.elements.description.value,cover:cover||original?.cover||finalImages[0]||'',url,images:finalImages});
     if(!project)throw Error('بيانات المشروع غير صالحة');
     settings.customProjects=editorId?settings.customProjects.map(p=>p.id===id?project:p):[project,...settings.customProjects];
     if(!order.includes(id))order.unshift(id);
   }else{
     const base=catalog.find(p=>p.id===id)||{};
     const current={...settings.overrides[id],title,title_en:form.elements.title_en.value.trim(),category:form.elements.category.value,year:form.elements.year.value,description:form.elements.description.value,url:url||''};
     if(cover&&(cover!==base.cover || Boolean(settings.overrides[id]?.cover)))current.cover=cover;
     else delete current.cover;
     settings.overrides[id]=current;
   }
   settings.caseStudies=settings.caseStudies||{};
   const study={};
   for(const [formKey,caseKey] of [['caseClient','client'],['caseRole','role'],['caseServices','services'],['caseDuration','duration'],['caseChallenge','challenge'],['caseApproach','approach'],['caseOutcome','outcome']]){
     const value=form.elements[formKey].value.trim();
     if(value)study[caseKey]=value;
   }
   if(Object.keys(study).length)settings.caseStudies[id]=study;
   else delete settings.caseStudies[id];
   markDirty();$('projectDialog').close();render();inform('اتحفظ المشروع في لوحة الإدارة. اضغط «نشر التعديلات» عشان يظهر على الموقع.');
 }catch(err){inform('مشكلة أثناء حفظ المشروع: '+err.message,true);}finally{$('saveProject').textContent='حفظ المشروع في اللوحة';lock(false);}
});

/* Genuine testimonials: draft, edit, reorder, approve or hide via GitHub-backed settings.
 * No fabricated customer stories, no unauthorised publication, no token storage.
 */
function resetTestimonialForm(){
 const form=$('testimonialForm');
 form.reset();
 form.elements.id.value='';
 $('saveTestimonial').textContent='+ حفظ رأي العميل';
}
function refreshTestimonialProjects(){
 const select=$('testimonialProject');
 const current=select.value;
 select.replaceChildren(new Option('بدون ربط بمشروع',''));
 const published=controls.applyControls(catalog,settings);
 for(const project of published){
   const option=new Option(getRecord(project).title||project.id,project.id);
   select.append(option);
 }
 if([...select.options].some(o=>o.value===current))select.value=current;
}
function renderTestimonialAdmin(){
 refreshTestimonialProjects();
 const host=$('testimonialsAdminList');
 host.replaceChildren();
 const records=settings.testimonials||[];
 if(!records.length){
   const note=document.createElement('p');
   note.className='testimonial-admin-empty';
   note.textContent='لسه مفيش آراء حقيقية مضافة. القسم مخفي من الموقع تلقائيًا حتى اعتماد رأي موثّق بموافقة العميل.';
   host.append(note);
   return;
 }
 for(const [index,review] of records.entries()){
   const card=document.createElement('article');
   card.className='testimonial-admin-item';
   const copy=document.createElement('div');
   copy.className='testimonial-admin-copy';
   const title=document.createElement('strong');
   title.textContent=review.brand;
   const body=document.createElement('p');
   body.textContent=review.quote;
   const status=document.createElement('small');
   const on=review.approved&&review.consent;
   status.textContent=(on?'منشور بعد الموافقة':'مسودة مخفية')+
     (review.image&&review.imageConsent?' · صورة مصرح بها':' · بدون صورة منشورة')+
     (review.projectId?' · '+(allProjects().find(p=>p.id===review.projectId)?.title||review.projectId):'');
   copy.append(title,body,status);
   const actions=document.createElement('div');
   actions.className='testimonial-admin-actions-row';
   for(const [name,action] of [
     ['تعديل','edit'],[on?'إخفاء':'إظهار','toggle'],
     ['↑','up'],['↓','down'],['حذف','remove']
   ]){
     const button=document.createElement('button');
     button.type='button';
     button.textContent=name;
     button.dataset.reviewAction=action;
     button.dataset.reviewId=review.id;
     button.className=action==='remove'?'outline danger':'outline';
     button.disabled=(action==='up'&&index===0)||(action==='down'&&index===records.length-1);
     actions.append(button);
   }
   card.append(copy,actions);
   host.append(card);
 }
}
$('testimonialsAdminList').addEventListener('click',event=>{
 const button=event.target.closest('button[data-review-action]');
 if(!button)return;
 const records=settings.testimonials||[];
 const index=records.findIndex(entry=>entry.id===button.dataset.reviewId);
 if(index<0)return;
 const item=records[index];
 switch(button.dataset.reviewAction){
   case 'edit':{
     const f=$('testimonialForm');
     resetTestimonialForm();
     f.elements.id.value=item.id;
     for(const key of ['brand','brand_en','quote','quote_en','image'])
       f.elements[key].value=item[key]||'';
     f.elements.projectId.value=item.projectId||'';
     for(const key of ['consent','imageConsent','approved'])
       f.elements[key].checked=item[key]===true;
     $('saveTestimonial').textContent='حفظ تعديل الرأي';
     f.scrollIntoView({behavior:'smooth',block:'start'});
     break;
   }
   case 'toggle':{
     if(!item.approved&&!item.consent){inform('لا يمكن نشر رأي بدون تأكيد موافقة العميل من نموذج التعديل.',true);return;}
     item.approved=!item.approved;
     markDirty();renderTestimonialAdmin();
     break;
   }
   case 'remove':{
     if(!confirm('هل تريد حذف رأي هذا العميل من الموقع؟'))return;
     records.splice(index,1);
     markDirty();resetTestimonialForm();renderTestimonialAdmin();
     break;
   }
   case 'up':
   case 'down':{
     const other=index+(button.dataset.reviewAction==='up'?-1:1);
     if(other<0||other>=records.length)return;
     [records[index],records[other]]=[records[other],records[index]];
     markDirty();renderTestimonialAdmin();
     break;
   }
 }
});
$('testimonialForm').addEventListener('submit',event=>{
 event.preventDefault();
 const f=event.currentTarget;
 const brand=f.elements.brand.value.trim(),quote=f.elements.quote.value.trim();
 if(!brand||!quote){inform('اسم البراند والرأي الحقيقي مطلوبان.',true);return;}
 const consent=f.elements.consent.checked;
 const approved=f.elements.approved.checked;
 const imageConsent=f.elements.imageConsent.checked;
 if(approved&&!consent){inform('تأكيد موافقة العميل شرط أساسي قبل نشر الرأي.',true);return;}
 let image=f.elements.image.value.trim();
 const projectId=f.elements.projectId.value;
 if(f.elements.useProjectCover.checked){
   const source=controls.applyControls(catalog,settings).find(p=>p.id===projectId);
   if(!source){inform('اختار مشروعًا ظاهرًا لاستخدام صورة غلافه.',true);return;}
   image=controls.cleanMedia(getRecord(source).cover||'');
   if(!image){inform('المشروع المحدد ما عندوش غلاف صالح للاستخدام.',true);return;}
 }
 if(image&&!controls.cleanMedia(image)){inform('رابط الصورة لازم يكون HTTPS أو مسارًا صالحًا من assets.',true);return;}
 if(image&&!imageConsent){inform('لازم تأكيد موافقة العميل على الصورة أو إزالة رابطها.',true);return;}
 const id=f.elements.id.value||'review-'+crypto.randomUUID();
 const item=controls.cleanTestimonial({
   id,brand,brand_en:f.elements.brand_en.value,quote,quote_en:f.elements.quote_en.value,
   projectId,image,consent,imageConsent,approved
 });
 if(!item){inform('راجع بيانات الرأي وحاول مرة أخرى.',true);return;}
 if(!Array.isArray(settings.testimonials))settings.testimonials=[];
 const index=settings.testimonials.findIndex(v=>v.id===id);
 if(index<0){
   if(settings.testimonials.length>=80){inform('الحد الأقصى 80 رأيًا.',true);return;}
   settings.testimonials.push(item);
 }else settings.testimonials[index]=item;
 markDirty();resetTestimonialForm();renderTestimonialAdmin();
 inform('تم حفظ رأي العميل داخل اللوحة. اضغط «نشر التعديلات» لتحديث الموقع.');
});
$('resetTestimonial').addEventListener('click',resetTestimonialForm);

/* Entire site control: text, images, links, buttons, appearance and visibility */
function siteState(){
 if(!settings.siteContent||typeof settings.siteContent!=='object')settings.siteContent=siteCMS.normalize({});
 if(!settings.siteContent.text)settings.siteContent.text={};
 if(!settings.siteContent.attrs)settings.siteContent.attrs={};
 if(!settings.siteContent.buttons)settings.siteContent.buttons=[];
 if(!settings.siteContent.theme)settings.siteContent.theme={};
 if(!settings.siteContent.hiddenSections)settings.siteContent.hiddenSections=[];
 if(!settings.siteContent.seo)settings.siteContent.seo={};
 if(!settings.siteContent.visual)settings.siteContent.visual={effects:'on'};
 return settings.siteContent;
}
async function loadSiteInventory(){
 const response=await fetch('../index.html?cms-inventory=1',{cache:'no-store'});
 if(!response.ok)throw Error('تعذّر قراءة أقسام الموقع (HTTP '+response.status+')');
 const markup=await response.text();
 const parsed=new DOMParser().parseFromString(markup,'text/html');
 siteFields=siteCMS.collect(parsed);
 for(const [key,label] of siteCMS.sections){
  for(const el of [$('cmsSection'),$('cmsButtonSection')]){
   if(![...el.options].some(x=>x.value===key)){
    const option=document.createElement('option');option.value=key;option.textContent=label;el.append(option);
   }
  }
 }
 $('cmsSection').value='home';
}
function renderSiteEditor(){
 const v=siteState();
 for(const key of ['accent','azure','bg','ink'])$('cms-'+key).value=v.theme[key]||({accent:'#6aafff',azure:'#3ac7ff',bg:'#070c16',ink:'#eef5ff'}[key]);
 $('cmsSeoTitle').value=v.seo.title||'';
 $('cmsSeoDescription').value=v.seo.description||'';
 $('cmsEffects').checked=v.visual?.effects!=='off';
 renderCMSFields();renderCMSButtons();renderCMSVisibility();
}
function makeLabel(text,control){
 const label=document.createElement('label');label.textContent=text;label.append(control);return label;
}
function makeInput(kind,placeholder,value,max){
 const input=document.createElement(kind);
 if(kind==='textarea')input.rows=2;
 else input.type='text';
 input.placeholder=placeholder||'';
 input.value=value||'';
 input.maxLength=max||2200;
 return input;
}
function renderCMSFields(){
 const box=$('cmsFields');box.replaceChildren();
 const section=$('cmsSection').value,term=$('cmsSearch').value.trim().toLowerCase();
 const matches=siteFields.filter(x=>x.section===section&&(!term||[x.value,x.key,x.label].some(v=>String(v||'').toLowerCase().includes(term)))).slice(0,150);
 if(!matches.length){const p=document.createElement('p');p.className='hint';p.textContent='لا توجد عناصر مطابقة في القسم المختار.';box.append(p);return}
 const v=siteState();
 for(const field of matches){
  const row=document.createElement('article');row.className='cms-field';
  const title=document.createElement('strong');title.textContent=field.type==='text'?'نص: '+field.value.slice(0,120):(field.type==='href'?'رابط: ':'صورة: ')+field.label;
  const small=document.createElement('small');small.textContent=field.sectionLabel+' · '+field.key+' · الأصل: '+field.value.slice(0,210);
  row.append(title,small);
  if(field.type==='text'){
   const pair=document.createElement('div');pair.className='cms-line';
   const current=v.text[field.key]||{};
   for(const lang of ['ar','en']){
    const input=makeInput('textarea',lang==='ar'?'النص العربي (اتركه فارغًا للأصل)':'English text (optional)',current[lang],2200);
    input.dir=lang==='ar'?'rtl':'ltr';
    input.addEventListener('input',()=>{
     const state=siteState(),original=state.text[field.key]||{ar:'',en:''};
     const next={...original,[lang]:input.value};
     if(!next.ar&&!next.en)delete state.text[field.key];
     else state.text[field.key]=next;
     markDirty();
    });
    pair.append(makeLabel(lang==='ar'?'العربي':'English',input));
   }
   row.append(pair);
  }else{
   const current=v.attrs[field.key]?.url||'';
   const input=makeInput('input',field.value,current,700);input.className='cms-url';input.dir='ltr';
   input.addEventListener('change',()=>{
    const state=siteState();
    if(!input.value.trim()){delete state.attrs[field.key];markDirty();return}
    const valid=siteCMS.validURL(input.value,field.type);
    if(!valid){inform('الرابط غير صالح. استخدم HTTPS أو رابط داخلي آمن.',true);input.focus();return;}
    state.attrs[field.key]={type:field.type,url:valid};markDirty();
   });
   row.append(makeLabel(field.type==='src'?'رابط الصورة الجديد':'الرابط الجديد',input));
   if(field.type==='src'){
    const file=document.createElement('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/gif';
    file.addEventListener('change',async()=>{
     if(!file.files?.[0])return;
     lock(true);
     try{
      const path=await uploadFile(file.files[0],'site-media');
      siteState().attrs[field.key]={type:'src',url:path};input.value=path;markDirty();inform('تم رفع الصورة. اضغط «نشر التعديلات» لتفعيلها في الموقع.');
     }catch(err){inform('فشل رفع الصورة: '+err.message,true)}
     finally{lock(false)}
    });
    row.append(makeLabel('أو ارفع صورة من جهازك',file));
   }
  }
  box.append(row);
 }
}
function renderCMSButtons(){
 const box=$('cmsButtonList');box.replaceChildren();
 for(const button of siteState().buttons){
  const item=document.createElement('div');item.className='cms-button-item';
  const wrap=document.createElement('div'),name=document.createElement('b'),info=document.createElement('small');
  name.textContent=button.ar||button.en;info.textContent=(siteCMS.sections.find(s=>s[0]===button.section)?.[1]||button.section)+' · '+button.href;
  wrap.append(name,info);
  const actions=document.createElement('div'),edit=document.createElement('button'),remove=document.createElement('button');
  edit.type=remove.type='button';edit.className='outline';remove.className='outline';
  edit.textContent='تعديل';remove.textContent='حذف';
  edit.addEventListener('click',()=>{
   editingCMSButton=button.id;
   const form=$('cmsButtonForm');
   for(const key of ['section','ar','en','href','variant'])form.elements[key].value=button[key]||'';
   form.querySelector('[type="submit"]').textContent='حفظ تعديل الزر';
   form.scrollIntoView({behavior:'smooth',block:'center'});
  });
  remove.addEventListener('click',()=>{
   siteState().buttons=siteState().buttons.filter(b=>b.id!==button.id);
   if(editingCMSButton===button.id){editingCMSButton='';$('cmsButtonForm').reset()}
   markDirty();renderCMSButtons();
  });
  actions.append(edit,remove);item.append(wrap,actions);box.append(item);
 }
}
function renderCMSVisibility(){
 const box=$('cmsVisibility');box.replaceChildren();
 for(const [key,label] of siteCMS.sections.filter(s=>['proof','statement','services','process','about','contact'].includes(s[0]))){
  const check=document.createElement('input');check.type='checkbox';check.checked=!siteState().hiddenSections.includes(key);
  check.addEventListener('change',()=>{
   const state=siteState();state.hiddenSections=check.checked?state.hiddenSections.filter(x=>x!==key):[...new Set([...state.hiddenSections,key])];
   markDirty();
  });
  box.append(makeLabel('إظهار '+label,check));
 }
}
$('cms-tab-projects').addEventListener('click',()=>{
 $('project-management-panel').hidden=false;$('site-management-panel').hidden=true;
 $('cms-tab-projects').classList.add('active');$('cms-tab-site').classList.remove('active');
 $('cms-tab-projects').setAttribute('aria-selected','true');$('cms-tab-site').setAttribute('aria-selected','false');
});
$('cms-tab-site').addEventListener('click',()=>{
 $('project-management-panel').hidden=true;$('site-management-panel').hidden=false;
 $('cms-tab-site').classList.add('active');$('cms-tab-projects').classList.remove('active');
 $('cms-tab-site').setAttribute('aria-selected','true');$('cms-tab-projects').setAttribute('aria-selected','false');
});
$('cmsSection').addEventListener('change',renderCMSFields);
$('cmsSearch').addEventListener('input',renderCMSFields);
$('cmsButtonForm').addEventListener('submit',event=>{
 event.preventDefault();
 const f=event.currentTarget,section=f.elements.section.value,ar=f.elements.ar.value.trim(),en=f.elements.en.value.trim(),href=siteCMS.validURL(f.elements.href.value,'href');
 if(!href||!ar){inform('اكتب النص العربي ورابطًا صحيحًا للزر.',true);return}
 const v=siteState();
 const id=editingCMSButton||('btn-'+crypto.randomUUID().replace(/-/g,''));
 const next={id,section,ar,en,href,variant:f.elements.variant.value};
 if(editingCMSButton)v.buttons=v.buttons.map(x=>x.id===id?next:x);
 else{
  if(v.buttons.length>=90){inform('الحد الأقصى 90 زرًا.',true);return}
  v.buttons.push(next);
 }
 editingCMSButton='';f.reset();f.querySelector('[type="submit"]').textContent='+ أضف الزر';
 markDirty();renderCMSButtons();inform('تم تجهيز الزر؛ اضغط «نشر التعديلات» لإظهاره على الموقع.');
});
for(const key of ['accent','azure','bg','ink'])$('cms-'+key).addEventListener('input',e=>{siteState().theme[key]=e.target.value;markDirty()});
$('cmsResetColors').addEventListener('click',()=>{siteState().theme={};for(const [k,v] of Object.entries({accent:'#6aafff',azure:'#3ac7ff',bg:'#070c16',ink:'#eef5ff'}))$('cms-'+k).value=v;markDirty()});
$('cmsEffects').addEventListener('change',e=>{siteState().visual.effects=e.target.checked?'on':'off';markDirty()});
$('cmsSeoTitle').addEventListener('input',e=>{siteState().seo.title=e.target.value;markDirty()});
$('cmsSeoDescription').addEventListener('input',e=>{siteState().seo.description=e.target.value;markDirty()});

async function publish(){if(busy)return;if(!dirty){inform('مفيش تغييرات جديدة للنشر.');return;}lock(true);
 try{
  const remote=await readRepoFile(CONFIG);if(remote.sha!==sha)throw Error('حدّث حد تاني إعدادات الموقع. اعمل تحديث للصفحة بدل الكتابة فوق تعديلاته.');
  settings.order=[...order];const clean=controls.normalizeControls(settings);const body={message:'Update Omar Maro project visibility, order and manual additions',content:textToBase64(JSON.stringify(clean,null,2)+'\n'),sha,branch:BRANCH};
  const out=await api('/contents/'+CONFIG,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  sha=out.content.sha;settings=clean;dirty=false;render();renderTestimonialAdmin();inform('تم نشر التغييرات على GitHub ✅ هتظهر على الموقع بعد اكتمال نشر GitHub Pages.');
 }catch(err){inform('تعذّر نشر التعديلات: '+err.message,true);}finally{lock(false);}
}

// Transfer only public gallery metadata. The GitHub credential stays on the manager's origin.
function collectOpenGallery(managerURL) {
  const match = location.pathname.match(/^\/gallery\/(\d+)(?:\/|$)/);
  if (!['www.behance.net','behance.net'].includes(location.hostname) || !match) {
    alert('افتح صفحة المشروع المنشور على Behance الأول.');
    return;
  }
  const images = Array.from(document.images, image => image.currentSrc || image.src)
    .filter(src => /^https:\/\/[^/]*behance\.net\/project_modules\//.test(src));
  const gallery = {
    url: location.origin + location.pathname,
    title: document.title.replace(/\s*(?:::|\||–|-)\s*Behance.*$/i, '').trim(),
    cover: document.querySelector('meta[property="og:image"]')?.content || images[0],
    images: [...new Set(images)]
  };
  if (!gallery.images.length) {
    alert('لسه مفيش صور ظاهرة. انزل لآخر المشروع وبعد تحميل الصور اضغط تاني.');
    return;
  }
  window.open(managerURL + '#gallery=' + encodeURIComponent(JSON.stringify(gallery)), '_blank', 'noopener,noreferrer');
}
const galleryTool = $('galleryTool');
if (galleryTool) {
  const managerURL = new URL(location.pathname, location.origin).href;
  galleryTool.href = 'javascript:(' + collectOpenGallery.toString() + ')(' + JSON.stringify(managerURL) + ');void 0';
  galleryTool.addEventListener('click', event => {
    event.preventDefault();
    inform('اسحب الزر لشريط المفضلة، وبعدها اضغطه من صفحة مشروع Behance.');
  });
}
function publicImage(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password && /(^|\.)behance\.net$/.test(u.hostname)
      && /^\/(project_modules|projects)\//.test(u.pathname) ? u.href : '';
  } catch { return ''; }
}
function addGalleryImages(project, incoming) {
  // Behance serves the same asset at several resolutions and formats.
  const key = url => String(url).split(/[?#]/)[0].replace(/^https:\/\/[^/]+\.behance\.net\/project_modules\/[^/]+\//, '');
  const oldImages = project.images || [];
  const modules = project.modules?.length ? [...project.modules] : oldImages.map(url => ({type:'image', url}));
  const images = [...oldImages];
  const known = new Set([...images, ...modules.filter(m => m.type === 'image').map(m => m.url)].map(key));
  let added = 0;
  for (let i = incoming.length - 1; i >= 0; i--) {
    const url = incoming[i];
    if (known.has(key(url))) continue;
    const following = incoming.slice(i + 1).map(key);
    const imageIndex = images.findIndex(item => following.includes(key(item)));
    const moduleIndex = modules.findIndex(item => item.type === 'image' && following.includes(key(item.url)));
    images.splice(imageIndex < 0 ? images.length : imageIndex, 0, url);
    modules.splice(moduleIndex < 0 ? modules.length : moduleIndex, 0, {type:'image', url});
    known.add(key(url));
    added++;
  }
  return {added, project:{...project, images, modules, browser_public_scan:true, browser_checked_at:new Date().toISOString()}};
}
if ($('galleryPreview') && location.hash.startsWith('#gallery=')) {
  try {
    const input = JSON.parse(decodeURIComponent(location.hash.slice(9)));
    const source = new URL(input.url);
    const match = source.pathname.match(/^\/gallery\/(\d{3,18})(?:\/|$)/);
    if (source.protocol !== 'https:' || !['www.behance.net','behance.net'].includes(source.hostname) || !match) throw Error();
    const images = [...new Set(input.images.map(publicImage).filter(Boolean))];
    const title = String(input.title || '').trim().slice(0,180);
    if (!title || !images.length) throw Error();
    const id = 'behance-' + match[1];
    const preview = $('galleryPreview');
    preview.hidden = false;
    $('gallerySummary').textContent = title + ' — ' + images.length + ' صورة. راجع العدد قبل النشر.';
    $('galleryPublish').addEventListener('click', async () => {
      if (!token) { inform('سجّل دخول الإدارة في الصفحة دي الأول.', true); return; }
      if (busy) return;
      lock(true);
      try {
        const remote = await readRepoFile('data/projects.json');
        const existing = remote.value.find(item => item.id === id);
        const category = $('galleryCategory').value;
        const project = {id, behance_id:match[1], title, category, category_label:mediaCategories[category],
          source:'behance', url:'https://www.behance.net'+source.pathname, cover:publicImage(input.cover)||images[0],
          images, modules:images.map(url=>({type:'image',url})), browser_public_scan:true,
          browser_checked_at:new Date().toISOString()};
        const update = existing && addGalleryImages(existing, images);
        if (update && !update.added) {
          inform('كل الصور اللي اتحمّلت من صفحة Behance موجودة بالفعل.'); return;
        }
        const next = existing ? remote.value.map(item => item.id === id ? update.project : item) : [project, ...remote.value];
        await api('/contents/data/projects.json', {method:'PUT', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({branch:BRANCH, sha:remote.sha, message:'Import public Behance gallery '+match[1],
            content:textToBase64(JSON.stringify(next,null,2)+'\n')})});
        catalog = next; render();
        $('galleryPublish').disabled = true;
        $('gallerySummary').textContent = (update ? 'تمت إضافة صور جديدة: ' + update.added + '. ' : 'اتحفظ المشروع. ') + 'هيظهر للزوار بعد ما Cloudflare يكمّل النشر.';
        history.replaceState(null,'',location.pathname);
      } catch(error) { inform(error.message,true); } finally { lock(false); }
    });
  } catch { inform('تعذّر قراءة بيانات المشروع. افتح المشروع على Behance وحاول من المفضلة تاني.',true); }
}

const syncButton = $('syncBehance');
if (syncButton) {
  syncButton.addEventListener('click', async () => {
    if (!token || syncButton.disabled) return;
    syncButton.disabled = true;
    try {
      const response = await fetch(API + '/actions/workflows/sync-projects.yml/dispatches', {
        method: 'POST',
        headers: {...apiHeaders(), 'Content-Type': 'application/json'},
        body: JSON.stringify({ref: BRANCH})
      });
      if (!response.ok) {
        const hint = response.status === 403 || response.status === 404
          ? 'استخدم رابط تشغيل المزامنة من GitHub، ثم اضغط Run workflow. أو فعّل Actions: write لمفتاح الإدارة.'
          : 'تعذّر تأكيد الطلب. راجع سجل التشغيل على GitHub قبل إعادة المحاولة.';
        throw Error(hint);
      }
      $('syncStatus').textContent = 'بدأ طلب المزامنة. تابع سجل التشغيل من الرابط، ثم افتح المعرض بعد اكتمال النشر.';
    } catch (error) {
      $('syncStatus').textContent = error.message;
    } finally {
      syncButton.disabled = false;
    }
  });
}
$('publishBtn').addEventListener('click',publish);
$('backupBtn').addEventListener('click',()=>{
  if(!token||!catalog.length){inform('ادخل لوحة الإدارة الأول',true);return;}
  const payload={exportedAt:new Date().toISOString(),repository:OWNER+'/'+REPO,siteControls:controls.normalizeControls({...settings,order}),catalog};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='omar-maro-projects-backup-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  inform('تم تنزيل نسخة احتياطية للمشاريع والإعدادات على جهازك.');
});
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;token=$('adminToken').value.trim();if(!token){inform('ادخل مفتاح GitHub',true);return;}$('adminToken').value='';lock(true);
 try{
  const user=await api('https://api.github.com/user');if(user.login!==OWNER)throw Error('المفتاح مرتبط بحساب '+user.login+' وليس حساب مالك هذا الموقع');await load();$('accountName').textContent=user.login;$('loginPanel').hidden=true;$('editor').hidden=false;inform('تم تسجيل الدخول إلى لوحة الإدارة.');
 }catch(err){token='';inform('تعذّر الاتصال: '+err.message,true);}finally{lock(false);}
});
$('disconnect').addEventListener('click',()=>{if(dirty&&!confirm('عندك تعديلات لم تنشر. هل تريد تسجيل الخروج وإلغاءها؟'))return;token='';sha='';catalog=[];settings=controls.normalizeControls({});order=[];dirty=false;$('editor').hidden=true;$('loginPanel').hidden=false;inform('اتقفلت جلسة الإدارة.');});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
})();