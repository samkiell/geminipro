export type Product={slug:string;name:string;price:number;kind:string;available:boolean;note:string;category:string};
export const products:Product[]=[
{slug:'buff-1b',name:'buff 1B',price:500,kind:'buff-invite',available:true,note:'1B Muse buff tokens to your own account',category:'Muse'},
{slug:'buff-2b',name:'buff 2B',price:900,kind:'buff-invite',available:true,note:'2B Muse buff tokens to your own account',category:'Muse'},
{slug:'buff-3b',name:'buff 3B',price:1200,kind:'buff-invite',available:true,note:'3B Muse buff tokens to your own account',category:'Muse'},
{slug:'gemini-pro',name:'Gemini Pro',price:0,kind:'ready-account',available:false,note:'coming soon, supplier route being proven',category:'Gemini'},
{slug:'chatgpt-plus',name:'ChatGPT Plus',price:0,kind:'ready-account',available:false,note:'coming soon',category:'AI subs'}];
export const money=(n:number)=>'₦'+n.toLocaleString('en-NG');
export const referralEarn=(price:number)=>Math.floor(price/3);
export const creditExpiry=(from=new Date())=>new Date(from.getTime()+60*864e5);
