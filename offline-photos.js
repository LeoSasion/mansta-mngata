// The URL registry belongs to this document and survives a back/forward cache
// round trip. Do not revoke the URLs while CSS or a later export can use them.
function loadPhotos(){
 for(const source of document.querySelectorAll('script[data-photo]')){
  const name=source.dataset.photo
  const data=source.textContent
  let bytes
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data)
  else{
   const binary=atob(data)
   bytes=new Uint8Array(binary.length)
   for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i)
  }
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
  source.remove()
  document.documentElement.style.setProperty('--photo-'+name,'url("'+url+'")')
  const img=document.getElementById('asset-'+name)
  if(img)img.dataset.src=url
 }
}
loadPhotos()
