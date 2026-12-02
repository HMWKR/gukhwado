// Run from any directory with Node, Chrome, Playwright and FFmpeg on PATH.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'production', 'island-score.m4a');
const id = randomUUID();
const pcm = path.join(os.tmpdir(), 'gukhwado-score-' + id + '.pcm');
const encoded = path.join(path.dirname(output), 'island-score-' + id + '.m4a');

function playwright(){
  try{return require('playwright');}
  catch(error){
    if(error.code!=='MODULE_NOT_FOUND')throw error;
    // The Python Playwright distribution also ships the Node driver.
    const locate="from pathlib import Path; import playwright; print(Path(playwright.__file__).parent/'driver'/'package')";
    const bundled=execFileSync('python',['-c',locate],{encoding:'utf8'}).trim();
    return require(bundled);
  }
}

function moduleUrl(relative){
  return 'data:text/javascript;base64,'+fs.readFileSync(path.join(root,relative)).toString('base64');
}

async function render(){
  const browser=await playwright().chromium.launch({channel:'chrome',headless:true});
  let descriptor;
  try{
    const page=await browser.newPage();
    const meta=await page.evaluate(async ([sound,story])=>{
      const [{renderIslandScore},{chapters}]=await Promise.all([import(sound),import(story)]);
      const buffer=await renderIslandScore(chapters);
      window.islandScore=buffer;
      return {rate:buffer.sampleRate,frames:buffer.length,channels:buffer.numberOfChannels};
    },[moduleUrl('public/sound.js'),moduleUrl('src/story.mjs')]);
    if(meta.rate!==48000 || meta.frames!==4224000 || meta.channels!==2)throw new Error('Expected 88 seconds of 48 kHz stereo PCM.');
    descriptor=fs.openSync(pcm,'wx');
    for(let start=0;start<meta.frames;start+=meta.rate*2){
      const block=await page.evaluate(start=>{
        const buffer=window.islandScore;
        const frames=Math.min(buffer.sampleRate*2,buffer.length-start);
        const bytes=new Uint8Array(frames*8), data=new DataView(bytes.buffer);
        const left=buffer.getChannelData(0), right=buffer.getChannelData(1);
        for(let i=0;i<frames;i++){
          data.setFloat32(i*8,left[start+i],true);
          data.setFloat32(i*8+4,right[start+i],true);
        }
        let binary='';
        for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
        return btoa(binary);
      },start);
      fs.writeFileSync(descriptor,Buffer.from(block,'base64'));
    }
  }finally{
    if(descriptor!==undefined)fs.closeSync(descriptor);
    await browser.close();
  }
}

async function main(){
  fs.mkdirSync(path.dirname(output),{recursive:true});
  try{
    await render();
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-f','f32le','-ar','48000','-ac','2','-i',pcm,
      '-c:a','aac','-profile:a','aac_low','-b:a','128k','-movflags','+faststart',encoded],{stdio:'inherit'});
    const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries',
      'stream=codec_name,profile,sample_rate,channels,duration_ts,time_base,duration,bit_rate','-of','json',encoded],{encoding:'utf8'})).streams[0];
    if(probe.codec_name!=='aac' || probe.profile!=='LC' || probe.sample_rate!=='48000' || probe.channels!==2 ||
        probe.time_base!=='1/48000' || probe.duration_ts!==4224000)throw new Error('Unexpected AAC stream '+JSON.stringify(probe));
    const meter=require('node:child_process').spawnSync('ffmpeg',['-hide_banner','-nostats','-nostdin','-i',encoded,
      '-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8',maxBuffer:4*1024*1024});
    if(meter.status!==0)throw new Error(meter.stderr||'Could not meter encoded audio.');
    const summary=meter.stderr.split('Summary:').at(-1);
    const peak=Number(summary.match(/Peak:\s*([-\d.]+) dBFS/)?.[1]);
    if(!Number.isFinite(peak) || peak>=-.1)throw new Error('Unexpected decoded true peak '+peak);
    fs.renameSync(encoded,output);
    console.log(JSON.stringify({output,bytes:fs.statSync(output).size,...probe,truePeakDb:peak,integratedLUFS:Number(summary.match(/I:\s*([-\d.]+) LUFS/)?.[1])},null,2));
  }finally{
    for(const temp of [pcm,encoded])if(fs.existsSync(temp))fs.unlinkSync(temp);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
