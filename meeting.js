'use strict';
const meetingKey='sjtu-hkio-panel-20261202-v1';
const meetingFields=window.MEETING_FIELDS, meetingIds=Object.keys(meetingFields);
let meetingCurrent='',meetingMode='',meetingMessage='',meetingDraft={},meetingBase='',meetingReadError=false;
function meetingRead(){
  try{const book=JSON.parse(localStorage.getItem(meetingKey)||'{}');if(!book||Array.isArray(book)||typeof book!=='object')throw Error();meetingReadError=false;return book;}
  catch{meetingReadError=true;return {};}
}
function meetingNext(book,after){
  const idx=meetingIds.indexOf(after);
  return [...meetingIds.slice(idx+1),...meetingIds.slice(0,idx+1)].find(id=>!book[id])||'';
}
function meetingLabel(status){
  return ({approved:t('Approved','已同意'),amended:t('Amended','已修訂'),deferred:t('Deferred','待跟進')})[status]||t('Pending','待審閱');
}
function meetingVisit(id,mode,book){
  meetingCurrent=id;meetingMode=mode;meetingBase=JSON.stringify(book[id]||null);
  meetingDraft=JSON.parse(JSON.stringify(book[id]||{}));meetingDraft.values??={};
}
function meetingPage(){
  const book=meetingRead();
  if(!meetingCurrent&&meetingNext(book,''))meetingVisit(meetingNext(book,''),'',book);
  const id=meetingCurrent,fields=meetingFields[id], a=P.actions.find(x=>x.id===id);
  const pending=meetingIds.filter(k=>!book[k]).length, holds=meetingIds.filter(k=>book[k]?.status==='deferred').length;
  const approved=meetingIds.length-pending-holds;
  const text=(en,zh)=>e(t(en,zh));
  let html=banner(t('Accreditation panel','認證小組'),t('Meeting review','會議審閱'),t('Approve the English application wording or amend it here. Each saved decision opens the next pending item.','可直接同意或修訂英文申請內容。儲存後會自動開啟下一個待審項目。'));
  html+='<div class="meeting-progress" role="status">'+e(meetingMessage)+' <strong>'+approved+' / 16 '+text('approved','已同意')+'</strong> · '+pending+' '+text('pending','待審閱')+' · '+holds+' '+text('deferred','待跟進')+'</div>';
  if(meetingReadError)html+='<p role="alert">'+text('Browser storage is unavailable. Open this site in a browser with local storage enabled before voting.','無法使用本機儲存。請在允許本機儲存的瀏覽器開啟網站。')+'</p>';
  if(id){
    html+='<section class="meeting-card"><p class="eyebrow">'+id+' · '+text('Decision '+(meetingIds.indexOf(id)+1)+' of 16','第 '+(meetingIds.indexOf(id)+1)+' 項，共 16 項')+'</p><h2 id="meeting-heading" tabindex="-1">'+e(tr(a.title))+'</h2><p>'+e(tr(a.evidence))+'</p>';
    if(book[id])html+='<p class="metadata">'+text('Recorded decision','已記錄決定')+' · '+e(meetingLabel(book[id].status))+'</p>';
    const edit=meetingMode==='edit',defer=meetingMode==='defer';
    if(!edit&&!defer)html+='<div class="meeting-buttons"><button id="meet-yes" class="meet-yes">'+text('✓ Approve & next','✓ 同意並繼續')+'</button><button id="meet-edit" class="meet-edit">'+text('✗ Amend here','✗ 在此修訂')+'</button><button id="meet-defer" class="meet-minor">'+text('Defer','稍後處理')+'</button></div>';
    if(!defer){
      html+='<h3>'+text(edit?'Edit application wording':'Current application wording',edit?'修改申請內容':'現行申請內容')+'</h3>';
      for(const f of fields){
        const value=(edit?meetingDraft.values:book[id]?.values)?.[f.key]??f.body;
        const label=(f.key.startsWith('D')?'D2':'Dossier')+' · '+f.label;
        html+=edit?'<label class="meet-field">'+e(label)+'<textarea lang="en" data-field="'+f.key+'" rows="'+Math.max(2,Math.min(6,Math.ceil(value.length/80)))+'">'+e(value)+'</textarea></label>':'<div class="meet-passage"><strong>'+e(label)+'</strong><p lang="en">'+e(value)+'</p></div>';
      }
    }
    if(edit||defer){
      html+='<label class="meet-field">'+text(defer?'Follow-up needed (owner and due date if known)':'Decision note (optional)',defer?'待辦事項（如知悉請填寫負責人及期限）':'決定備註（選填）')+'<textarea id="meet-note" rows="2">'+e(meetingDraft.note||'')+'</textarea></label>';
      html+='<label class="meet-field">'+text('Reviewer / evidence reference (optional)','審閱人／憑證編號（選填）')+'<input id="meet-proof" value="'+e(meetingDraft.proof||'')+'"></label><div class="meeting-buttons"><button id="meet-save" class="meet-yes">'+text(edit?'✓ Save amendment & next':'Save deferral & next',edit?'✓ 儲存修訂並繼續':'儲存待辦並繼續')+'</button><button id="meet-cancel" class="meet-minor">'+text('Cancel','取消')+'</button></div>';
    }
    html+='<p id="meet-error" role="alert"></p></section>';
  }else{
    html+='<section class="meeting-card"><h2 id="meeting-heading" tabindex="-1">'+text(holds?'First pass complete':'Wording review complete',holds?'已完成第一輪審閱':'已完成文字審閱')+'</h2><p>'+text(holds?'Reopen deferred items below when the evidence is available.':'Download the reviewed Word package and check any outstanding evidence before submission.',holds?'取得佐證後，可在下方重開待辦事項。':'請下載會議版 Word，並於遞交前核實尚待補交的佐證。')+'</p></section>';
  }
  html+='<section class="meeting-tools"><button id="meet-export" class="outline">'+text('Download reviewed Word package','下載已審閱 Word 套件')+'</button><span id="meet-download-status" role="status"></span><p class="small">'+text('Use one recorder for the call. Decisions are saved in this browser. The Word download includes agreed wording and deferred items. Evidence closure is tracked separately in Excel.','請指定一人於會議記錄。決定儲存在此瀏覽器。Word 包含議定文字及待辦事項；憑證完成情況另記於 Excel。')+'</p></section>';
  html+='<details class="meeting-list"'+(!id&&holds?' open':'')+'><summary>'+text('All 16 decisions · reopen an item','全部 16 項決定・重新開啟項目')+'</summary><div>'+meetingIds.map(k=>'<button data-meet-jump="'+k+'"><b>'+k+'</b> '+e(tr(P.actions.find(v=>v.id===k).title))+' <em>'+e(meetingLabel(book[k]?.status))+'</em></button>').join('')+'</div></details>';
  return html;
}
function meetingDraw(focus){
  render();const el=document.querySelector(focus||'#meeting-heading');if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});}
}
function meetingCommit(kind){
  const id=meetingCurrent,book=meetingRead(),error=document.getElementById('meet-error');
  if(meetingReadError){error.textContent=t('Could not read the saved decisions.','未能讀取已儲存決定。');return;}
  if(meetingBase!==JSON.stringify(book[id]||null)){error.textContent=t('This item changed in another tab. Reopen it below to review the latest decision.','另一分頁已更新此項目，請在下方重新開啟。');return;}
  const fields=meetingFields[id];let values={...meetingDraft.values};
  if(kind==='deferred'&&!meetingDraft.note?.trim()){error.textContent=t('Enter what is needed before this item can be approved.','請填寫尚待處理的事項。');return;}
  if(kind==='amended'){
    for(const f of fields){if(values[f.key]!==undefined){values[f.key]=values[f.key].trim();if(!values[f.key]){error.textContent=t('Enter wording for each field.','請填妥各欄文字。');return;}if(values[f.key]===f.body)delete values[f.key];}}
    if(!Object.keys(values).length){error.textContent=t('Change the wording, or choose Cancel and approve the current text.','請修改文字，或取消後同意現有文字。');return;}
  }
  if(kind==='approved'&&Object.keys(values).length)kind='amended';
  book[id]={status:kind,values,proof:meetingDraft.proof||'',note:meetingDraft.note||'',time:new Date().toISOString()};
  try{localStorage.setItem(meetingKey,JSON.stringify(book));}catch{error.textContent=t('Could not save. This item remains open.','未能儲存，此項目仍然開啟。');return;}
  meetingMessage=id+' · '+meetingLabel(kind)+'.';meetingVisit(meetingNext(book,id),'',book);meetingDraw();
}
function wireMeeting(){
  const by=id=>document.getElementById(id);
  function on(id,event,fn){const el=by(id);if(el)el.addEventListener(event,fn);}
  on('meet-yes','click',()=>meetingCommit('approved'));
  for(const [btn,mode] of [['meet-edit','edit'],['meet-defer','defer'],['meet-cancel','']])on(btn,'click',()=>{meetingVisit(meetingCurrent,mode,meetingRead());meetingDraw(mode==='edit'?'[data-field]':mode==='defer'?'#meet-note':null);});
  document.querySelectorAll('[data-field]').forEach(el=>el.oninput=()=>meetingDraft.values[el.dataset.field]=el.value);
  on('meet-proof','input',ev=>meetingDraft.proof=ev.target.value);
  on('meet-note','input',ev=>meetingDraft.note=ev.target.value);
  on('meet-save','click',()=>meetingCommit(meetingMode==='edit'?'amended':'deferred'));
  document.querySelectorAll('[data-meet-jump]').forEach(el=>el.onclick=()=>{meetingMessage='';meetingVisit(el.dataset.meetJump,'',meetingRead());meetingDraw();});
  on('meet-export','click',async ev=>{
    const btn=ev.currentTarget, status=by('meet-download-status');btn.disabled=true;
    try{
      const book=meetingRead();if(meetingReadError)throw Error();
      status.textContent=t('Preparing Word…','正在建立 Word…');
      const r=await fetch('documents/meeting-master.docx');if(!r.ok)throw Error();
      const blob=reviewedDocx(await r.arrayBuffer(),book);
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='SJTU_HKIO_Reviewed_Meeting_Package.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      status.textContent=t('Download ready.','檔案可供下載。');
    }catch{status.textContent=t('Download failed. Open the hosted site and try again.','下載失敗，請開啟已發佈網站再試。');}finally{btn.disabled=false;}
  });
}
