// Kata sandi diolah di browser. Server hanya menerima kuncinya, jadi login tidak membebani server
export const passwordRounds=600_000;
export async function passwordKey(username:string,password:string){
  const text=new TextEncoder(),material=await crypto.subtle.importKey('raw',text.encode(password.normalize('NFKC')),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:text.encode(`semestra-studio:${username.trim().toLowerCase()}`),iterations:passwordRounds},material,256);
  return [...new Uint8Array(bits)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
export function checkPassword(username:string,password:string){
  if(password.length<12||password.length>200||password.toLowerCase().includes(username))throw new Error('Kata sandi minimal 12 karakter dan tidak memuat nama pengguna.');
}
