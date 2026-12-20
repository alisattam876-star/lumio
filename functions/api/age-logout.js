import {json,COOKIE,sameOrigin} from "./_lib.js";
export async function onRequestPost({request}){
  if(!sameOrigin(request))return json({error:"origin_denied"},403);
  const secure=new URL(request.url).protocol==="https:"?"; Secure":"";
  return json({ok:true},200,{"Set-Cookie":`${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`});
}
