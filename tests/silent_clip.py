"""Decode, seek and cancel synthetic silent clips from the shared browser exporter."""
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VERIFY = """async fallback=>{
 const canvas=document.createElement('canvas')
 canvas.width=192;canvas.height=128
 const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 const palette=['#f20400','#00e008','#0204ed']
 const paint=t=>{g.fillStyle=palette[Math.min(2,Math.floor(t))];g.fillRect(0,0,192,128)}
 const Original=window.VideoEncoder,Recorder=window.MediaRecorder
 let calls=0
 if(fallback)window.VideoEncoder=undefined
 else window.MediaRecorder=undefined
 try{
  const ctrl=new AbortController()
  const cancelled=await SilentClip.render(canvas,3,t=>{paint(t);calls++;ctrl.abort()},()=>true,24,ctrl.signal)
  if(cancelled||calls!==1)throw Error('abort did not stop export')
  const result=await SilentClip.render(canvas,3,paint,()=>true)
  if(!result||result.size<400)throw Error('no decodable frames')
  const v=document.createElement('video')
  v.muted=true;v.preload='auto'
  const event=key=>new Promise((resolve,reject)=>{
   const id=setTimeout(()=>reject(Error('Missing '+key)),15000)
   v['on'+key]=()=>{clearTimeout(id);resolve()}
   v.onerror=()=>{clearTimeout(id);reject(Error('video error '+v.error?.message))}
  })
  const load=event('loadeddata'),url=URL.createObjectURL(result)
  v.src=url
  try{
   await load
   if(v.videoWidth!==192||v.videoHeight!==128)throw Error('wrong video dimensions')
   if(!fallback){
    if(Math.abs(v.duration-3)>.01)throw Error('duration '+v.duration)
    for(const t of [2.5,.25,1.4]){
     const seek=event('seeked')
     v.currentTime=t;await seek
     g.drawImage(v,0,0)
     const pixel=Array.from(g.getImageData(96,64,1,1).data)
     if(pixel[Math.floor(t)]<180||pixel[(Math.floor(t)+1)%3]>50)throw Error('wrong frame '+t+' '+pixel)
    }
    const back=event('seeked');v.currentTime=0;await back
   }
   const end=event('ended')
   await v.play();await end
   return [v.currentTime,v.getVideoPlaybackQuality().totalVideoFrames,result.size,v.webkitAudioDecodedByteCount||0]
  }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
 }finally{window.VideoEncoder=Original;window.MediaRecorder=Recorder;canvas.width=canvas.height=0}
}"""


def run():
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome')
        errors = []
        try:
            with b.new_context(offline=True) as ctx:
                page = ctx.new_page()
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.goto((ROOT / '曼加塔-经营版.html').as_uri() + '#office/home', timeout=60000)
                page.wait_for_selector('#workroom[open] .ofCanvas')
                for fallback in [False, True]:
                    elapsed, frames, size, audio = page.evaluate(VERIFY, fallback)
                    print('MediaRecorder' if fallback else 'VP8', elapsed, frames, size, audio, flush=True)
                    assert 2 <= elapsed <= 4 and frames > 10 and audio == 0
                assert not errors, errors
        finally:
            b.close()


if __name__ == '__main__':
    run()
