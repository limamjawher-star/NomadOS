import React,{useState} from 'react';
import {Compass} from 'lucide-react';
export const destinationPhotos=[
 {code:'PT',city:'Lisbon',country:'Portugal',image:'https://images.unsplash.com/photo-1744580162134-b9b64645f7c8?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/M0ywxxUOIkE'},
 {code:'TH',city:'Bangkok',country:'Thailand',image:'https://images.unsplash.com/photo-1691220777425-0d79ff69d83b?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/X2Ij5olh5rg'},
 {code:'ID',city:'Bali',country:'Indonesia',image:'https://images.unsplash.com/photo-1754244431279-9cf4c7466405?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/AdNQ7YlCjhY'},
 {code:'ES',city:'Barcelona',country:'Spain',image:'https://images.unsplash.com/photo-1774301642255-24402646f7ea?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/panoramic-view-of-a-sprawling-city-with-a-park-3ZqE8To5lE0'},
 {code:'VN',city:'Da Nang',country:'Vietnam',image:'https://images.unsplash.com/photo-1723142282970-1fd415eec1ad?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/a-beach-with-a-city-in-the-background-qvAyg0KW8DI'}
] as const;
export const communityLifestylePhoto={image:'https://images.unsplash.com/photo-1771873437314-9dbadc707dcc?auto=format&fit=crop&w=720&q=75',source:'https://unsplash.com/photos/two-women-talk-at-a-table-with-a-laptop-L3Wp59t2KlQ'};
export function findDestinationPhoto(city:string,countryCode:string){return destinationPhotos.find(p=>p.code===countryCode.toUpperCase()&&p.city.toLowerCase()===city.trim().toLowerCase());}
function sizedImage(image:string,width:number){return image.replace(/([?&]w=)\d+/,(_match,prefix:string)=>prefix+width);}
export function DestinationPhoto({image,label,priority=false}:{image?:string;label:string;priority?:boolean}){
 const [failedImage,setFailedImage]=useState<string>();
 return <span className="nd-destination-photo">{image&&failedImage!==image?<img src={image} srcSet={`${sizedImage(image,480)} 480w, ${sizedImage(image,720)} 720w, ${sizedImage(image,1200)} 1200w`} sizes="(max-width: 640px) 90vw, 45vw" alt="" loading={priority?"eager":"lazy"} decoding="async" referrerPolicy="no-referrer" onError={()=>setFailedImage(image)}/>:<span className="nd-photo-fallback" aria-hidden="true"><Compass size={34} strokeWidth={1.2}/><span>{label}</span></span>}</span>;
}
