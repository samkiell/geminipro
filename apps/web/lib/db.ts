import postgres from 'postgres';
export const sql=process.env.DATABASE_URL?postgres(process.env.DATABASE_URL,{max:3,ssl:'require'}):null;
export const dbReady=Boolean(sql);
