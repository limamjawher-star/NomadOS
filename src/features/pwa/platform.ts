export type Platform='ios'|'android'|'mac'|'desktop';
export function platformFor(ua:string,platform:string,touchPoints:number):Platform{
 if(/iPhone|iPad|iPod/i.test(ua)||(/Mac/i.test(platform)&&touchPoints>1))return 'ios';
 if(/Android/i.test(ua))return 'android';
 return /Mac/i.test(platform)||/Macintosh/i.test(ua)?'mac':'desktop';
}
export function installInstructions(platform:Platform):string{
 if(platform==='ios')return 'In Safari, tap Share → Add to Home Screen. If shown, enable Open as Web App, then tap Add.';
 if(platform==='android')return 'In Chrome, open the browser menu and choose Install app or Add to Home screen.';
 if(platform==='mac')return 'In Safari on supported macOS versions, choose File → Add to Dock. In Chrome or Edge, use the install option in the address bar or browser menu.';
 return 'In Chrome or Edge, use the install icon in the address bar or the browser menu. Availability depends on your browser.';
}
export function safeShellPath(path:string){return path==='/';}
