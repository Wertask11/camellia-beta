/** Oversized conversation JSON is segmented without dropping messages or changing v3/v4 records. */
export const ARCHIVE_CHUNK_FORMAT='conversation-chunks-v1';
export function expandConversationChunks(entries:Array<Record<string,unknown>>) {
 const parts=new Map<string,Record<string,unknown>>();
 for(const entry of entries)if(entry.source==='camellia-beta-localStorage'&&entry.kind==='conversation-segment'){
  if(typeof entry.archiveKey!=='string'||parts.has(entry.archiveKey)||entry.truncated||typeof entry.content!=='string')throw new Error('REMOTE_ARCHIVE_INCOMPLETE');
  parts.set(entry.archiveKey,entry);
 }
 return entries.map(entry=>{
  if(entry.source!=='camellia-beta-localStorage'||entry.kind!=='conversation'||typeof entry.content!=='string')return entry;
  let header;try{header=JSON.parse(entry.content);}catch{throw new Error('REMOTE_ARCHIVE_INVALID');}
  if(header.archiveFormat!==ARCHIVE_CHUNK_FORMAT)return entry;
  if(!Array.isArray(header.parts)||!header.parts.length||header.parts.length>2000||new Set(header.parts).size!==header.parts.length||typeof header.id!=='string')throw new Error('REMOTE_ARCHIVE_INVALID');
  const content=header.parts.map((key:unknown,index:number)=>{
   if(typeof key!=='string')throw new Error('REMOTE_ARCHIVE_INVALID');
   const part=parts.get(key);if(!part)throw new Error('REMOTE_ARCHIVE_INCOMPLETE');
   const value=JSON.parse(String(part.content));
   if(value.owner!==header.id||value.index!==index||value.total!==header.parts.length||typeof value.text!=='string')throw new Error('REMOTE_ARCHIVE_INVALID');
   return value.text;
  }).join('');
  const full=JSON.parse(content);
  if(full.id!==header.id||!Array.isArray(full.messages))throw new Error('REMOTE_CONVERSATION_INVALID');
  return {...entry,content};
 });
}
