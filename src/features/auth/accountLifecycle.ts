export function emailIssue(current:string,next:string,confirm:string){
 const value=next.trim();
 if(!value||value.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))return 'Enter a valid new email address.';
 if(value.toLowerCase()===current.trim().toLowerCase())return 'Choose a different email address.';
 if(value!==confirm.trim())return 'Email addresses do not match.';
 return null;
}
export function canRequestDeletion(confirmation:string){return confirmation==='REQUEST DELETION';}
