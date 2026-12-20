import {json,validateAgeCookie} from "./_lib.js";
export async function onRequestPost({request,env}){
  if(!(await validateAgeCookie(request,env)))return json({error:"age_required"},403);
  // AI provider integration is intentionally disabled in this preview.
  return json({error:"ai_disabled"},503);
}
