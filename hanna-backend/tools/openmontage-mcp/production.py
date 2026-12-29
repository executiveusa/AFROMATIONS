"""Private, model-free Hana production planning and actual motion-comic rendering."""
import hashlib
import json
import math
import os
import shutil
import subprocess
import tempfile
import uuid
from pathlib import Path

SKILL = Path(__file__).resolve().parents[2] / "skills" / "hana-video-production"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inspect_production_route(route="anime-short", stage="board"):
    data = json.loads((SKILL / "routes.json").read_text())
    choice = data["routes"].get(route)
    if not choice or stage not in choice["stage_order"]:
        raise ValueError("Unknown route or stage")
    source_links = [
        f"https://github.com/{data['upstream']}/blob/{data[ref]}/{path}"
        for ref, path in choice["paths"]
    ]
    if route=="anime-short":
        source_links.append(f"https://github.com/{data['upstream']}/blob/{data['anime_candidate']}/skills/video/cinematic-video-studio/recipes/anime-studio/stages/{stage}.md")
    return {"status":"planned","route":route,"stage":stage,"stage_order":choice["stage_order"],
            "source_links":source_links,"source_registry":json.loads((SKILL/"sources.json").read_text())["sources"] if route=="anime-short" else [],
            "gate":"HOLD","spend_usd":0,"runtime_verified":False,"provider_called":False}


def validate_anime_plan(plan):
    if not isinstance(plan,dict):
        raise ValueError("Plan must be an object")
    content=json.dumps(plan,ensure_ascii=False).encode()
    if len(content)>64_000:
        raise ValueError("Plan too large")
    node=shutil.which("node")
    if not node:
        return {"status":"HOLD","gate":"HOLD","reason":"Node unavailable; pinned plan validator not run"}
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/"plan.json"
        path.write_bytes(content)
        done=subprocess.run([node,str(SKILL/"check-plan.mjs"),str(path)],capture_output=True,text=True,timeout=10,check=False)
        if not done.stdout:
            return {"status":"INVALID","gate":"HOLD","reason":"Validator failed"}
        result=json.loads(done.stdout)
        result["gate"]="HOLD"
        result["plan_sha256"]=hashlib.sha256(content).hexdigest()
        return result


def _workspace():
    value=os.environ.get("HANA_VIDEO_WORKSPACE")
    if not value:
        raise ValueError("Set HANA_VIDEO_WORKSPACE to the creator's private local directory")
    root=Path(value).expanduser().resolve()
    root.mkdir(parents=True,exist_ok=True)
    for part in ("inbox","renders"):
        p=root/part
        p.mkdir(exist_ok=True)
        if p.is_symlink():
            raise ValueError("Invalid workspace subdirectory")
    return root


def _run(args, timeout=90):
    result=subprocess.run(args,capture_output=True,text=True,timeout=timeout,check=False)
    if result.returncode:
        raise ValueError("Local media command failed; no success receipt")
    return result.stdout


