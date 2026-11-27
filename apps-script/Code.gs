/* The Evolution of Conflict. Deploy as owner, Anyone. Keep the spreadsheet private. */
var SCHEMA={Sessions:['session_id','session_name','status','created_at','locked_at','configuration','simulation_seed','snapshot_id','test_only','started'],Participants:['session_id','participant_id','display_name','character_id','browser_id_hash','idempotency_key_hash','registered_at','receipt_id','full_name','student_id','status'],Snapshots:['snapshot_id','session_id','created_at','participants_json'],Results:['session_id','version_id','chunk_index','chunk_count','payload','committed','created_at'],SimulationRuns:['run_id','session_id','snapshot_id','random_seed','simulation_configuration','created_at','run_status'],Audit:['created_at','action','session_id','subject']};
var STRATEGY_IDS=['hawk','dove','tft','grim','random','anti','turn'];
function props_(){return PropertiesService.getScriptProperties();}
function db_(){var id=props_().getProperty('SPREADSHEET_ID');if(!id)fail_('CONFIG','SPREADSHEET_ID is not configured.');return SpreadsheetApp.openById(id);}
function setup(){var actor=Session.getActiveUser().getEmail();if(!actor||actor!==Session.getEffectiveUser().getEmail())fail_('UNAUTHORIZED','Setup is restricted to the signed-in script owner.');var p=props_(),ss=SpreadsheetApp.getActiveSpreadsheet();if(ss&&!p.getProperty('SPREADSHEET_ID'))p.setProperty('SPREADSHEET_ID',ss.getId());if(!p.getProperty('SIGNING_SECRET'))p.setProperty('SIGNING_SECRET',Utilities.getUuid()+Utilities.getUuid());if(!p.getProperty('HASH_PEPPER'))p.setProperty('HASH_PEPPER',Utilities.getUuid()+Utilities.getUuid());var book=db_();Object.keys(SCHEMA).forEach(function(name){var sheet=book.getSheetByName(name)||book.insertSheet(name);if(sheet.getLastRow()===0){sheet.getRange(1,1,1,SCHEMA[name].length).setValues([SCHEMA[name]]);sheet.setFrozenRows(1);}if(name==='Participants'){var maxRows=sheet.getMaxRows();if(maxRows<20001)sheet.insertRowsAfter(maxRows,20001-maxRows);sheet.getRange(2,1,20000,SCHEMA[name].length).setNumberFormat('@');}});return 'Schema initialized. Set ADMIN_SECRET (at least 20 characters) in Project Settings > Script properties. No secrets are returned.';}
function fail_(code,message,retryable){var e=new Error(message||code);e.code=code;e.retryable=!!retryable;throw e;}
function safe_(s,max){if(typeof s!=='string'||!s.trim()||s.length>max||/[\u0000-\u001f<>]/.test(s))fail_('VALIDATION','اطلاعات ورودی نامعتبر است.');return s.trim();}
function formulaSafe_(s){return /^[=+\-@\t\r]/.test(String(s))?"'"+s:s;}
function original_(s){return String(s).replace(/^'(?=[=+\-@])/,'');}
function validId_(id){if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(id))fail_('VALIDATION','شناسهٔ جلسه نامعتبر است.');return id;}
function digest_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');}
function hash_(value){return digest_(props_().getProperty('HASH_PEPPER')+':'+value);}
function constant_(a,b){var x=a.length^b.length;for(var i=0;i<Math.max(a.length,b.length);i++)x|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return x===0;}
function sign_(value){return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value,props_().getProperty('SIGNING_SECRET')));}
function auth_(token){if(typeof token!=='string'||token.length>1000)fail_('UNAUTHORIZED','ورود مدرس لازم است.');var parts=token.split('.');if(parts.length!==2||!constant_(sign_(parts[0]),parts[1]))fail_('UNAUTHORIZED','نشست مدرس معتبر نیست.');var payload;try{payload=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());}catch(e){fail_('UNAUTHORIZED','نشست نامعتبر.');}if(payload.role!=='admin'||payload.exp<Date.now())fail_('UNAUTHORIZED','نشست مدرس منقضی شده.');return payload;}
function login_(secret){var p=props_(),expected=p.getProperty('ADMIN_SECRET');if(!expected||expected.length<20)fail_('CONFIG','مدرس باید ADMIN_SECRET را با حداقل ۲۰ نویسه تنظیم کند.');var cache=CacheService.getScriptCache();if(Number(cache.get('login_failures')||0)>=12)fail_('BUSY','ورود موقتاً محدود شده؛ چند دقیقه بعد تلاش کنید.',true);if(typeof secret!=='string'||secret.length>500||!constant_(digest_(secret),digest_(expected))){cache.put('login_failures',String(Number(cache.get('login_failures')||0)+1),300);fail_('UNAUTHORIZED','رمز مدرس صحیح نیست.');}var exp=Date.now()+Math.min(7200000,Number(p.getProperty('ADMIN_TTL_MS')||3600000));var body=Utilities.base64EncodeWebSafe(JSON.stringify({role:'admin',exp:exp,nonce:Utilities.getUuid()}));return {token:body+'.'+sign_(body),expiresAt:exp};}
function rows_(book,name){var sheet=book.getSheetByName(name);if(!sheet)fail_('CONFIG','Run setup first.');var n=sheet.getLastRow()-1;if(n>20000)fail_('CAPACITY','Archive old classroom sessions.');return {sheet:sheet,rows:n?sheet.getRange(2,1,n,SCHEMA[name].length).getValues():[]};}
function findSession_(book,id){validId_(id);var cache=CacheService.getScriptCache(),hint=Number(cache.get('session-row:'+id)),sheet=book.getSheetByName('Sessions');if(hint>=2&&hint<=20001){var cachedRow=sheet.getRange(hint,1,1,SCHEMA.Sessions.length).getValues()[0];if(cachedRow[0]===id)return {sheet:sheet,row:cachedRow,number:hint};}var data=rows_(book,'Sessions'),index=data.rows.findIndex(function(r){return r[0]===id;});if(index<0)fail_('SESSION','جلسه پیدا نشد.');cache.put('session-row:'+id,String(index+2),21600);return {sheet:data.sheet,row:data.rows[index],number:index+2};}
function publicSession_(r){return {id:r[0],name:original_(r[1]),status:r[2],testOnly:r[8]===true};}
function receipt_(r){return {id:r[1],name:original_(r[2]),strategy:r[3],registeredAt:r[6],receipt:r[7]};}
function privateParticipant_(r){var out=receipt_(r);out.fullName=original_(r[8]);out.studentId=String(r[9]);return out;}
function lock_(fn){var lock=LockService.getScriptLock();if(!lock.tryLock(200))fail_('BUSY','سرور کمی شلوغه؛ دوباره تلاش می‌کنیم.',true);try{return fn(db_());}finally{try{SpreadsheetApp.flush();}finally{lock.releaseLock();}}}
function register_(p){
 validId_(p.sessionId);safe_(p.browserId,80);safe_(p.key,80);var bh=hash_(p.browserId),kh=hash_(p.key),cache=CacheService.getScriptCache(),cacheKey='receipt-row:'+p.sessionId+':'+kh,hint=Number(cache.get(cacheKey));
 // A cache entry is only a row hint. Read the committed Sheet row again before returning a receipt.
 // Cache misses and stale hints always fall back to the authoritative, locked uniqueness checks.
 if(hint>=2&&hint<=20001){var hinted= db_().getSheetByName('Participants').getRange(hint,1,1,SCHEMA.Participants.length).getValues()[0];if(hinted[0]===p.sessionId&&hinted[5]===kh){if(hinted[4]!==bh)fail_('CONFLICT','درخواست ثبت نامعتبر است.');if(hinted[10]!=='active')fail_('RESET','ثبت‌نام بازنشانی شده؛ دوباره انتخاب کن.');return receipt_(hinted);}}
 return lock_(function(book){
  var data=rows_(book,'Participants'),entries=data.rows.filter(function(r){return r[0]===p.sessionId;});
  var idem=entries.find(function(r){return r[5]===kh;});
  if(idem){if(idem[4]!==bh)fail_('CONFLICT','درخواست ثبت نامعتبر است.');if(idem[10]!=='active')fail_('RESET','ثبت‌نام بازنشانی شده؛ دوباره انتخاب کن.');cache.put(cacheKey,String(data.rows.indexOf(idem)+2),21600);return receipt_(idem);}
  var old=entries.find(function(r){return r[4]===bh&&r[10]==='active';});if(old)return receipt_(old);
  var s=findSession_(book,p.sessionId);if(s.row[2]!=='open')fail_('LOCKED','ثبت‌نام بسته شده است.');
  if(entries.filter(function(r){return r[10]==='active';}).length>=100)fail_('CAPACITY','ظرفیت این جلسه تکمیل شده.');
  var name=safe_(p.name,24),full=safe_(p.fullName,80),student=String(p.studentId||'').replace(/[۰-۹]/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);}).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);});
  if(!/^\d{9}$/.test(student)||full.split(/\s+/).length<2||STRATEGY_IDS.indexOf(p.strategy)<0)fail_('VALIDATION','نام و نام خانوادگی و شمارهٔ دانشجویی ۹ رقمی لازم است.');
  var row=[p.sessionId,Utilities.getUuid(),formulaSafe_(name),p.strategy,bh,kh,new Date().toISOString(),Utilities.getUuid(),formulaSafe_(full),student,'active'];
  // One authoritative row. No secondary "used" state exists.
  data.sheet.getRange(data.rows.length+2,1,1,row.length).setValues([row]);cache.put(cacheKey,String(data.rows.length+2),21600);return receipt_(row);
 });
}
function recover_(p){validId_(p.sessionId);safe_(p.browserId,80);var hash=hash_(p.browserId);var data=rows_(db_(),'Participants');var r=data.rows.find(function(row){return row[0]===p.sessionId&&row[4]===hash&&row[10]==='active';});return r?receipt_(r):null;}
function audit_(book,action,session,subject){book.getSheetByName('Audit').appendRow([new Date().toISOString(),action,session||'',subject||'']);}
function admin_(action,p){auth_(p.token);return lock_(function(book){
 if(action==='createSession'){var id=Utilities.getUuid(),row=[id,formulaSafe_(safe_(p.name,100)),'open',new Date().toISOString(),'','{}',Utilities.getUuid(),'',!!p.testOnly,false];book.getSheetByName('Sessions').appendRow(row);audit_(book,action,id,'');return publicSession_(row);}
 var s=findSession_(book,p.sessionId),r=s.row;
 var participants=rows_(book,'Participants'),active=participants.rows.filter(function(a){return a[0]===p.sessionId&&a[10]==='active';});
 if(action==='remove'){if(r[2]!=='open')fail_('LOCKED','لابی باید باز باشد.');var index=participants.rows.findIndex(function(a){return a[0]===p.sessionId&&a[1]===p.participantId;});if(index<0)fail_('NOT_FOUND','شرکت‌کننده پیدا نشد.');participants.sheet.getRange(index+2,11).setValue('removed');audit_(book,action,p.sessionId,p.participantId);return true;}
 if(action==='reopen'){if(r[9]===true)fail_('STARTED','بعد از شروع بازی، جلسهٔ جدید بسازید.');r[2]='open';r[4]='';r[7]='';s.sheet.getRange(s.number,1,1,r.length).setValues([r]);audit_(book,action,p.sessionId,'');return publicSession_(r);}
 if(action==='lock'){
  if(r[7]){var prev=rows_(book,'Snapshots').rows.find(function(a){return a[0]===r[7];});if(prev)return {id:prev[0],participants:JSON.parse(prev[3])};}
  if(r[2]!=='open')fail_('LOCKED','لابی بسته است.');
  var snapshot={id:Utilities.getUuid(),participants:active.map(function(a){return {id:a[1],name:original_(a[2]),strategy:a[3]};})};
  if(snapshot.participants.length<2)fail_('VALIDATION','حداقل دو شرکت‌کننده لازم است.');
  book.getSheetByName('Snapshots').appendRow([snapshot.id,p.sessionId,new Date().toISOString(),JSON.stringify(snapshot.participants)]);
  r[2]='locked';r[4]=new Date().toISOString();r[7]=snapshot.id;s.sheet.getRange(s.number,1,1,r.length).setValues([r]);audit_(book,action,p.sessionId,snapshot.id);return snapshot;
 }
 if(action==='publish'){
  if(r[2]!=='locked'||!r[7])fail_('LOCKED','ابتدا ثبت‌نام را ببندید.');
  // Whitelist public result fields. Real names, IDs, browser credentials never enter Results.
  var clean=cleanResult_(p.result);if(clean.snapshotId!==r[7])fail_('SNAPSHOT','Snapshot mismatch.');
  var json=JSON.stringify(clean);if(json.length>280000)fail_('SIZE','نتیجه بیش از حد بزرگ است.');var version=Utilities.getUuid(),chunks=[];
  for(var offset=0;offset<json.length;offset+=35000)chunks.push(json.slice(offset,offset+35000));
  var table=book.getSheetByName('Results'),start=table.getLastRow()+1;
  table.getRange(start,1,chunks.length,7).setValues(chunks.map(function(c,i){return[p.sessionId,version,i,chunks.length,c,false,new Date().toISOString()];}));
  SpreadsheetApp.flush();table.getRange(start,6,chunks.length,1).setValues(chunks.map(function(){return[true];}));
  var runId=hash_(r[7]+clean.seed+JSON.stringify(clean.config)).slice(0,32),runs=rows_(book,'SimulationRuns'),existingRun=runs.rows.findIndex(function(a){return a[0]===runId;});if(existingRun<0){runs.sheet.appendRow([runId,p.sessionId,r[7],clean.seed,JSON.stringify(clean.config),new Date().toISOString(),clean.champions?'championship_complete':'running']);}else{runs.sheet.getRange(existingRun+2,7).setValue(clean.champions?'championship_complete':'running');}r[5]=JSON.stringify(clean.config);r[6]=clean.seed;r[9]=true;s.sheet.getRange(s.number,1,1,r.length).setValues([r]);CacheService.getScriptCache().remove('results:'+p.sessionId);return {version:version};
 }
 fail_('ACTION','عملیات ناشناخته.');
 });}
