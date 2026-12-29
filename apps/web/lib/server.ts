import crypto from 'crypto';
export const hash=(s:string)=>crypto.createHash('sha256').update(s+(process.env.ANALYTICS_SALT||'dev')).digest('hex');
export const sign=(s:string)=>crypto.createHmac('sha256',process.env.SESSION_SECRET||'dev-secret-change-me').update(s).digest('hex');
export const sessionCookie=(email:string,username:string)=>{const p=Buffer.from(JSON.stringify({email,username,exp:Date.now()+7*864e5})).toString('base64url');return `${p}.${sign(p)}`};
export const readSession=(v?:string)=>{try{if(!v)return null;const[p,s]=v.split('.');if(sign(p)!==s)return null;const d=JSON.parse(Buffer.from(p,'base64url').toString());return d.exp>Date.now()?d:null}catch{return null}};
export const abuseReason=(a?:string,b?:string)=>a&&b&&a===b?'referral credit blocked: same network/device as referrer. appeal in support if this is a shared school/hostel network.':null;
export async function sendEmail(to:string,subject:string,html:string){if(!process.env.RESEND_API_KEY)return{skipped:true,reason:'RESEND_API_KEY missing'};const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.RESEND_FROM||'samkiel subs <hello@samkielsubs.cv>',to,subject,html})});return{ok:r.ok,status:r.status}}