def render_motion_comic(shots,width=1280,height=720,fps=24):
    """Render approved still artwork with simple intentional camera movement, not generated pose animation."""
    from PIL import Image,ImageOps
    if type(width) is not int or type(height) is not int or not (320<=width<=1920 and 180<=height<=1080) or width%2 or height%2:
        raise ValueError("Invalid bounded dimensions")
    if type(fps) is not int or fps not in (24,25,30):
        raise ValueError("Unsupported fps")
    if not isinstance(shots,list) or not 1<=len(shots)<=6:
        raise ValueError("Provide one to six shots")
    root=_workspace()
    ffmpeg,ffprobe=shutil.which("ffmpeg"),shutil.which("ffprobe")
    if not ffmpeg or not ffprobe:
        raise ValueError("Install independently approved local FFmpeg and ffprobe first")
    planned=[]
    for shot in shots:
        if not isinstance(shot,dict) or shot.get("rights_confirmed") is not True:
            raise ValueError("Each image must have explicit creator rights confirmation")
        name=shot.get("art_file")
        sec=shot.get("seconds")
        camera=shot.get("camera","push-in")
        if not isinstance(name,str) or not name or len(name)>250 or Path(name).is_absolute() or ".." in Path(name).parts or Path(name).suffix.lower() not in (".png",".jpeg",".jpg",".webp"):
            raise ValueError("Only private inbox PNG/JPEG/WebP paths")
        if type(sec) is not int or not 1<=sec<=8 or camera not in ("push-in","hold"):
            raise ValueError("Each shot must be one to eight whole seconds and hold or push-in")
        source=(root/"inbox"/name).resolve()
        if not source.is_relative_to((root/"inbox").resolve()) or not source.is_file() or source.stat().st_size>15*1024*1024:
            raise ValueError("Invalid private art file")
        with Image.open(source) as art:
            if art.format not in ("PNG","JPEG","WEBP") or art.width*art.height>20_000_000 or getattr(art,"n_frames",1)!=1:
                raise ValueError("Unsupported art data")
            art.verify()
        planned.append((source,sec,camera,sha(source)))
    total=sum(x[1] for x in planned)
    if total>30:
        raise ValueError("Local motion-comic proof capped at 30 seconds")
    render_id=uuid.uuid4().hex
    with tempfile.TemporaryDirectory(dir=root/"renders") as tmp:
        stage=Path(tmp)
        entries=[]
        for i,(source,seconds,camera,digest) in enumerate(planned):
            if sha(source)!=digest:
                raise ValueError("Art changed after validation")
            normalized=stage/f"{i:02d}.png"
            with Image.open(source) as art:
                im=ImageOps.exif_transpose(art).convert("RGBA")
                im=ImageOps.contain(im,(width,height))
                bg=Image.new("RGB",(width,height),(16,16,20))
                bg.paste(im,((width-im.width)//2,(height-im.height)//2),im)
                bg.save(normalized)
            frames=seconds*fps
            clip=stage/f"{i:02d}.mp4"
            zoom="1" if camera=="hold" else f"1+0.06*on/{max(1,frames-1)}"
            filtergraph=f"scale={width*2}:{height*2},zoompan=z='{zoom}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={frames}:s={width}x{height}:fps={fps},format=yuv420p"
            _run([ffmpeg,"-nostdin","-v","error","-y","-i",str(normalized),"-vf",filtergraph,
                  "-frames:v",str(frames),"-an","-c:v","libx264","-preset","fast","-threads","2","-pix_fmt","yuv420p",str(clip)])
            entries.append(f"file '{clip.name}'")
        concat=stage/"concat.txt"
        concat.write_text("\n".join(entries)+"\n")
        master=stage/"master.mp4"
        _run([ffmpeg,"-nostdin","-v","error","-y","-f","concat","-safe","1","-i",str(concat),
              "-c","copy","-movflags","+faststart",str(master)])
        data=json.loads(_run([ffprobe,"-v","error","-count_frames","-show_streams","-show_format","-of","json",str(master)]))
        video=[s for s in data["streams"] if s["codec_type"]=="video"]
        if len(video)!=1 or len(data["streams"])!=1 or int(video[0].get("nb_read_frames",-1))!=total*fps or abs(float(data["format"]["duration"])-total)>1/fps:
            raise ValueError("Rendered file failed frame/duration/track proof")
        _run([ffmpeg,"-nostdin","-v","error","-xerror","-i",str(master),"-f","null","-"])
        dest=root/"renders"/f"{render_id}.mp4"
        os.replace(master,dest)
    receipt={"status":"rendered","kind":"silent_motion_comic","output":str(dest),"sha256":sha(dest),
             "width":width,"height":height,"fps":fps,"frames":total*fps,"seconds":total,
             "source_shots":[{"filename":p.name,"sha256":h,"seconds":sec,"camera":cam} for p,sec,cam,h in planned],
             "provider_called":False,"spend_usd":0,"published":False,
             "gate":"HOLD","limitation":"Camera movement on supplied stills; no new character pose animation or quality comparison."}
    (dest.with_suffix(".receipt.json")).write_text(json.dumps(receipt,indent=2))
    return receipt
