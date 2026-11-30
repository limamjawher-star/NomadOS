import React,{useState} from 'react';
import {Compass} from 'lucide-react';
export const destinationPhotos=[
 {code:'PT',city:'Lisbon',country:'Portugal',image:'https://images.unsplash.com/photo-1744580162134-b9b64645f7c8?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/M0ywxxUOIkE'},
 {code:'TH',city:'Bangkok',country:'Thailand',image:'https://images.unsplash.com/photo-1691220777425-0d79ff69d83b?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/X2Ij5olh5rg'},
 {code:'ID',city:'Bali',country:'Indonesia',image:'https://images.unsplash.com/photo-1754244431279-9cf4c7466405?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/AdNQ7YlCjhY'}
] as const;
export function DestinationPhoto({image,label}:{image?:string;label:string}){
 const [failed,setFailed]=useState(false);
 return <span className="nd-destination-photo">{image&&!failed?<img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<span className="nd-photo-fallback" aria-hidden="true"><Compass size={34} strokeWidth={1.2}/><span>{label}</span></span>}</span>;
}
