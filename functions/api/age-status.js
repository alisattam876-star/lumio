import {json,validateAgeCookie} from "./_lib.js";
export async function onRequestGet({request,env}){
  const eligible=await validateAgeCookie(request,env);
  return json({eligible});
}
