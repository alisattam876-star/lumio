const COOKIE="lumio_adult";
const MAX_AGE_SECONDS=60*60*12;
const encoder=new TextEncoder();
function json(data,status=200,headers={}){
  return new Response(JSON.stringify(data),{status,headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Cache-Control":"no-store, max-age=0",
    "X-Content-Type-Options":"nosniff",
    ...headers
  }});
}
function getCookie(request,name){
  const raw=request.headers.get("Cookie")||"";
  for(const item of raw.split(";")){
    const index=item.indexOf("=");
    if(index<0)continue;
    if(item.slice(0,index).trim()===name)return decodeURIComponent(item.slice(index+1).trim());
  }
  return "";
}
function toB64Url(bytes){
  let binary="";
  for(const byte of bytes)binary+=String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function fromB64Url(value){
  const padded=value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4);
  const binary=atob(padded);
  return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
async function sign(payload,secret){
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return toB64Url(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(payload))));
}
async function validateAgeCookie(request,env){
  const secret=env.AGE_GATE_SECRET;
  if(!secret||secret.length<32)return false;
  const token=getCookie(request,COOKIE);
  const [payload,signature,extra]=token.split(".");
  if(!payload||!signature||extra)return false;
  let expected;
  try{expected=await sign(payload,secret);}catch{return false;}
  if(expected.length!==signature.length)return false;
  let mismatch=0;
  for(let i=0;i<expected.length;i++)mismatch|=expected.charCodeAt(i)^signature.charCodeAt(i);
  if(mismatch!==0)return false;
  try{
    const data=JSON.parse(new TextDecoder().decode(fromB64Url(payload)));
    return data.adult===true&&Number.isFinite(data.exp)&&data.exp>Math.floor(Date.now()/1000);
  }catch{return false;}
}
function ageFromDate(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return -1;
  const dob=new Date(value+"T00:00:00Z");
  if(Number.isNaN(dob.getTime())||dob.toISOString().slice(0,10)!==value)return -1;
  const now=new Date();
  let age=now.getUTCFullYear()-dob.getUTCFullYear();
  if(now.getUTCMonth()<dob.getUTCMonth()||(now.getUTCMonth()===dob.getUTCMonth()&&now.getUTCDate()<dob.getUTCDate()))age--;
  return age;
}
function sameOrigin(request){
  const origin=request.headers.get("Origin");
  if(!origin)return true;
  try{return new URL(origin).host===new URL(request.url).host;}catch{return false;}
}
export {json,sign,validateAgeCookie,ageFromDate,sameOrigin,COOKIE,MAX_AGE_SECONDS};
