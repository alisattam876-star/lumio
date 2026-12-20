import {json,sign,ageFromDate,sameOrigin,COOKIE,MAX_AGE_SECONDS} from "./_lib.js";
export async function onRequestPost({request,env}){
  if(!sameOrigin(request))return json({error:"origin_denied"},403);
  if(!env.AGE_GATE_SECRET||env.AGE_GATE_SECRET.length<32)return json({error:"age_gate_not_configured"},503);
  let body;
  try{body=await request.json();}catch{return json({error:"invalid_request"},400);}
  if(body?.confirmed!==true||ageFromDate(body?.dob)<18)return json({error:"under_18"},403);
  // The date is checked in memory only and is never persisted or logged.
  const now=Math.floor(Date.now()/1000);
  const payload=btoa(JSON.stringify({adult:true,iat:now,exp:now+MAX_AGE_SECONDS})).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const signature=await sign(payload,env.AGE_GATE_SECRET);
  const secure=new URL(request.url).protocol==="https:"?"; Secure":"";
  const cookie=`${COOKIE}=${payload}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${secure}`;
  return json({eligible:true,expiresIn:MAX_AGE_SECONDS},200,{"Set-Cookie":cookie});
}