function cleanResult_(p){
 if(!p||!Array.isArray(p.history)||p.history.length>250)fail_('VALIDATION','نتیجه نامعتبر است.');
 function agent(a){if(!a||STRATEGY_IDS.indexOf(a.strategy)<0)fail_('VALIDATION','شخصیت نامعتبر.');return {id:validId_(a.id),name:safe_(a.name,60),strategy:a.strategy,human:!!a.human,parent:a.parent?validId_(a.parent):null,ancestor:a.ancestor?validId_(a.ancestor):null,born:Number(a.born)||0,score:Number(a.score)||0,rounds:Number(a.rounds)||0};}
 return {version:1,snapshotId:validId_(p.snapshotId),seed:safe_(p.seed,100),config:{rounds:Number(p.config.rounds),error:Number(p.config.error),eliminations:Number(p.config.eliminations),warmups:Number(p.config.warmups),maxGenerations:Number(p.config.maxGenerations),humanThreshold:Number(p.config.humanThreshold),payoffs:{hh:Number(p.config.payoffs.hh),hd:Number(p.config.payoffs.hd),dh:Number(p.config.payoffs.dh),dd:Number(p.config.payoffs.dd)}},initial:p.initial.map(agent),history:p.history.map(function(h){return {index:Number(h.index),generation:Number(h.generation),counts:STRATEGY_IDS.map(function(id){return Number(h.counts[STRATEGY_IDS.indexOf(id)])||0;}),humans:Number(h.humans),welfare:Number(h.welfare),outcomes:{hh:Number(h.outcomes.hh),dd:Number(h.outcomes.dd),asym:Number(h.outcomes.asym),alternating:Number(h.outcomes.alternating),transitions:Number(h.outcomes.transitions)},averages:STRATEGY_IDS.map(function(id,i){return h.averages[i]===null?null:Number(h.averages[i]);})};}),champions:p.champions?p.champions.map(agent):null,steps:Number(p.steps)||0};
}
function results_(p){validId_(p.sessionId);var data=rows_(db_(),'Results').rows.filter(function(r){return r[0]===p.sessionId&&r[5]===true;});if(!data.length)return null;var version=data[data.length-1][1],chunks=data.filter(function(r){return r[1]===version;}).sort(function(a,b){return a[2]-b[2];});if(chunks.length!==chunks[0][3])return null;return JSON.parse(chunks.map(function(r){return r[4];}).join(''));}
function dispatch_(p){
 if(!p||typeof p.action!=='string')fail_('VALIDATION','درخواست نامعتبر.');
 if(p.action==='login')return login_(p.secret);
 if(p.action==='session')return publicSession_(findSession_(db_(),p.sessionId).row);
 if(p.action==='register')return register_(p);
 if(p.action==='recover')return recover_(p);
 if(p.action==='results')return results_(p);
 if(p.action==='participants'){auth_(p.token);var book=db_(),s=findSession_(book,p.sessionId),rows=rows_(book,'Participants').rows;return Object.assign(publicSession_(s.row),{participants:rows.filter(function(r){return r[0]===p.sessionId&&r[10]==='active';}).map(privateParticipant_)});}
 return admin_(p.action,p);
}
function doPost(e){var output;try{if(!e||!e.postData||e.postData.contents.length>350000)fail_('SIZE','حجم درخواست نامعتبر است.');output={ok:true,data:dispatch_(JSON.parse(e.postData.contents))};}catch(err){output={ok:false,code:err.code||'SERVER',message:err.code?err.message:'سرور موقتاً در دسترس نیست.',retryable:err.code?!!err.retryable:true};}return ContentService.createTextOutput(JSON.stringify(output)).setMimeType(ContentService.MimeType.JSON);}
function doGet(e){if(e&&e.parameter&&e.parameter.bridge==='1')return HtmlService.createHtmlOutputFromFile('Bridge').setTitle('پل ثبت‌نام تکامل تعارض');return ContentService.createTextOutput(JSON.stringify({ok:true,service:'Evolution of Conflict',version:1})).setMimeType(ContentService.MimeType.JSON);}
function bridgeRequest(p){try{return {ok:true,data:dispatch_(p)};}catch(e){return {ok:false,code:e.code||'SERVER',message:e.code?e.message:'خطای موقت سرور',retryable:e.code?!!e.retryable:true};}}
