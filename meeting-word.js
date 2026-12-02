'use strict';
// Replace the stored XML member and retain every other Office package part byte-for-byte.
function reviewedDocx(buffer, decisions) {
  const bytes=new Uint8Array(buffer), view=new DataView(buffer);
  const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
  const decoder=new TextDecoder(), encoder=new TextEncoder();
  let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557) && u32(end)!==0x06054b50) end--;
  if(end<0 || u32(end)!==0x06054b50) throw Error('Invalid meeting template.');
  const central=u32(end+16), directory=bytes.slice(central,end), dir=new DataView(directory.buffer);
  const offsets=[];
  let entry, offset;
  for(let pos=central; pos<end; pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32)){
    if(u32(pos)!==0x02014b50) throw Error('Invalid template directory.');
    offsets.push(pos-central);
    if(decoder.decode(bytes.subarray(pos+46,pos+46+u16(pos+28)))==='word/document.xml'){
      entry=pos-central;offset=u32(pos+42);
    }
  }
  if(entry===undefined || u16(offset+8)!==0 || (u16(offset+6)&8)) throw Error('Select the meeting template from this site.');
  const start=offset+30+u16(offset+26)+u16(offset+28), oldSize=u32(offset+22);
  let xml=decoder.decode(bytes.subarray(start,start+oldSize));
  function update(key,make){
    const a='<!--'+key+'-start-->', b='<!--'+key+'-end-->';
    const first=xml.indexOf(a),last=xml.indexOf(b,first+a.length);
    if(first<0||last<0)throw Error('Wrong meeting template.');
    xml=xml.slice(0,first+a.length)+make(xml.slice(first+a.length,last))+xml.slice(last);
  }
  function wording(value){
    const lines=value.split(/\r?\n/).map(s=>s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'));
    return '<w:r><w:t xml:space="preserve">'+lines.join('</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r>';
  }
  for(const [id,decision] of Object.entries(decisions)){
    for(const field of window.MEETING_FIELDS[id]){
      const val=decision.values?.[field.key];
      if(decision.status==='amended' && val!==undefined && val!==field.body)update(field.key,old=>{
        const open=old.match(/^<w:p(?:\s[^>]*?)?>/)[0];
        const style=old.match(/<w:pPr(?:\s[^>]*?)?\/>|<w:pPr(?:\s[^>]*?)?>[\s\S]*?<\/w:pPr>/)?.[0]||'';
        const startMarks=(old.match(/<w:bookmarkStart\b[^>]*\/>/g)||[]).join('');
        const endMarks=(old.match(/<w:bookmarkEnd\b[^>]*\/>/g)||[]).join('');
        return open+style+startMarks+wording(val)+endMarks+'</w:p>';
      });
    }
    const status={approved:'Approve current wording',amended:'Approve amended wording',deferred:'Defer – evidence needed'}[decision.status];
    for(const [suffix,val] of Object.entries({status,proof:decision.proof,note:decision.note})){
      if(val)update(id+'_'+suffix,()=>'<w:sdtContent>'+wording(val)+'</w:sdtContent>');
    }
  }
  const content=encoder.encode(xml), delta=content.length-oldSize;
  let crc=0xffffffff;
  for(const b of content){crc^=b;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  crc=(crc^0xffffffff)>>>0;
  const header=bytes.slice(offset,start), local=new DataView(header.buffer);
  local.setUint32(14,crc,true);local.setUint32(18,content.length,true);local.setUint32(22,content.length,true);
  dir.setUint32(entry+16,crc,true);dir.setUint32(entry+20,content.length,true);dir.setUint32(entry+24,content.length,true);
  for(const p of offsets){const loc=dir.getUint32(p+42,true);if(loc>offset)dir.setUint32(p+42,loc+delta,true);}
  const tail=bytes.slice(end);new DataView(tail.buffer).setUint32(16,central+delta,true);
  return new Blob([bytes.subarray(0,offset),header,content,bytes.subarray(start+oldSize,central),directory,tail],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
